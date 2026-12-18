// Deload and test weeks, early deload, long break, performance drop, planche pain, GTG, check-ins, next cycle.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { LINES } from '../../plan/progression';
import { addDays } from '../dates';
import { describeTarget } from '../describe';
import type { Today } from '../index';
import type { CheckIn, LineResult } from '../types';
import { failed, makeInput, noon, perfect, simulate, START, todayAt, trainOn, type Policy } from './helpers';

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

const lineOf = (t: Today | undefined, id: string) => t?.prescription.lines.find((l) => l.line === id);
const desc = (t: Today | undefined, id: string) => {
  const l = lineOf(t, id);
  return l ? describeTarget(l) : undefined;
};
const ids = (t: Today | undefined) => t?.prescription.lines.map((l) => l.line);

const checkIn = (weekSeq: number, o: Partial<CheckIn> = {}): CheckIn => ({
  weekSeq,
  at: noon(addDays(START, weekSeq * 7)),
  nightsUnder6: 0,
  painMax: 0,
  painOver24h: false,
  planchePain: false,
  ...o,
});

describe('scheduled deload and test week (week 8)', () => {
  let days: Map<string, Today>;
  beforeAll(() => {
    const input = makeInput();
    const testValues: Policy = (p) =>
      p.line === 'testHandstand' ? { ...perfect(p), sets: [{ set: 0, seconds: 120, clean: true }] } : 'perfect';
    days = simulate(input, 9, testValues).days;
  });

  it('Day 1 is the strength test: handstand, 90 degree, archer per side, HSPU AMRAP last [Q11]', () => {
    const t = days.get('8-1')!;
    expect(t.prescription.title).toBe('Test day: strength');
    expect(ids(t)).toEqual(['testHandstand', 'test90', 'testArcherL', 'testArcherR', 'testHspu']);
    expect(t.prescription.notes[0]).toMatch(/film every attempt/);
  });

  it('abs days in the test week run as normal and progress [P07]', () => {
    for (const d of [2, 4, 6]) expect(days.get(`8-${d}`)!.walk.current.kind).toBe('training');
    const t = days.get('8-2')!;
    expect(t.prescription.title).toBe('Abs A (heavy)');
    expect(lineOf(t, 'weightedSitup')!.progresses).toBe(true);
    expect(lineOf(t, 'weightedSitup')!.askEffort).toBe(true);
    expect(lineOf(t, 'weightedSitup')!.rir).toBe('0–1');
  });

  it('Day 3 is the balance test: best of 3 free one-arm tries per arm, then easy practice', () => {
    const t = days.get('8-3')!;
    expect(t.prescription.title).toBe('Test day: balance');
    expect(ids(t)).toEqual(['testOahsL', 'testOahsR', 'handstandPractice']);
    expect(desc(t, 'testOahsL')).toBe('Max hold, best of 3');
  });

  it('Day 5 is the planche test: full planche first, then each level, hardest first', () => {
    expect(days.get('8-5')!.prescription.title).toBe('Test day: planche');
    expect(ids(days.get('8-5'))).toEqual([
      'testPlancheFull',
      'testPlancheHalfStraddle',
      'testPlancheOneLegL',
      'testPlancheOneLegR',
      'testPlancheAdvTuck',
    ]);
  });

  it('Day 7 deload: the balance day with half the sets, RIR 4, no max attempts [H01]', () => {
    const t = days.get('8-7')!;
    expect(t.prescription.title).toBe('Push balance · deload');
    expect(ids(t)).toEqual(['oahsSwing', 'oahsTries', 'oahsFinger', 'handstandLong']);
    expect(lineOf(t, 'oahsSwing')!.rir).toBe('4');
    expect(desc(t, 'oahsTries')).toBe('6 attempts');
    expect(desc(t, 'handstandLong')).toBe('2 x 90 s'); // 75% of the 120 s test max
    expect(t.prescription.lines.every((l) => !l.progresses)).toBe(true);
  });

  it('test and deload sessions do not move progression', () => {
    expect(desc(days.get('7-1'), 'archer')).toBe('4, 4, 3, 3 per side');
    expect(desc(days.get('9-1'), 'archer')).toBe('4, 4, 4, 3 per side');
  });

  it('the test handstand max resets the base: 65% of 120 s = 80 s', () => {
    expect(desc(days.get('9-1'), 'handstand')).toBe('3 x 80 s');
  });

  it('suggests a backup after the test week', () => {
    expect(days.get('9-1')!.alerts.some((a) => a.kind === 'backup')).toBe(true);
  });
});

describe('early deload', () => {
  it('pain 3+ lasting more than 24 h recommends a deload; accepting inserts a deload week and resumes', () => {
    const input = makeInput();
    let d = simulate(input, 2).end;
    input.checkins.push(checkIn(2, { painMax: 4, painOver24h: true }));
    const t = todayAt(input, d);
    expect(t.alerts.find((a) => a.kind === 'deload')).toMatchObject({ reason: expect.stringMatching(/pain 4\/10/) });
    const archerBefore = desc(t, 'archer');

    input.events.push({ type: 'earlyDeload', at: noon(d), beforeKey: t.walk.current.key });
    const ins = todayAt(input, d);
    expect(ins.walk.current.weekKind).toBe('insertedDeload');
    expect(ins.alerts.some((a) => a.kind === 'deload')).toBe(false);
    expect(desc(ins, 'archer')).toBe('2 x 3 per side');

    d = simulate(input, 1, undefined, undefined, d).end;
    const back = todayAt(input, d);
    expect(back.walk.current.pos).toEqual({ cycle: 1, week: 3, day: 1 });
    expect(desc(back, 'archer')).toBe(archerBefore);
  });

  it('3+ nights under 6 h recommends a deload; Ignore hides it', () => {
    const input = makeInput();
    const d = simulate(input, 1).end;
    input.checkins.push(checkIn(1, { nightsUnder6: 3 }));
    expect(todayAt(input, d).alerts.some((a) => a.kind === 'deload')).toBe(true);
    input.events.push({ type: 'dismiss', at: noon(d), what: 'deload' });
    expect(todayAt(input, d).alerts.some((a) => a.kind === 'deload')).toBe(false);
  });

  it('two Day 1 sessions in a row below prescription on 2+ lines trigger it', () => {
    const input = makeInput();
    const bad: Policy = (p, day) => (day.pos.day === 1 && (p.line === 'archer' || p.line === 'dips') ? failed(p) : 'perfect');
    const one = simulate(input, 1, bad).end;
    expect(todayAt(input, one).alerts.some((a) => a.kind === 'deload')).toBe(false);
    trainOn(input, one, bad);
    const t = todayAt(input, addDays(one, 1));
    expect(t.alerts.find((a) => a.kind === 'deload')).toMatchObject({ reason: expect.stringMatching(/Day 1/) });
  });

  it('one weak line is not a performance drop', () => {
    const input = makeInput();
    const bad: Policy = (p, day) => (day.pos.day === 1 && p.line === 'archer' ? failed(p) : 'perfect');
    const d = simulate(input, 2, bad).end;
    expect(todayAt(input, d).alerts.some((a) => a.kind === 'deload')).toBe(false);
  });
});

describe('long break: restart at 80% [D52]', () => {
  it('shows after 14+ days and scales reps, seconds, loads and sequences', () => {
    const input = makeInput();
    const d = simulate(input, 4).end;
    const before = todayAt(input, d);
    expect(desc(before, 'archer')).toBe('4 x 3 per side');
    expect(desc(before, 'handstand')).toBe('3 x 55 s');

    const later = addDays(d, 20);
    const t = todayAt(input, later);
    expect(t.alerts.find((a) => a.kind === 'longBreak')).toMatchObject({ days: 21 }); // last session on Day 7

    input.events.push({ type: 'restart80', at: noon(later) - 1000 });
    const after = todayAt(input, later);
    expect(after.alerts.some((a) => a.kind === 'longBreak')).toBe(false);
    expect(desc(after, 'archer')).toBe('4 x 2 per side');
    expect(desc(after, 'handstand')).toBe('3 x 45 s');
    expect(desc(after, 'dips')).toBe('11, 10, 10'); // [14, 13, 13] × 0.8
  });

  it('loaded lines drop the load only, rounded down to the plate; sequences snap down', () => {
    const input = makeInput();
    const d = simulate(input, 6).end;
    const day1 = addDays(d, 20);
    expect(desc(todayAt(input, d), 'pushup90')).toBe('3 x 3 every 2 min');
    input.events.push({ type: 'restart80', at: noon(day1) - 1000 });
    const t = todayAt(input, day1);
    expect(t.walk.current.pos).toMatchObject({ week: 7, day: 1 });
    expect(desc(t, 'pushup90')).toBe('EMOM 7 x 1'); // 3x3 = 9 reps → the highest step ≤ 7.2
    trainOn(input, day1);
    const abs = todayAt(input, addDays(day1, 1));
    expect(abs.walk.current.pos.day).toBe(2);
    // +10 kg × 0.8 = 8 kg, rounded down to the 5 kg plate; reps kept [D52].
    expect(desc(abs, 'weightedSitup')).toBe('+5 kg 4 x 9');
  });
});

describe('planche pain rule [D51]', () => {
  it('halves planche holds for the next 2 weeks without progressing them', () => {
    const input = makeInput();
    simulate(input, 1);
    input.checkins.push(checkIn(1, { planchePain: true }));
    const { days } = simulate(input, 3, undefined, undefined, addDays(START, 7));
    expect(desc(days.get('2-5'), 'plancheOneLeg')).toBe('3 x 4 s per leg');
    expect(lineOf(days.get('2-5'), 'plancheOneLeg')!.progresses).toBe(false);
    expect(desc(days.get('2-5'), 'plancheFull')).toBe('2 x 3 s');
    expect(desc(days.get('3-5'), 'plancheAdvTuck')).toBe('2 x 9 s');
    expect(desc(days.get('4-5'), 'plancheOneLeg')).toBe('6 x 4 s per leg');
    // Planche push-ups are not straight-arm holds: they keep going.
    expect(lineOf(days.get('2-5'), 'tuckPlanchePushup')!.progresses).toBe(true);
    expect(desc(days.get('2-1'), 'archer')).toBe('3, 2, 2, 2 per side');
  });
});

describe('GTG [D54] [P09] [Q14]', () => {
  it('HSPU only, on Day 4 (Abs B) of loading weeks, ~40% of the latest max', () => {
    const input = makeInput({ settings: { gtg: true, gtgSince: noon(START) } });
    const { days } = simulate(input, 1);
    expect(days.get('1-4')!.gtg).toEqual({ rows: 5, hspuReps: 4 });
    for (const d of [1, 2, 3, 5, 6, 7]) expect(days.get(`1-${d}`)!.gtg).toBeNull();
  });

  it('never in deload or test weeks; asks after 4 weeks', () => {
    const input = makeInput({ settings: { gtg: true, gtgSince: noon(START) } });
    const { days } = simulate(input, 9);
    expect(days.get('4-6')!.alerts.some((a) => a.kind === 'gtgAsk')).toBe(false);
    expect(days.get('5-1')!.alerts.some((a) => a.kind === 'gtgAsk')).toBe(true);
    expect(days.get('8-4')!.gtg).toBeNull();
    expect(days.get('9-4')!.gtg).not.toBeNull();
  });
});

describe('weekly check-in', () => {
  it('is due once Day 7 is done and clears once submitted', () => {
    const input = makeInput();
    for (let i = 0; i < 6; i++) trainOn(input, addDays(START, i));
    expect(todayAt(input, addDays(START, 6)).alerts.some((a) => a.kind === 'checkIn')).toBe(false);
    const d = simulate(input, 1, undefined, undefined, addDays(START, 6)).end;
    expect(todayAt(input, d).alerts.find((a) => a.kind === 'checkIn')).toEqual({ kind: 'checkIn', weekSeq: 1 });
    input.checkins.push(checkIn(1));
    expect(todayAt(input, d).alerts.some((a) => a.kind === 'checkIn')).toBe(false);
  });
});

describe('next cycle [D56]', () => {
  it('rebases percent-defined starts from the week 24 tests', () => {
    const input = makeInput();
    const tests: Record<string, Partial<LineResult['sets'][number]>> = {
      testHspu: { reps: 18 },
      testHandstand: { seconds: 100 },
    };
    const policy: Policy = (p) => (tests[p.line] ? { ...perfect(p), sets: [{ set: 0, clean: true, ...tests[p.line] }] } : 'perfect');
    const { end } = simulate(input, 24, policy);
    expect(todayAt(input, end).walk.status).toBe('cycleComplete');
    input.events.push({ type: 'newCycle', at: noon(end) - 1000, cycle: 2 });
    const { days } = simulate(input, 2, undefined, undefined, end);
    const w1 = (d: number) => days.get(`1-${d}`);
    expect(w1(1)!.walk.current.pos.cycle).toBe(2);
    expect(desc(w1(1), 'handstand')).toBe('3 x 65 s');
    expect(desc(w1(1), 'hspuB1')).toBe('5 x 10');
    expect(describeTarget(LINES.hspuEasy.target(w1(1)!.states.hspuEasy, {} as never)!)).toBe('3 x 7'); // 40% of 18
    expect(desc(w1(1), 'archer')).toBe('4 x 4 per side');
  });
});
