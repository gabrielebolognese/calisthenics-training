// Plan 5 (since 2026-12-18): no abs, no Push strength; Push planche and Push balance alternate with a
// rest day between them [K01–K03].
import { describe, expect, it } from 'vitest';
import { isOldDay, PLAN5_FROM } from '../../plan/plans';
import { addDays, type LocalDate } from '../dates';
import { describeTarget } from '../describe';
import { prescribeDay, runBeforeSession } from '../prescribe';
import { streak } from '../stats';
import type { EngineInput, SessionLog } from '../types';
import { weekPreview } from '../week';
import { makeInput, noon, perfect, runDays, simulate, START, todayAt, trainOn } from './helpers';

const STRENGTH = ['handstand', 'pushup90', 'hspuB1', 'hspuB2', 'hspuB3', 'archer', 'archerAssisted', 'hold90', 'negative90', 'dips'];
const ABS = ['dragonFlag', 'weightedSitup', 'russianTwist', 'legRaise', 'windshieldWiper', 'weightedVup', 'hollowHold'];

/** What each date shows when every due push session is trained. */
function days(input: EngineInput, from: LocalDate, n: number) {
  const out: [number, string, string][] = [];
  for (let i = 0; i < n; i++) {
    const t = todayAt(input, addDays(from, i));
    out.push([t.walk.current.pos.day, t.walk.current.kind, t.walk.current.kind === 'off' ? 'Rest' : t.prescription.title]);
    trainOn(input, addDays(from, i));
  }
  return out;
}

describe('plan 5: the week [K01]', () => {
  it('planche, rest, balance, rest, planche, rest, balance; every day is plan 5', () => {
    const input = makeInput();
    expect(days(input, START, 7)).toEqual([
      [1, 'training', 'Push planche (holds and presses)'],
      [2, 'off', 'Rest'],
      [3, 'training', 'Push balance (one-arm handstand)'],
      [4, 'off', 'Rest'],
      [5, 'training', 'Push planche (holds and presses)'],
      [6, 'off', 'Rest'],
      [7, 'training', 'Push balance (one-arm handstand)'],
    ]);
    expect(todayAt(input, START).walk.done.every((d) => d.plan === 5)).toBe(true);
  });

  it('the alternation carries on across weeks: Day 7 balance, then Day 1 planche', () => {
    const input = makeInput();
    const push = days(input, START, 21).filter(([, kind]) => kind === 'training').map(([, , title]) => title.split(' (')[0]);
    expect(push).toEqual(Array.from({ length: 12 }, (_, i) => (i % 2 ? 'Push balance' : 'Push planche')));
  });

  it('no abs and no Push strength line is prescribed anywhere in 24 weeks', () => {
    const { days: all } = simulate(makeInput(), 24);
    for (const t of all.values()) {
      expect(t.prescription.lines.filter((l) => STRENGTH.includes(l.line) || ABS.includes(l.line)).map((l) => l.line)).toEqual([]);
    }
  });

  it('planche lines now move on both planche days', () => {
    const input = makeInput();
    const full: string[] = [];
    for (let i = 0; i < 14; i++) {
      const t = todayAt(input, addDays(START, i));
      const l = t.prescription.lines.find((x) => x.line === 'plancheFull');
      if (t.walk.status === 'due' && l) full.push(`${t.walk.current.pos.week}-${t.walk.current.pos.day} ${describeTarget(l)}`);
      trainOn(input, addDays(START, i));
    }
    expect(full).toEqual(['1-1 3 x 2 s', '1-5 3 x 3 s', '2-1 3 x 4 s', '2-5 3 x 5 s']);
  });

  it('weeks 8, 16, 24: balance test on Day 3, planche test on Day 5, Days 1 and 7 deload; rest days stay rest [K02]', () => {
    const { days: all } = simulate(makeInput(), 8);
    expect([1, 3, 5, 7].map((d) => [d, all.get(`8-${d}`)!.walk.current.kind, all.get(`8-${d}`)!.prescription.title])).toEqual([
      [1, 'deload', 'Push planche · deload'],
      [3, 'testBalance', 'Test day: balance'],
      [5, 'testPlanche', 'Test day: planche'],
      [7, 'deload', 'Push balance · deload'],
    ]);
    expect([2, 4, 6].some((d) => all.has(`8-${d}`))).toBe(false);
  });

  it('an inserted deload week deloads the four push days and keeps the rest days', () => {
    const input = makeInput();
    const d = runDays(input, START, 9); // week 2, Day 2 (rest) today
    const t = todayAt(input, d);
    input.events.push({ type: 'earlyDeload', at: noon(d), beforeKey: t.walk.current.key });
    expect(days(input, d, 7).map(([day, kind]) => `${day}${kind[0]}`)).toEqual(['1d', '2o', '3d', '4o', '5d', '6o', '7d']);
  });
});

describe('plan 5: rest days [K01]', () => {
  it('a rest day is today the day after a push session, counts for the streak, and passes by itself', () => {
    const input = makeInput();
    trainOn(input, START);
    const same = todayAt(input, START);
    expect([same.walk.status, same.walk.current.pos.day, same.walk.current.kind]).toEqual(['doneToday', 2, 'off']);
    const rest = todayAt(input, addDays(START, 1));
    expect([rest.walk.status, rest.walk.current.kind]).toEqual(['due', 'off']);
    expect(streak(rest)).toMatchObject({ current: 2, today: true });
    const next = todayAt(input, addDays(START, 2));
    expect(next.walk.current.pos.day).toBe(3);
    expect(next.walk.done[1]).toMatchObject({ kind: 'off', date: addDays(START, 1) });
  });

  it('"Train today instead" passes the rest day: the next push session is up at once, the streak stays', () => {
    const input = makeInput();
    trainOn(input, START);
    const d = addDays(START, 1);
    input.events.push({ type: 'skipDay', at: noon(d), key: todayAt(input, d).walk.current.key, date: d, trained: true });
    const t = todayAt(input, d);
    expect([t.walk.status, t.walk.current.pos.day]).toEqual(['due', 3]);
    expect(t.walk.done[1]).toMatchObject({ kind: 'off', skip: { trained: true } });
    expect(streak(t).current).toBeGreaterThanOrEqual(2);
    expect(trainOn(input, d)!.key).toBe('c1-w1-d3');
  });

  it('a push day not trained waits, like before', () => {
    const input = makeInput();
    trainOn(input, START);
    const t = todayAt(input, addDays(START, 5));
    expect(t.walk.current.pos.day).toBe(3);
    expect(t.walk.status).toBe('due');
  });
});

describe('plan 5: switching from plan 4 in the middle of a week [K03]', () => {
  const MON: LocalDate = '2026-12-14';

  /** Trains the current day the way plan 4 prescribed it, as the app did before 2026-12-18. */
  function trainV4(input: EngineInput, date: LocalDate): SessionLog {
    const t = todayAt(input, date);
    const day = { ...t.walk.current, plan: 4 as const, kind: 'training' as const };
    const p = prescribeDay(day, runBeforeSession(t.fold.states, day, input), input);
    const s: SessionLog = {
      id: `v4-${input.sessions.length}`,
      key: day.key,
      date,
      startedAt: noon(date),
      finishedAt: noon(date) + 3_600_000,
      plan: 4,
      title: p.title,
      lines: p.lines.map((l) => perfect(l)),
    };
    input.sessions.push(s);
    return s;
  }

  function switchWeek() {
    const input = makeInput({ baselines: { startDate: MON } });
    trainV4(input, MON); // Day 1, Push strength
    trainV4(input, addDays(MON, 1)); // Day 2, Abs A
    trainV4(input, addDays(MON, 2)); // Day 3, Push balance
    return input;
  }

  it('the history stays as it was; what comes next follows plan 5', () => {
    const input = switchWeek();
    const t = todayAt(input, PLAN5_FROM);
    expect(t.walk.done.map((d) => [d.pos.day, d.plan, d.session?.title])).toEqual([
      [1, 4, 'Push strength (dynamic)'],
      [2, 4, 'Abs A (heavy)'],
      [3, 4, 'Push balance (one-arm handstand)'],
      // Day 4 (Abs B) came due on 2026-12-17 and wasn't done: it's a rest day now and has passed.
      [4, 5, undefined],
    ]);
    expect(t.walk.done[3]).toMatchObject({ kind: 'off', date: '2026-12-17' });
    expect([t.walk.current.pos.day, t.walk.current.plan, t.prescription.title]).toEqual([5, 5, 'Push planche (holds and presses)']);
    // The old sessions still replay through plan 4: their outcomes are all successes.
    for (const d of t.walk.done.filter((x) => x.session)) {
      expect(t.fold.outcomes[d.session!.id]!.filter((o) => o.prescription.progresses && !o.success)).toEqual([]);
    }
  });

  it('the week shows the old days as they were and the rest of the week as plan 5', () => {
    const input = switchWeek();
    const week = weekPreview(todayAt(input, PLAN5_FROM), input);
    expect(week.map((d) => [d.day, d.state, d.legacy ?? false, d.title])).toEqual([
      [1, 'done', true, 'Push strength (dynamic)'],
      [2, 'done', true, 'Abs A (heavy)'],
      [3, 'done', false, 'Push balance (one-arm handstand)'],
      [4, 'done', false, 'Rest'],
      [5, 'today', false, 'Push planche (holds and presses)'],
      [6, 'upcoming', false, 'Rest'],
      [7, 'upcoming', false, 'Push balance (one-arm handstand)'],
    ]);
  });

  it('strength and abs lines keep their last numbers; the alternation carries on (Day 3 balance, then planche)', () => {
    const input = switchWeek();
    const before = todayAt(input, PLAN5_FROM).fold.states;
    let date = PLAN5_FROM;
    for (let i = 0; i < 10; i++, date = addDays(date, 1)) trainOn(input, date);
    const after = todayAt(input, date).fold.states;
    for (const id of [...STRENGTH, ...ABS].filter((x) => x !== 'handstand')) {
      expect(after[id as keyof typeof after]).toEqual(before[id as keyof typeof before]);
    }
    expect(after.plancheFull).not.toEqual(before.plancheFull);
    // Handstand working sets: the week before the switch had clean sets, so its weekly +5 s lands once
    // at the next week; with no more sets it then stays.
    const hs = (st: typeof after) => (st.handstand as { work: number }).work;
    expect(hs(after)).toBe(hs(before) + 5);
    for (let i = 0; i < 21; i++, date = addDays(date, 1)) trainOn(input, date);
    expect(hs(todayAt(input, date).fold.states)).toBe(hs(before) + 5);
  });

  it('a session skipped under plan 4 keeps plan 4; a skip from today on is plan 5', () => {
    const input = makeInput({ baselines: { startDate: MON } });
    trainV4(input, MON);
    input.events.push({ type: 'skipDay', at: noon('2026-12-15'), key: 'c1-w1-d2', date: '2026-12-15', trained: false });
    const t = todayAt(input, PLAN5_FROM);
    expect(t.walk.done[1]).toMatchObject({ plan: 4, kind: 'training', skip: { trained: false } });
    expect(t.walk.current).toMatchObject({ pos: { day: 3 }, plan: 5 });
    input.events.push({ type: 'skipDay', at: noon(PLAN5_FROM), key: 'c1-w1-d3', date: PLAN5_FROM, trained: true });
    expect(todayAt(input, PLAN5_FROM).walk.done[2]).toMatchObject({ plan: 5, kind: 'training' });
  });

  it('"Old plan" marks only the days whose session changed', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((d) => isOldDay(4, d))).toEqual([true, true, false, true, false, true, false]);
    expect([isOldDay(3, 7), isOldDay(2, 1), isOldDay(5, 1)]).toEqual([true, true, false]);
  });
});
