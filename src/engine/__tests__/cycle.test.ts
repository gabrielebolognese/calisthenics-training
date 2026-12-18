import { describe, expect, it, vi } from 'vitest';
import { walk } from '../cycle';
import { addDays } from '../dates';
import { streak } from '../stats';
import { makeInput, runDays, skipOn, START, todayAt, trainAgain, trainOn } from './helpers';

// Pinned to plan 4 [K03]: these tests check the rules of plan 4's week and lines (Push strength, abs),
// which still replay every plan 4 session in the history. The current week is tested in plan5.test.ts.
vi.mock('../../plan/plans', async (importOriginal) => {
  const m = await importOriginal<typeof import('../../plan/plans')>();
  const old = (plan: 2 | 3 | 4 | 5, day: number) => {
    const a = m.PLANS[plan].days[day]!;
    const b = m.PLANS[4].days[day]!;
    return plan !== 4 && (a.name !== b.name || a.focus !== b.focus);
  };
  return { ...m, CURRENT_PLAN: 4, planOn: (d: string) => (d >= m.PLAN4_FROM ? 4 : m.planOn(d)), isOldDay: old };
});

describe('cycle: which day is today', () => {
  it('starts at cycle 1, week 1, day 1 on the start date', () => {
    const t = todayAt(makeInput(), START);
    expect(t.walk.status).toBe('due');
    expect(t.walk.current.pos).toEqual({ cycle: 1, week: 1, day: 1 });
    expect(t.walk.current.kind).toBe('training');
  });

  it('shows "not started" before the start date', () => {
    expect(todayAt(makeInput(), addDays(START, -2)).walk.status).toBe('notStarted');
  });

  it('after a session the next day is up tomorrow, or the same day if you choose [Q17]', () => {
    const input = makeInput();
    trainOn(input, START);
    const later = todayAt(input, START);
    expect(later.walk.status).toBe('doneToday');
    expect(later.walk.current.pos.day).toBe(2);
    expect(trainOn(input, START)).toBeNull(); // the day-by-day helper waits for tomorrow
    expect(todayAt(input, addDays(START, 1)).walk.status).toBe('due');

    expect(trainAgain(input, START)).not.toBeNull(); // "Do the next session now": Day 2 the same day
    const t = todayAt(input, START);
    expect(t.walk.done.map((d) => [d.pos.day, d.date])).toEqual([
      [1, START],
      [2, START],
    ]);
    expect(t.walk.current.pos.day).toBe(3);
    expect(t.walk.status).toBe('doneToday');
    const tomorrow = todayAt(input, addDays(START, 1));
    expect(tomorrow.walk.current.pos.day).toBe(3);
    expect(tomorrow.walk.status).toBe('due');
  });

  it('two sessions on one date progress exactly like two sessions on two dates [Q17]', () => {
    const a = makeInput();
    trainOn(a, START);
    trainOn(a, addDays(START, 1));
    const b = makeInput();
    trainOn(b, START);
    trainAgain(b, START);
    const ta = todayAt(a, addDays(START, 2));
    const tb = todayAt(b, addDays(START, 1));
    expect(tb.walk.current.key).toBe(ta.walk.current.key);
    expect(tb.fold.states).toEqual(ta.fold.states);
    expect(tb.prescription.lines).toEqual(ta.prescription.lines);
  });

  it('skip: the next day is up at once and no number moves [Q16]', () => {
    const input = makeInput();
    trainOn(input, START); // Day 1
    const tue = addDays(START, 1);
    const before = todayAt(input, tue);
    expect(before.walk.current.pos.day).toBe(2);
    const key = skipOn(input, tue);
    const after = todayAt(input, tue);
    expect(after.walk.status).toBe('due');
    expect(after.walk.current.pos.day).toBe(3);
    // Not a session, not failed: every line state and the performance-drop record stay as they were.
    expect(after.fold.states).toEqual(before.fold.states);
    expect(after.fold.drops).toEqual(before.fold.drops);
    const skipped = after.walk.done.find((d) => d.key === key)!;
    expect(skipped.session).toBeUndefined();
    expect(skipped.skip?.trained).toBe(false);
    expect(after.strip[1]!.state).toBe('skipped');
    expect(after.alerts.some((a) => a.kind === 'deload')).toBe(false);
    // Day 3 can be trained the same date, and the cycle carries on as normal.
    expect(trainOn(input, tue)).not.toBeNull();
    expect(todayAt(input, addDays(tue, 1)).walk.current.pos.day).toBe(4);
  });

  it('trained without the app: counts on the date it was due and keeps the streak [Q16]', () => {
    const a = makeInput();
    trainOn(a, START); // Day 1 in the app
    const wed = addDays(START, 2);
    skipOn(a, wed, true); // Day 2 was due Tuesday, done without the app, marked on Wednesday
    const ta = todayAt(a, wed);
    expect(ta.walk.done[1]!.date).toBe(addDays(START, 1));
    expect(ta.walk.current.pos.day).toBe(3);
    expect(ta.walk.status).toBe('due');
    expect(ta.strip[1]!.state).toBe('done');
    expect(streak(ta).current).toBe(2);

    const b = makeInput();
    trainOn(b, START);
    skipOn(b, wed, false); // a plain skip keeps nothing
    expect(streak(todayAt(b, wed)).current).toBe(0);
  });

  it('a skip after today\'s session passes the next day too, without making it due today', () => {
    const input = makeInput();
    trainOn(input, START);
    skipOn(input, START); // skips Day 2 from "Done for today"
    const t = todayAt(input, START);
    expect(t.walk.current.pos.day).toBe(3);
    expect(t.walk.status).toBe('doneToday');
    expect(todayAt(input, addDays(START, 1)).walk.status).toBe('due');
  });

  it('a skip rolls into the next week, and undo (removing the event) brings the day back', () => {
    const input = makeInput();
    let d = runDays(input, START, 6); // Days 1–6
    skipOn(input, d); // Day 7
    let t = todayAt(input, d);
    expect(t.walk.current.pos).toEqual({ cycle: 1, week: 2, day: 1 });
    expect(t.walk.status).toBe('due');
    expect(t.alerts.some((a) => a.kind === 'checkIn')).toBe(true);
    input.events.pop();
    t = todayAt(input, d);
    expect(t.walk.current.pos).toEqual({ cycle: 1, week: 1, day: 7 });
    d = addDays(d, 1);
    expect(todayAt(input, d).walk.current.pos.day).toBe(7);
  });

  it('a logged session wins over a skip of the same day', () => {
    const input = makeInput();
    const key = skipOn(input, START);
    input.sessions.push({ id: 'x', key, date: START, startedAt: 1, finishedAt: 2, plan: 3, lines: [] });
    const t = todayAt(input, START);
    expect(t.walk.done[0]!.session?.id).toBe('x');
    expect(t.walk.done[0]!.skip).toBeUndefined();
    expect(t.walk.current.pos.day).toBe(2);
  });

  it('no off days in the current plan: a day you rest just waits for you [Q02]', () => {
    const input = makeInput();
    trainOn(input, START); // Day 1
    const tue = todayAt(input, addDays(START, 1));
    expect(tue.walk.current.pos.day).toBe(2);
    // Resting Tuesday and Wednesday: Thursday still shows Day 2, nothing is lost.
    const thu = todayAt(input, addDays(START, 3));
    expect(thu.walk.current.pos.day).toBe(2);
    expect(thu.walk.current.kind).toBe('training');
    expect(thu.walk.status).toBe('due');
    for (let d = 1; d <= 7; d++) expect(thu.strip[d - 1]!.day).toBe(d);
  });

  it('a missed training day is not skipped', () => {
    const input = makeInput();
    trainOn(input, START);
    const t = todayAt(input, addDays(START, 5));
    expect(t.walk.current.pos).toEqual({ cycle: 1, week: 1, day: 2 });
  });

  it('rolls weeks after Day 7 and blocks after week 8', () => {
    const input = makeInput();
    let d = runDays(input, START, 7);
    expect(todayAt(input, d).walk.current.pos).toEqual({ cycle: 1, week: 2, day: 1 });
    d = runDays(input, d, 7 * 7);
    const t = todayAt(input, d);
    expect(t.walk.current.pos).toEqual({ cycle: 1, week: 9, day: 1 });
    expect(t.walk.current.weekSeq).toBe(9);
  });

  it('maps deload and test week days', () => {
    const input = makeInput();
    const d = runDays(input, START, 7 * 7);
    const kinds = Array.from({ length: 7 }, (_, i) => {
      const t = todayAt(input, addDays(d, i));
      trainOn(input, addDays(d, i));
      return [t.walk.current.pos.week, t.walk.current.kind];
    });
    // Abs days run as normal in deload and test weeks [P07]; each push day tests its own skill [Q11].
    expect(kinds).toEqual([
      [8, 'testPush'],
      [8, 'training'],
      [8, 'testBalance'],
      [8, 'training'],
      [8, 'testPlanche'],
      [8, 'training'],
      [8, 'deload'],
    ]);
  });

  it('inserts an early deload week and resumes at the same day', () => {
    const input = makeInput();
    let d = runDays(input, START, 7 + 3); // week 2, days 1–3 done
    const cur = todayAt(input, d).walk.current;
    expect(cur.pos).toEqual({ cycle: 1, week: 2, day: 4 });
    input.events.push({ type: 'earlyDeload', at: Date.now(), beforeKey: cur.key });
    const ins = todayAt(input, d).walk.current;
    expect(ins.pos).toEqual({ cycle: 1, week: 2, day: 1, inserted: 1 });
    expect(ins.kind).toBe('deload');
    expect(ins.weekKind).toBe('insertedDeload');
    d = runDays(input, d, 7);
    const back = todayAt(input, d).walk.current;
    expect(back.pos).toEqual({ cycle: 1, week: 2, day: 4 });
    expect(back.weekKind).toBe('loading');
  });

  it('applies a manual shift (jump)', () => {
    const input = makeInput();
    const cur = todayAt(input, START).walk.current;
    input.events.push({ type: 'jump', at: 1, fromKey: cur.key, to: { cycle: 1, week: 3, day: 4 } });
    expect(todayAt(input, START).walk.current.pos).toEqual({ cycle: 1, week: 3, day: 4 });
  });

  it('stops after week 24 until the next cycle is started', () => {
    const input = makeInput();
    const d = runDays(input, START, 24 * 7);
    const t = todayAt(input, d);
    expect(t.walk.status).toBe('cycleComplete');
    expect(t.alerts.some((a) => a.kind === 'cycleComplete')).toBe(true);
    input.events.push({ type: 'newCycle', at: Date.now(), cycle: 2 });
    const t2 = todayAt(input, d);
    expect(t2.walk.status).toBe('due');
    expect(t2.walk.current.pos).toEqual({ cycle: 2, week: 1, day: 1 });
  });

  it('is a pure function of sessions and dates', () => {
    const input = makeInput();
    runDays(input, START, 10);
    const a = walk(input, addDays(START, 10));
    const b = walk(input, addDays(START, 10));
    expect(a).toEqual(b);
  });
});
