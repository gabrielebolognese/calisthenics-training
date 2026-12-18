// Sessions logged under earlier plans: plan v1 (pull days, flag, old abs) [P10] and the push-only plan
// (2026-11-24 to 2026-12-04), replayed after the switch to the one-arm handstand and planche plan [Q12].
import { describe, expect, it, vi } from 'vitest';
import { legacyTitle, lineLabel } from '../../plan/legacy';
import { dayKindFor, isOldDay, PLAN3_FROM, PLAN4_FROM } from '../../plan/plans';
import { addDays, type LocalDate } from '../dates';
import { describeTarget } from '../describe';
import { prescribeDay, runBeforeSession } from '../prescribe';
import { initStates } from '../progression';
import { computeStats, streak } from '../stats';
import type { EngineInput, LineResult, SessionLog, TimelineDay } from '../types';
import { weekPreview } from '../week';
import { makeInput, noon, perfect, runDays, START, todayAt, trainOn } from './helpers';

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

/** The push-only plan's prescription for a week-1 day, as the old app gave it. */
function oldPresc(input: EngineInput, day: number) {
  const d: TimelineDay = { key: `c1-w1-d${day}`, pos: { cycle: 1, week: 1, day }, kind: dayKindFor(2, 'loading', day), weekKind: 'loading', weekSeq: 1, plan: 2 };
  return prescribeDay(d, runBeforeSession(initStates(input), d, input), input);
}

function log(id: string, day: number, date: LocalDate, lines: LineResult[], extra: Partial<SessionLog> = {}): SessionLog {
  return { id, key: `c1-w1-d${day}`, date, startedAt: noon(date), finishedAt: noon(date) + 3_600_000, lines, ...extra };
}

const OCT: LocalDate = '2026-10-19'; // a Monday, long before the switch

/** Plan v1 week 1 (October): the old app logged Days 1, 2, 4, 5 and 6; Days 3 and 7 were rest days. */
function v1Week() {
  const input = makeInput({ baselines: { startDate: OCT } });
  const push = (day: number) => oldPresc(input, day).lines.map((p) => perfect(p));
  input.sessions.push(
    log('v1-d1', 1, OCT, [...push(1), { line: 'declineCrunch', status: 'complete', sets: [{ set: 0, reps: 8, load: 5, clean: true }], effort: 'right' }]),
    log('v1-d2', 2, addDays(OCT, 1), [
      { line: 'highPull', status: 'complete', sets: [0, 1, 2, 3, 4].map((i) => ({ set: i, reps: 3, clean: true })), barHeight: 'chest' },
      { line: 'weightedMu', status: 'complete', sets: [0, 1, 2, 3].map((i) => ({ set: i, reps: 2, load: 5, clean: true })), effort: 'right' },
      { line: 'flag', status: 'complete', sets: [{ set: 0, seconds: 2, clean: true }] },
    ]),
    // Plan v1's Push B had no planche leans: everything else is the same lines.
    log('v1-d4', 4, addDays(OCT, 3), push(4).filter((l) => l.line !== 'plancheLean')),
    log('v1-d5', 5, addDays(OCT, 4), [{ line: 'tuckRow', status: 'complete', sets: [{ set: 0, reps: 5, clean: true }] }]),
    log('v1-d6', 6, addDays(OCT, 5), [{ line: 'handstandPractice', status: 'complete', sets: [{ set: 0, seconds: 600, clean: true }] }]),
  );
  return input;
}

describe('plan v1 sessions after the switch [P10] [Q12]', () => {
  it('keep their week: rest days stay rest days, so the plan carries on at the next day', () => {
    const t = todayAt(v1Week(), PLAN3_FROM);
    expect(t.walk.done.map((d) => [d.pos.day, d.kind, d.plan])).toEqual([
      [1, 'training', 2],
      [2, 'training', 2],
      [3, 'off', 2],
      [4, 'training', 2],
      [5, 'training', 2],
      [6, 'training', 2],
      [7, 'off', 2],
    ]);
    expect(t.walk.current.pos).toMatchObject({ week: 2, day: 1 });
    expect(t.walk.current.plan).toBe(4); // a day without a session follows the current plan
    expect(t.prescription.title).toBe('Push strength (dynamic)');
  });

  it('push lines keep progressing, even when they moved to another day', () => {
    const t = todayAt(v1Week(), PLAN3_FROM);
    const at = (id: string) => describeTarget(t.prescription.lines.find((l) => l.line === id)!);
    expect(at('archer')).toBe('3, 2, 2, 2 per side'); // Day 1 then, Day 1 now
    expect(at('hspuB1')).toBe('7, 6, 6, 6, 6'); // Day 4 then, Day 1 now
    expect(at('dips')).toBe('13, 12, 12');
    expect(at('hold90')).toBe('4 x 6 s');
    expect(at('handstand')).toBe('3 x 40 s'); // a clean week: +5 s
    expect(at('pushup90')).toBe('EMOM 7 x 1');
  });

  it('planche lines carry over to the planche day', () => {
    const input = v1Week();
    for (let i = 0; i < 4; i++) trainOn(input, addDays(PLAN3_FROM, i));
    const t = todayAt(input, addDays(PLAN3_FROM, 4));
    expect(t.walk.current.pos.day).toBe(5);
    const at = (id: string) => describeTarget(t.prescription.lines.find((l) => l.line === id)!);
    expect(at('plancheOneLeg')).toBe('6 x 4 s per leg');
    expect(at('plancheAdvTuck')).toBe('3 x 9 s');
    expect(at('pseudoPlanche')).toBe('9, 8, 8');
    // Plan v1 never logged leans, so they start where they started.
    expect(at('plancheLean')).toBe('3 x 20 s');
  });

  it('keep their old titles and exercise names', () => {
    const input = v1Week();
    const [s1, s2] = input.sessions;
    expect(legacyTitle(s2!.key, s2!.lines)).toBe('Pull A (intensity)');
    expect(legacyTitle(s1!.key, s1!.lines)).toBe('Push A (intensity)');
    expect(todayAt(input, PLAN3_FROM).fold.prescriptions['v1-d4']!.title).toBe('Push B (volume)');
    expect(lineLabel('highPull')).toBe('Explosive high pull-ups');
    expect(lineLabel('flagBalance2')).toBe('Human flag, other side');
    expect(lineLabel('oahsTries')).toBe('One-arm handstand');
  });

  it('still add up in Statistics under their own names', () => {
    const input = v1Week();
    const stats = computeStats(input, todayAt(input, PLAN3_FROM));
    const hp = stats.exercises.find((e) => e.exercise === 'highPull')!;
    expect(hp.name).toBe('Explosive high pull-ups');
    expect(hp.total).toBe(15);
    expect(stats.exercises.find((e) => e.exercise === 'weightedMu')!.maxLoad).toBe(5);
  });
});

describe('the switch week: push-only sessions, then the new plan [Q12]', () => {
  // A week that started on Monday 2026-11-30 under the push-only plan.
  const MON: LocalDate = '2026-11-30';
  function switchWeek() {
    const input = makeInput({ baselines: { startDate: MON } });
    const title = (day: number) => oldPresc(input, day).title;
    input.sessions.push(
      log('p-d1', 1, MON, oldPresc(input, 1).lines.map((p) => perfect(p)), { title: title(1) }),
      log('p-d2', 2, addDays(MON, 1), oldPresc(input, 2).lines.map((p) => perfect(p)), { title: title(2) }),
    );
    return input;
  }

  it('a rest day that came before the switch stays done; the next day follows the new plan', () => {
    const t = todayAt(switchWeek(), PLAN3_FROM);
    expect(t.walk.done.map((d) => [d.pos.day, d.kind, d.plan, d.date])).toEqual([
      [1, 'training', 2, MON],
      [2, 'training', 2, '2026-12-01'],
      [3, 'off', 2, '2026-12-02'],
    ]);
    expect(t.walk.current).toMatchObject({ pos: { day: 4 }, plan: 4, kind: 'training' });
    expect(t.prescription.title).toBe('Abs B (lower abs)');
  });

  it('shows the week as it was, then as it will be', () => {
    const input = switchWeek();
    const week = weekPreview(todayAt(input, PLAN3_FROM), input);
    expect(week.map((d) => [d.day, d.state, d.legacy ?? false, d.title])).toEqual([
      [1, 'done', true, 'Push A (intensity)'],
      [2, 'done', true, 'Abs A (loaded first)'],
      [3, 'done', true, 'Off or tricking'],
      [4, 'today', false, 'Abs B (lower abs)'],
      [5, 'upcoming', false, 'Push planche (holds and presses)'],
      [6, 'upcoming', false, 'Abs C (burnout)'],
      [7, 'upcoming', false, 'Push balance (one-arm handstand)'],
    ]);
    expect(week[0]!.level).toBe('hard');
    expect(week[4]!.lines[0]).toEqual({ name: 'Full planche', what: '3 x 2 s' });
  });

  it('the old rest day still counts for the streak', () => {
    // Monday, Tuesday, rest Wednesday: a run of 3. Thursday and Friday had no session, so it ended.
    expect(streak(todayAt(switchWeek(), PLAN3_FROM))).toEqual({ current: 0, best: 3, today: false });
    expect(streak(todayAt(switchWeek(), '2026-12-03'))).toMatchObject({ current: 3 });
  });

  it('a rest day due on the switch date becomes the new day, and does not flip back the next day', () => {
    const input = makeInput({ baselines: { startDate: addDays(PLAN3_FROM, -2) } });
    input.sessions.push(
      log('p-d1', 1, addDays(PLAN3_FROM, -2), oldPresc(input, 1).lines.map((p) => perfect(p)), { title: 'Push A (intensity)' }),
      log('p-d2', 2, addDays(PLAN3_FROM, -1), oldPresc(input, 2).lines.map((p) => perfect(p)), { title: 'Abs A (loaded first)' }),
    );
    for (const date of [PLAN3_FROM, addDays(PLAN3_FROM, 1), addDays(PLAN3_FROM, 3)]) {
      const t = todayAt(input, date);
      expect(t.walk.current).toMatchObject({ pos: { day: 3 }, plan: 4, kind: 'training' });
      expect(t.prescription.title).toBe('Push balance (one-arm handstand)');
    }
  });
});

describe('week preview [P12]', () => {
  it('shows every day of the current week with its numbers', () => {
    const input = makeInput();
    const t = todayAt(input, input.baselines.startDate);
    const week = weekPreview(t, input);
    expect(week.map((d) => [d.day, d.level, d.state])).toEqual([
      [1, 'hard', 'today'],
      [2, 'abs', 'upcoming'],
      [3, 'skill', 'upcoming'],
      [4, 'abs', 'upcoming'],
      [5, 'hard', 'upcoming'],
      [6, 'abs', 'upcoming'],
      [7, 'skill', 'upcoming'],
    ]);
    expect(week[2]!.lines[2]).toEqual({ name: 'One arm + 3 fingers', what: '6 x 10 s per arm' });
    expect(week.every((d) => !d.legacy)).toBe(true);
    expect(week[0]!.minutes).toBe(t.estimatedMinutes);
  });
});

describe('plan 3 sessions after Day 7 became Push balance [H01]', () => {
  /** Trains the current day under plan 3, as the app did before 2026-12-15. */
  function trainV3(input: EngineInput, date: LocalDate): SessionLog {
    const t = todayAt(input, date);
    const day = { ...t.walk.current, plan: 3 as const };
    const p = prescribeDay(day, runBeforeSession(t.fold.states, day, input), input);
    const s: SessionLog = { ...log(`v3-${input.sessions.length}`, day.pos.day, date, p.lines.map((l) => perfect(l))), key: day.key, plan: 3, title: p.title };
    input.sessions.push(s);
    return s;
  }

  it('a logged Push conditioning session replays as itself, and next week Day 7 is Push balance', () => {
    const input = makeInput();
    for (let i = 0; i < 7; i++) trainV3(input, addDays(START, i));
    const t = todayAt(input, addDays(START, 7));
    const d7 = t.walk.done[6]!;
    expect(d7.plan).toBe(3);
    expect(t.fold.prescriptions[d7.session!.id]!.title).toBe('Push conditioning (light)');
    expect(t.fold.prescriptions[d7.session!.id]!.lines.map((l) => l.line)).toContain('hspuEasy');
    expect(t.fold.outcomes[d7.session!.id]!.filter((o) => o.prescription.progresses && !o.success)).toEqual([]);
    expect(t.fold.summaries[d7.session!.id]!.every((x) => x.status !== 'skipped')).toBe(true);
    // Week 2 follows plan 4.
    expect(t.walk.current).toMatchObject({ pos: { week: 2, day: 1 }, plan: 4 });
    const later = todayAt(input, runDays(input, addDays(START, 7), 6));
    expect(later.walk.current.pos).toMatchObject({ week: 2, day: 7 });
    expect(later.prescription.title).toBe('Push balance (one-arm handstand)');
    expect(later.prescription.plan).toBe(4);
  });

  it('the current week: done days keep plan 3, Day 7 not done yet becomes Push balance; only an old Day 7 shows as old', () => {
    const input = makeInput();
    for (let i = 0; i < 3; i++) trainV3(input, addDays(START, i));
    const t = todayAt(input, addDays(START, 3));
    expect(t.walk.done.map((d) => d.plan)).toEqual([3, 3, 3]);
    expect(t.walk.current).toMatchObject({ pos: { day: 4 }, plan: 4 });
    const week = weekPreview(t, input);
    expect(week.map((d) => [d.day, d.state, d.legacy ?? false, d.title])).toEqual([
      [1, 'done', false, 'Push strength (dynamic)'],
      [2, 'done', false, 'Abs A (heavy)'],
      [3, 'done', false, 'Push balance (one-arm handstand)'],
      [4, 'today', false, 'Abs B (lower abs)'],
      [5, 'upcoming', false, 'Push planche (holds and presses)'],
      [6, 'upcoming', false, 'Abs C (burnout)'],
      [7, 'upcoming', false, 'Push balance (one-arm handstand)'],
    ]);
    // Only Day 7 differs between plans 3 and 4; everything from the push-only plan differs.
    expect([isOldDay(3, 1), isOldDay(3, 6), isOldDay(3, 7), isOldDay(2, 1), isOldDay(4, 7)]).toEqual([false, false, true, true, false]);
  });

  it('balance lines keep their numbers across the switch: Day 7 continues from Day 3', () => {
    const input = makeInput();
    for (let i = 0; i < 6; i++) trainV3(input, addDays(START, i));
    const t = todayAt(input, addDays(START, 6));
    expect(t.walk.current).toMatchObject({ pos: { day: 7 }, plan: 4 });
    // The Day 3 swings were clean and rated Right: Day 7 is one step on.
    const day3 = t.fold.prescriptions[t.walk.done[2]!.session!.id]!.lines.find((l) => l.line === 'oahsSwing')!;
    const day7 = t.prescription.lines.find((l) => l.line === 'oahsSwing')!;
    expect(describeTarget(day3)).toBe('4 x 5 per side');
    expect(describeTarget(day7)).toBe('6, 5, 5, 5 per side');
  });

  it('the switch date is recorded', () => {
    expect(PLAN4_FROM).toBe('2026-12-15');
  });
});
