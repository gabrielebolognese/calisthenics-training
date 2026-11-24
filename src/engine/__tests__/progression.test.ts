import { beforeAll, describe, expect, it } from 'vitest';
import { LINES } from '../../plan/progression';
import type { LineId } from '../../plan/types';
import { addDays } from '../dates';
import { describeTarget } from '../describe';
import type { Today } from '../index';
import { dpNext } from '../rules';
import type { Effort, LinePrescription, Outcome } from '../types';
import { DEFAULT_SETTINGS, failed, makeInput, perfect, simulate, START, todayAt, trainOn } from './helpers';

const at = (days: Map<string, Today>, week: number, day: number, id: LineId) => {
  const t = days.get(`${week}-${day}`);
  const l = t?.prescription.lines.find((x) => x.line === id);
  return l ? describeTarget(l) : undefined;
};

// Synthetic outcomes for unit-testing a line's advance().
const ctx = (over: Record<string, unknown> = {}) =>
  ({ settings: DEFAULT_SETTINGS, blockWeek: 1, block: 1, ...over }) as never;
const outcome = (success: boolean, effort?: Effort, progresses = true): Outcome => ({
  prescription: { progresses } as LinePrescription,
  result: { line: 'archer', status: 'complete', sets: [], effort },
  success,
  below: !success,
  attempted: true,
});
const step = <S,>(id: LineId, s: S, o: Outcome, c = ctx()): S => LINES[id].advance!(s, o, c);
const tgt = (id: LineId, s: unknown, c = ctx()) => describeTarget(LINES[id].target(s, c)!);

describe('double progression [D02]', () => {
  it('fills evenly, passing through every N x k', () => {
    const seq = [[2, 2, 2, 2]];
    let cur: number[] | null = [2, 2, 2, 2];
    while ((cur = dpNext(cur, 4))) seq.push(cur);
    expect(seq.map((r) => r.join(''))).toEqual(['2222', '3222', '3322', '3332', '3333', '4333', '4433', '4443', '4444']);
  });

  it('HSPU Block 1: 5x6 up to 5x8, then a 6th set of 6 that climbs to 8, then hold', () => {
    let s = LINES.hspuB1.init(makeInput().baselines, DEFAULT_SETTINGS);
    const seen: string[] = [];
    for (let i = 0; i < 14; i++) {
      seen.push(tgt('hspuB1', s));
      s = step('hspuB1', s, outcome(true, 'right'));
    }
    expect(seen.slice(0, 2)).toEqual(['5 x 6', '7, 6, 6, 6, 6']);
    expect(seen[10]).toBe('5 x 8');
    expect(seen[11]).toBe('8, 8, 8, 8, 8, 6');
    expect(seen[13]).toBe('6 x 8');
    expect(tgt('hspuB1', step('hspuB1', s, outcome(true)))).toBe('6 x 8');
  });

  it('abs: all sets at the top add 5 kg and reset the reps', () => {
    let s = LINES.weightedSitup.init(makeInput().baselines, DEFAULT_SETTINGS);
    for (let i = 0; i < 12; i++) s = step('weightedSitup', s, outcome(true, 'right'));
    expect(tgt('weightedSitup', s)).toBe('+5 kg 3 x 12');
    expect(tgt('weightedSitup', step('weightedSitup', s, outcome(true, 'right')))).toBe('+10 kg 3 x 8');
  });
});

describe('success rule (PLAN_SPEC §7.1)', () => {
  const s0 = () => LINES.archer.init(makeInput().baselines, DEFAULT_SETTINGS);
  it('progresses only on success and not Hard', () => {
    expect(tgt('archer', step('archer', s0(), outcome(true, 'right')))).toBe('3, 2, 2, 2 per side');
    expect(tgt('archer', step('archer', s0(), outcome(false, 'right')))).toBe('4 x 2 per side');
  });

  it('a not-clean set, fewer reps, a Hard rating or a skipped line all repeat the numbers', () => {
    const input = makeInput();
    trainOn(input, START, (p) => (p.line === 'archer' ? failed(p) : p.line === 'pseudoPlanche' ? perfect(p, { effort: 'hard' }) : 'perfect'));
    const { t } = nextDay1(input);
    expect(describeTarget(t.prescription.lines.find((l) => l.line === 'archer')!)).toBe('4 x 2 per side');
    expect(describeTarget(t.prescription.lines.find((l) => l.line === 'pseudoPlanche')!)).toBe('3 x 8');
    expect(describeTarget(t.prescription.lines.find((l) => l.line === 'handstand')!)).toBe('4 x 40 s');
  });

  it('a skipped line repeats', () => {
    const input = makeInput();
    trainOn(input, START, (p) => (p.line === 'archer' ? 'skip' : 'perfect'));
    expect(describeTarget(nextDay1(input).t.prescription.lines.find((l) => l.line === 'archer')!)).toBe('4 x 2 per side');
  });
});

/** After Day 1 on START: trains Days 2–7 cleanly and returns week 2's Day 1. */
function nextDay1(input: ReturnType<typeof makeInput>) {
  for (let i = 1; i < 7; i++) trainOn(input, addDays(START, i));
  return { t: todayAt(input, addDays(START, 7)) };
}

describe('Block 1 projection if every session succeeds (PLAN_SPEC §7.8)', () => {
  let days: Map<string, Today>;
  beforeAll(() => {
    days = simulate(makeInput(), 7).days;
  });

  const weeks = [1, 2, 3, 4, 5, 6, 7];
  const row = (day: number, id: LineId) => weeks.map((w) => at(days, w, day, id));

  it('handstand +5 s per week', () => {
    expect(row(1, 'handstand')).toEqual(['4 x 35 s', '4 x 40 s', '4 x 45 s', '4 x 50 s', '4 x 55 s', '4 x 60 s', '4 x 65 s']);
  });

  it('planche: one-leg to 6x5 s, then half-straddle and band straddle replace adv tuck in week 4', () => {
    expect(row(1, 'plancheOneLeg').map((x) => x?.split(' x ')[1])).toEqual(['3 s per leg', '4 s per leg', '5 s per leg', '5 s per leg', '5 s per leg', '5 s per leg', '5 s per leg']);
    expect(row(1, 'plancheAdvTuck')).toEqual(['3 x 8 s', '3 x 9 s', '3 x 10 s', undefined, undefined, undefined, undefined]);
    expect(row(1, 'plancheHalfStraddle')).toEqual([undefined, undefined, undefined, '3 x 4 s', '3 x 5 s', '3 x 6 s', '3 x 7 s']);
    expect(row(1, 'plancheBandStraddle')).toEqual([undefined, undefined, undefined, '3 x 5 s', '3 x 6 s', '3 x 7 s', '3 x 8 s']);
  });

  it('planche leans +2 s per session up to 30 s, then lean further and start again at 20 s [P03]', () => {
    expect(row(4, 'plancheLean')).toEqual(['3 x 20 s', '3 x 22 s', '3 x 24 s', '3 x 26 s', '3 x 28 s', '3 x 30 s', '3 x 20 s']);
    expect(days.get('7-4')!.prescription.lines.find((l) => l.line === 'plancheLean')!.note).toMatch(/Lean further/);
  });

  it('90 degree push-up sequence and holds', () => {
    expect(row(1, 'pushup90')).toEqual([
      'EMOM 6 x 1',
      'EMOM 7 x 1',
      'EMOM 8 x 1',
      '4 x 2 every 2 min',
      '5 x 2 every 2 min',
      '3 x 3 every 2 min',
      '3 x 3 every 2 min',
    ]);
    expect(row(4, 'hold90')).toEqual(['4 x 5 s', '4 x 6 s', '4 x 7 s', '4 x 8 s', '4 x 9 s', '4 x 10 s', '4 x 10 s']);
  });

  it('double progression lines in week 7', () => {
    expect(at(days, 7, 1, 'archer')).toBe('4, 4, 3, 3 per side');
    expect(at(days, 7, 1, 'pseudoPlanche')).toBe('3 x 10');
    expect(at(days, 7, 4, 'hspuB1')).toBe('8, 7, 7, 7, 7');
    expect(at(days, 7, 4, 'dips')).toBe('3 x 14');
  });

  it('abs lines move twice a week', () => {
    expect(row(2, 'weightedSitup')).toEqual([
      '+5 kg 3 x 8',
      '+5 kg 9, 9, 8',
      '+5 kg 10, 9, 9',
      '+5 kg 3 x 10',
      '+5 kg 11, 11, 10',
      '+5 kg 12, 11, 11',
      '+5 kg 3 x 12',
    ]);
    expect(row(5, 'legRaise').slice(0, 3)).toEqual(['11, 10, 10', '3 x 11', '12, 12, 11']);
  });

  it('the easy day stays fixed: light planche and easy HSPU do not progress', () => {
    expect(row(6, 'plancheLight')).toEqual(weeks.map(() => '5 x 3 s per leg'));
    expect(row(6, 'hspuEasy')).toEqual(weeks.map(() => '3 x 4'));
  });

  it('lines at their top say so', () => {
    const hold = days.get('7-4')!.prescription.lines.find((l) => l.line === 'hold90')!;
    expect(hold.note).toMatch(/Top of the plan/);
  });
});

describe('the full 24 weeks if every session succeeds', () => {
  let days: Map<string, Today>;
  beforeAll(() => {
    days = simulate(makeInput(), 24).days;
  });

  it('HSPU changes method per block: DP, total 50, total 60 then 70 with top sets', () => {
    expect(at(days, 9, 4, 'hspuB2')).toBe('Total 50');
    expect(days.get('10-4')!.prescription.lines.find((l) => l.line === 'hspuB2')!.total!.lastSetsUsed).toBe(9);
    expect(at(days, 17, 4, 'hspuB3')).toBe('Total 60');
    expect(at(days, 18, 4, 'hspuB3')).toBe('Total 60, top set first');
    expect(at(days, 19, 4, 'hspuB3')).toBe('Total 60');
    expect(at(days, 20, 4, 'hspuB3')).toBe('Total 70, top set first');
    expect(at(days, 21, 4, 'hspuB3')).toBe('Total 70');
    expect(at(days, 22, 4, 'hspuB3')).toBe('Total 70, top set first');
  });

  it('dips go weighted after 3x15 [P03]', () => {
    expect(at(days, 11, 4, 'dips')).toBe('3 x 15');
    expect(at(days, 12, 4, 'dips')).toBe('+5 kg 3 x 8');
    expect(days.get('12-4')!.prescription.lines.find((l) => l.line === 'dips')!.name).toBe('Weighted dips');
  });

  it('band-assisted straddle restarts with a lighter band at the top', () => {
    const l = days.get('11-1')!.prescription.lines.find((x) => x.line === 'plancheBandStraddle')!;
    expect(describeTarget(l)).toBe('3 x 5 s');
    expect(l.note).toMatch(/lighter band/);
  });

  it('abs days run as normal in deload and test weeks', () => {
    for (const w of [8, 16, 24]) {
      expect(days.get(`${w}-2`)!.walk.current.kind).toBe('training');
      expect(days.get(`${w}-2`)!.prescription.lines.every((l) => l.progresses)).toBe(true);
      expect(days.get(`${w}-5`)!.prescription.lines.map((l) => l.line)).toEqual(['legRaise', 'windshieldWiper', 'weightedSitup', 'dragonFlag']);
    }
  });
});

describe('weekly handstand and the max (H1, [D29], [D30])', () => {
  it('no +5 s when a Day 4 handstand set fails', () => {
    const input = makeInput();
    const { days } = simulate(input, 2, (p, d) => (p.line === 'handstand' && d.pos.day === 4 && d.pos.week === 1 ? failed(p) : 'perfect'));
    expect(at(days, 2, 1, 'handstand')).toBe('4 x 35 s');
  });

  it('a higher max raises the working time to 65% of it, rounded to 5 s', () => {
    const input = makeInput();
    const { days } = simulate(input, 2, undefined, { maxSeconds: 75 });
    // max(35 + 5, round5(0.65 × 75 = 48.75) = 50)
    expect(at(days, 2, 1, 'handstand')).toBe('4 x 50 s');
  });

  it('a new max never lowers the working time', () => {
    const input = makeInput();
    const { days } = simulate(input, 2, undefined, { maxSeconds: 56 });
    expect(at(days, 2, 1, 'handstand')).toBe('4 x 40 s');
  });

  it('a max ended by the shoulders adds chest-to-wall holds on Day 6', () => {
    const input = makeInput();
    const { days } = simulate(input, 1, (p) => (p.line === 'handstandMax' ? { ...perfect(p), endedBy: 'shoulders' } : 'perfect'));
    expect(at(days, 1, 6, 'chestToWall')).toBe('2 x 60 s');
  });
});

describe('easy HSPU follows the latest test [P03]', () => {
  it('3 x 40% of the week 8 AMRAP from week 9', () => {
    const { days } = simulate(makeInput(), 9, undefined, { amrapReps: 15 });
    expect(at(days, 7, 6, 'hspuEasy')).toBe('3 x 4');
    expect(at(days, 9, 6, 'hspuEasy')).toBe('3 x 6');
  });
});

describe('weighted lines and the plate setting', () => {
  it('weighted sit-ups and weighted dips step by the plate increment', () => {
    const c = ctx({ settings: { ...DEFAULT_SETTINGS, plateIncrement: 2.5 } });
    let s = LINES.weightedSitup.init(makeInput().baselines, DEFAULT_SETTINGS);
    for (let i = 0; i < 13; i++) s = step('weightedSitup', s, outcome(true, 'right'), c);
    expect(tgt('weightedSitup', s)).toBe('+7.5 kg 3 x 8');

    let d = LINES.dips.init(makeInput().baselines, DEFAULT_SETTINGS);
    for (let i = 0; i < 10; i++) d = step('dips', d, outcome(true, 'right'), c);
    expect(tgt('dips', d)).toBe('+5 kg 3 x 8');
    for (let i = 0; i < 13; i++) d = step('dips', d, outcome(true, 'right'), c);
    expect(tgt('dips', d)).toBe('+7.5 kg 3 x 8');
  });
});

describe('abs calibration [P06]', () => {
  it('weighted sit-ups: Easy adds a plate at the same reps until a Right or Hard rating', () => {
    let s = LINES.weightedSitup.init(makeInput().baselines, DEFAULT_SETTINGS);
    s = step('weightedSitup', s, outcome(true, 'easy'));
    expect(tgt('weightedSitup', s)).toBe('+10 kg 3 x 8');
    s = step('weightedSitup', s, outcome(true, 'easy'));
    expect(tgt('weightedSitup', s)).toBe('+15 kg 3 x 8');
    s = step('weightedSitup', s, outcome(true, 'right'));
    expect(tgt('weightedSitup', s)).toBe('+15 kg 9, 8, 8');
    // Once calibrated, Easy is a normal success.
    s = step('weightedSitup', s, outcome(true, 'easy'));
    expect(tgt('weightedSitup', s)).toBe('+15 kg 9, 9, 8');
  });

  it('a Hard session ends calibration even when it fails', () => {
    let s = LINES.weightedSitup.init(makeInput().baselines, DEFAULT_SETTINGS);
    s = step('weightedSitup', s, outcome(false, 'hard'));
    s = step('weightedSitup', s, outcome(true, 'easy'));
    expect(tgt('weightedSitup', s)).toBe('+5 kg 9, 8, 8');
  });

  it('leg raises and dragon flags: Easy jumps to the next stage while calibrating', () => {
    let l = LINES.legRaise.init(makeInput().baselines, DEFAULT_SETTINGS);
    l = step('legRaise', l, outcome(true, 'easy'));
    expect(tgt('legRaise', l)).toBe('+3 kg 3 x 10');
    let d = LINES.dragonFlag.init(makeInput().baselines, DEFAULT_SETTINGS);
    d = step('dragonFlag', d, outcome(true, 'easy'));
    expect(LINES.dragonFlag.target(d, ctx())!.name).toBe('Slow dragon flag');
  });
});

describe('abs variations', () => {
  it('leg raises: bodyweight to 3x15, then +3 kg to 3x20, then slow at +3 kg; the load never passes 3 kg [P05]', () => {
    let s = LINES.legRaise.init(makeInput().baselines, DEFAULT_SETTINGS);
    for (let i = 0; i < 15; i++) s = step('legRaise', s, outcome(true, 'right'));
    expect(tgt('legRaise', s)).toBe('3 x 15');
    s = step('legRaise', s, outcome(true, 'right'));
    expect(tgt('legRaise', s)).toBe('+3 kg 3 x 10');
    for (let i = 0; i < 30; i++) s = step('legRaise', s, outcome(true, 'right'));
    expect(tgt('legRaise', s)).toBe('+3 kg 3 x 20');
    s = step('legRaise', s, outcome(true, 'right'));
    expect(LINES.legRaise.target(s, ctx())!.name).toBe('Slow hanging leg raise');
    expect(tgt('legRaise', s)).toBe('+3 kg 3 x 10');
    for (let i = 0; i < 20; i++) s = step('legRaise', s, outcome(true, 'right'));
    expect(tgt('legRaise', s)).toBe('+3 kg 3 x 15');
    expect(LINES.legRaise.target(s, ctx())!.note).toMatch(/Top of the plan/);
  });

  it('restart at 80% keeps the +3 kg and cuts the reps instead', () => {
    let s = LINES.legRaise.init(makeInput().baselines, DEFAULT_SETTINGS);
    for (let i = 0; i < 16; i++) s = step('legRaise', s, outcome(true, 'right'));
    expect(tgt('legRaise', LINES.legRaise.scale80!(s, DEFAULT_SETTINGS))).toBe('+3 kg 3 x 8');
  });

  it('windshield wipers: lying 2x8 → 2x12 per side, then hanging 2x4', () => {
    let s = LINES.windshieldWiper.init(makeInput().baselines, DEFAULT_SETTINGS);
    expect(tgt('windshieldWiper', s)).toBe('2 x 8 per side');
    for (let i = 0; i < 9; i++) s = step('windshieldWiper', s, outcome(true, 'right'));
    expect(LINES.windshieldWiper.target(s, ctx())!.name).toBe('Hanging windshield wiper');
    expect(tgt('windshieldWiper', s)).toBe('2 x 4 per side');
  });

  it('dragon flags: 3x5 → 3x8, then slow, then slow with +3 kg', () => {
    let s = LINES.dragonFlag.init(makeInput().baselines, DEFAULT_SETTINGS);
    for (let i = 0; i < 10; i++) s = step('dragonFlag', s, outcome(true, 'right'));
    expect(LINES.dragonFlag.target(s, ctx())!.note).toMatch(/4 s down/);
    for (let i = 0; i < 10; i++) s = step('dragonFlag', s, outcome(true, 'right'));
    expect(tgt('dragonFlag', s)).toBe('+3 kg 3 x 5');
  });
});

describe('90 degree push-up rule', () => {
  it('a not-clean rep ends the line for the day', () => {
    const t = todayAt(makeInput(), START);
    const l = t.prescription.lines.find((x) => x.line === 'pushup90')!;
    expect(l.endOnNotClean).toBe(true);
    expect(l.notCleanLabel).toBe('Partial (80°)');
  });
});
