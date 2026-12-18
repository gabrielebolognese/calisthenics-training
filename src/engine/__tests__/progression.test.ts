import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ABS_LINES } from '../../plan/abs';
import { EXERCISES } from '../../plan/exercises';
import { LINES } from '../../plan/progression';
import { ABS_WARMUP, WARMUP } from '../../plan/warmup';
import type { LineId } from '../../plan/types';
import { addDays } from '../dates';
import { describeTarget } from '../describe';
import type { Today } from '../index';
import { dpNext } from '../rules';
import type { Effort, LinePrescription, Outcome } from '../types';
import { DEFAULT_SETTINGS, failed, makeInput, perfect, simulate, START, todayAt, trainOn } from './helpers';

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
    for (let i = 0; i < 16; i++) s = step('weightedSitup', s, outcome(true, 'right'));
    expect(tgt('weightedSitup', s)).toBe('+10 kg 4 x 10');
    expect(tgt('weightedSitup', step('weightedSitup', s, outcome(true, 'right')))).toBe('+15 kg 4 x 6');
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
    trainOn(input, START, (p) => (p.line === 'archer' ? failed(p) : p.line === 'dips' ? perfect(p, { effort: 'hard' }) : 'perfect'));
    const { t } = nextDay1(input);
    expect(describeTarget(t.prescription.lines.find((l) => l.line === 'archer')!)).toBe('4 x 2 per side');
    expect(describeTarget(t.prescription.lines.find((l) => l.line === 'dips')!)).toBe('3 x 12');
    expect(describeTarget(t.prescription.lines.find((l) => l.line === 'handstand')!)).toBe('3 x 40 s');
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
    expect(row(1, 'handstand')).toEqual(['3 x 35 s', '3 x 40 s', '3 x 45 s', '3 x 50 s', '3 x 55 s', '3 x 60 s', '3 x 65 s']);
  });

  it('planche: full planche +1 s per clean session; one-leg to 6x5 s, then half-straddle and band straddle take over in week 4', () => {
    expect(row(5, 'plancheFull')).toEqual(['3 x 2 s', '3 x 3 s', '3 x 4 s', '3 x 5 s', '3 x 6 s', '3 x 7 s', '3 x 8 s']);
    expect(row(5, 'plancheOneLeg')).toEqual(['6 x 3 s per leg', '6 x 4 s per leg', '6 x 5 s per leg', undefined, undefined, undefined, undefined]);
    expect(row(5, 'plancheAdvTuck')).toEqual(['3 x 8 s', '3 x 9 s', '3 x 10 s', undefined, undefined, undefined, undefined]);
    expect(row(5, 'plancheHalfStraddle')).toEqual([undefined, undefined, undefined, '3 x 4 s', '3 x 5 s', '3 x 6 s', '3 x 7 s']);
    expect(row(5, 'plancheBandStraddle')).toEqual([undefined, undefined, undefined, '3 x 5 s', '3 x 6 s', '3 x 7 s', '3 x 8 s']);
  });

  it('planche leans +2 s per session up to 30 s, then lean further and start again at 20 s [P03]', () => {
    expect(row(5, 'plancheLean')).toEqual(['3 x 20 s', '3 x 22 s', '3 x 24 s', '3 x 26 s', '3 x 28 s', '3 x 30 s', '3 x 20 s']);
    expect(days.get('7-5')!.prescription.lines.find((l) => l.line === 'plancheLean')!.note).toMatch(/Lean further/);
  });

  it('planche presses: tuck planche push-ups and pseudo planche push-ups climb by double progression', () => {
    expect(row(5, 'tuckPlanchePushup')).toEqual(['4 x 5', '6, 5, 5, 5', '6, 6, 5, 5', '6, 6, 6, 5', '4 x 6', '7, 6, 6, 6', '7, 7, 6, 6']);
    expect(at(days, 7, 5, 'pseudoPlanche')).toBe('3 x 10');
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
    expect(row(1, 'hold90')).toEqual(['4 x 5 s', '4 x 6 s', '4 x 7 s', '4 x 8 s', '4 x 9 s', '4 x 10 s', '4 x 10 s']);
  });

  it('double progression lines in week 7', () => {
    expect(at(days, 7, 1, 'archer')).toBe('4, 4, 3, 3 per side');
    expect(at(days, 7, 1, 'hspuB1')).toBe('8, 7, 7, 7, 7');
    expect(at(days, 7, 1, 'dips')).toBe('3 x 14');
  });

  it('one-arm work, on both balance days: swings by double progression, finger holds +2 s then one finger fewer [Q04] [H01]', () => {
    // Day 3 and Day 7 run the same lines, so each clean session moves them: twice a week.
    const both = (id: LineId) => [1, 2, 3, 4].flatMap((w) => [at(days, w, 3, id), at(days, w, 7, id)]);
    expect(both('oahsSwing').slice(0, 4)).toEqual(['4 x 5 per side', '6, 5, 5, 5 per side', '6, 6, 5, 5 per side', '6, 6, 6, 5 per side']);
    expect(both('oahsFinger')).toEqual([
      '6 x 10 s per arm',
      '6 x 12 s per arm',
      '6 x 14 s per arm',
      '6 x 16 s per arm',
      '6 x 18 s per arm',
      '6 x 20 s per arm',
      '6 x 8 s per arm',
      '6 x 10 s per arm',
    ]);
    expect(days.get('4-3')!.prescription.lines.find((l) => l.line === 'oahsFinger')!.name).toBe('One arm + 2 fingers');
  });

  it('abs lines move two or three times a week', () => {
    expect(row(2, 'weightedSitup')).toEqual([
      '+10 kg 4 x 6',
      '+10 kg 7, 7, 6, 6',
      '+10 kg 4 x 7',
      '+10 kg 8, 8, 7, 7',
      '+10 kg 4 x 8',
      '+10 kg 9, 9, 8, 8',
      '+10 kg 4 x 9',
    ]);
    expect(row(4, 'legRaise').slice(0, 3)).toEqual(['11, 10, 10, 10', '11, 11, 11, 10', '12, 11, 11, 11']);
  });

  it('no conditioning day any more: easy HSPU, dips, push-ups and L-sits are not prescribed [H01]', () => {
    const gone: LineId[] = ['handstandPractice', 'hspuEasy', 'dipsEasy', 'pushupEasy', 'lSit'];
    for (const t of days.values()) expect(t.prescription.lines.filter((l) => gone.includes(l.line))).toEqual([]);
  });

  it('lines at their top say so', () => {
    const hold = days.get('7-1')!.prescription.lines.find((l) => l.line === 'hold90')!;
    expect(hold.note).toMatch(/Top of the plan/);
  });
});

describe('the full 24 weeks if every session succeeds', () => {
  let days: Map<string, Today>;
  beforeAll(() => {
    days = simulate(makeInput(), 24).days;
  });

  it('HSPU changes method per block: DP, total 50, total 60 then 70 with top sets', () => {
    expect(at(days, 9, 1, 'hspuB2')).toBe('Total 50');
    expect(days.get('10-1')!.prescription.lines.find((l) => l.line === 'hspuB2')!.total!.lastSetsUsed).toBe(9);
    expect(at(days, 17, 1, 'hspuB3')).toBe('Total 60');
    expect(at(days, 18, 1, 'hspuB3')).toBe('Total 60, top set first');
    expect(at(days, 19, 1, 'hspuB3')).toBe('Total 60');
    expect(at(days, 20, 1, 'hspuB3')).toBe('Total 70, top set first');
    expect(at(days, 21, 1, 'hspuB3')).toBe('Total 70');
    expect(at(days, 22, 1, 'hspuB3')).toBe('Total 70, top set first');
  });

  it('dips go weighted after 3x15 [P03]', () => {
    expect(at(days, 11, 1, 'dips')).toBe('3 x 15');
    expect(at(days, 12, 1, 'dips')).toBe('+5 kg 3 x 8');
    expect(days.get('12-1')!.prescription.lines.find((l) => l.line === 'dips')!.name).toBe('Weighted dips');
  });

  it('band-assisted straddle restarts with a lighter band at the top', () => {
    const l = days.get('11-5')!.prescription.lines.find((x) => x.line === 'plancheBandStraddle')!;
    expect(describeTarget(l)).toBe('3 x 5 s');
    expect(l.note).toMatch(/lighter band/);
  });

  it('abs days run as normal in deload and test weeks', () => {
    for (const w of [8, 16, 24]) {
      for (const d of [2, 4, 6]) {
        expect(days.get(`${w}-${d}`)!.walk.current.kind).toBe('training');
        expect(days.get(`${w}-${d}`)!.prescription.lines.every((l) => l.progresses)).toBe(true);
      }
      expect(days.get(`${w}-4`)!.prescription.lines.map((l) => l.line)).toEqual(['legRaise', 'windshieldWiper', 'weightedVup', 'weightedSitup', 'hollowHold']);
    }
  });
});

describe('weekly handstand and the max (H1, [D29], [D30])', () => {
  it('no +5 s when a handstand set fails', () => {
    const input = makeInput();
    const { days } = simulate(input, 2, (p, d) => (p.line === 'handstand' && d.pos.week === 1 ? failed(p) : 'perfect'));
    expect(at(days, 2, 1, 'handstand')).toBe('3 x 35 s');
  });

  it('a higher max raises the working time to 65% of it, rounded to 5 s', () => {
    const input = makeInput();
    const { days } = simulate(input, 2, undefined, { maxSeconds: 75 });
    // max(35 + 5, round5(0.65 × 75 = 48.75) = 50)
    expect(at(days, 2, 1, 'handstand')).toBe('3 x 50 s');
  });

  it('a new max never lowers the working time', () => {
    const input = makeInput();
    const { days } = simulate(input, 2, undefined, { maxSeconds: 56 });
    expect(at(days, 2, 1, 'handstand')).toBe('3 x 40 s');
  });

  it('a higher max also lengthens the long holds on the balance day to 75% of it [Q05]', () => {
    const input = makeInput();
    const { days } = simulate(input, 2, undefined, { maxSeconds: 80 });
    expect(at(days, 1, 3, 'handstandLong')).toBe('3 x 40 s');
    expect(at(days, 2, 3, 'handstandLong')).toBe('3 x 60 s');
  });

  it('a max ended by the shoulders adds chest-to-wall holds on Day 7, now a balance day [H01]', () => {
    const input = makeInput();
    const { days } = simulate(input, 1, (p) => (p.line === 'handstandMax' ? { ...perfect(p), endedBy: 'shoulders' } : 'perfect'));
    expect(at(days, 1, 7, 'chestToWall')).toBe('2 x 60 s');
  });
});

describe('easy HSPU follows the latest test [P03]', () => {
  // Kept so plan 3 conditioning days replay [H01]; no current day prescribes it.
  it('3 x 40% of the week 8 AMRAP from week 9', () => {
    const { days } = simulate(makeInput(), 9, undefined, { amrapReps: 15 });
    const easy = (t: Today) => describeTarget(LINES.hspuEasy.target(t.states.hspuEasy, {} as never)!);
    expect(easy(days.get('7-1')!)).toBe('3 x 4');
    expect(easy(days.get('9-1')!)).toBe('3 x 6');
  });
});

describe('weighted lines and the plate setting', () => {
  it('weighted sit-ups and weighted dips step by the plate increment', () => {
    const c = ctx({ settings: { ...DEFAULT_SETTINGS, plateIncrement: 2.5 } });
    let s = LINES.weightedSitup.init(makeInput().baselines, DEFAULT_SETTINGS);
    for (let i = 0; i < 17; i++) s = step('weightedSitup', s, outcome(true, 'right'), c);
    expect(tgt('weightedSitup', s)).toBe('+12.5 kg 4 x 6');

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
    expect(tgt('weightedSitup', s)).toBe('+15 kg 4 x 6');
    s = step('weightedSitup', s, outcome(true, 'easy'));
    expect(tgt('weightedSitup', s)).toBe('+20 kg 4 x 6');
    s = step('weightedSitup', s, outcome(true, 'right'));
    expect(tgt('weightedSitup', s)).toBe('+20 kg 7, 6, 6, 6');
    // Once calibrated, Easy is a normal success.
    s = step('weightedSitup', s, outcome(true, 'easy'));
    expect(tgt('weightedSitup', s)).toBe('+20 kg 7, 7, 6, 6');
  });

  it('a Hard session ends calibration even when it fails', () => {
    let s = LINES.weightedSitup.init(makeInput().baselines, DEFAULT_SETTINGS);
    s = step('weightedSitup', s, outcome(false, 'hard'));
    s = step('weightedSitup', s, outcome(true, 'easy'));
    expect(tgt('weightedSitup', s)).toBe('+10 kg 7, 6, 6, 6');
  });

  it('leg raises, dragon flags, swings, tuck planche push-ups: Easy jumps to the next stage while calibrating', () => {
    let l = LINES.legRaise.init(makeInput().baselines, DEFAULT_SETTINGS);
    l = step('legRaise', l, outcome(true, 'easy'));
    expect(tgt('legRaise', l)).toBe('+3 kg 4 x 10');
    let d = LINES.dragonFlag.init(makeInput().baselines, DEFAULT_SETTINGS);
    d = step('dragonFlag', d, outcome(true, 'easy'));
    expect(LINES.dragonFlag.target(d, ctx())!.name).toBe('Slow dragon flag');
    let w = LINES.oahsSwing.init(makeInput().baselines, DEFAULT_SETTINGS);
    w = step('oahsSwing', w, outcome(true, 'easy'));
    expect(LINES.oahsSwing.target(w, ctx())!.name).toBe('Straddle swing with hand lift');
    let t = LINES.tuckPlanchePushup.init(makeInput().baselines, DEFAULT_SETTINGS);
    t = step('tuckPlanchePushup', t, outcome(true, 'easy'));
    expect(LINES.tuckPlanchePushup.target(t, ctx())!.name).toBe('Adv tuck planche push-ups');
  });

  it('calibrating holds ask the rating until it is set: finger holds and the hollow hold [Q10]', () => {
    let f = LINES.oahsFinger.init(makeInput().baselines, DEFAULT_SETTINGS);
    expect(LINES.oahsFinger.target(f, ctx())!.rateable).toBe(true);
    f = step('oahsFinger', f, outcome(true, 'easy'));
    expect(LINES.oahsFinger.target(f, ctx())!.name).toBe('One arm + 2 fingers');
    f = step('oahsFinger', f, outcome(true, 'right'));
    expect(tgt('oahsFinger', f)).toBe('6 x 10 s per arm');
    expect(LINES.oahsFinger.target(f, ctx())!.rateable).toBe(false);
    let h = LINES.hollowHold.init(makeInput().baselines, DEFAULT_SETTINGS);
    h = step('hollowHold', h, outcome(true, 'right'));
    expect(tgt('hollowHold', h)).toBe('2 x 33 s');
  });
});

describe('one-arm handstand tries [Q04]', () => {
  const tries = (yes: number, status: 'complete' | 'stoppedEarly' = 'complete'): Outcome => ({
    prescription: { progresses: true } as LinePrescription,
    result: { line: 'oahsTries', status, sets: [], attempts: Array.from({ length: 12 }, (_, i) => i < yes) },
    success: true,
    below: false,
    attempted: true,
  });
  const q = (s: unknown) => LINES.oahsTries.target(s, ctx())!.attemptQuestion;

  it('8 yes out of 12 raise the bar: 2 s, 3 s, 5 s, 8 s …', () => {
    let s = LINES.oahsTries.init(makeInput().baselines, DEFAULT_SETTINGS);
    expect(q(s)).toBe('Held 2 s?');
    s = step('oahsTries', s, tries(7));
    expect(q(s)).toBe('Held 2 s?');
    s = step('oahsTries', s, tries(8));
    expect(q(s)).toBe('Held 3 s?');
    s = step('oahsTries', s, tries(12));
    expect(q(s)).toBe('Held 5 s?');
    // A session cut short does not count.
    expect(q(step('oahsTries', s, tries(12, 'stoppedEarly')))).toBe('Held 5 s?');
  });

  it('the 80% restart steps back one level', () => {
    let s = LINES.oahsTries.init(makeInput().baselines, DEFAULT_SETTINGS);
    s = step('oahsTries', step('oahsTries', s, tries(9)), tries(9));
    expect(q(LINES.oahsTries.scale80!(s, DEFAULT_SETTINGS))).toBe('Held 3 s?');
  });
});

describe('abs variations', () => {
  it('leg raises: bodyweight to 4x15, then +3 kg to 4x20, then slow at +3 kg; the load never passes 3 kg [P05]', () => {
    let s = LINES.legRaise.init(makeInput().baselines, DEFAULT_SETTINGS);
    for (let i = 0; i < 20; i++) s = step('legRaise', s, outcome(true, 'right'));
    expect(tgt('legRaise', s)).toBe('4 x 15');
    s = step('legRaise', s, outcome(true, 'right'));
    expect(tgt('legRaise', s)).toBe('+3 kg 4 x 10');
    for (let i = 0; i < 40; i++) s = step('legRaise', s, outcome(true, 'right'));
    expect(tgt('legRaise', s)).toBe('+3 kg 4 x 20');
    s = step('legRaise', s, outcome(true, 'right'));
    expect(LINES.legRaise.target(s, ctx())!.name).toBe('Slow lying leg raise');
    expect(tgt('legRaise', s)).toBe('+3 kg 4 x 10');
    for (let i = 0; i < 30; i++) s = step('legRaise', s, outcome(true, 'right'));
    expect(tgt('legRaise', s)).toBe('+3 kg 4 x 15');
    expect(LINES.legRaise.target(s, ctx())!.note).toMatch(/Top of the plan/);
  });

  it('restart at 80% keeps the +3 kg and cuts the reps instead', () => {
    let s = LINES.legRaise.init(makeInput().baselines, DEFAULT_SETTINGS);
    for (let i = 0; i < 21; i++) s = step('legRaise', s, outcome(true, 'right'));
    expect(tgt('legRaise', LINES.legRaise.scale80!(s, DEFAULT_SETTINGS))).toBe('+3 kg 4 x 8');
  });

  it('windshield wipers, all lying (no bar): 3x8 → 3x12 per side, then +3 kg 3x6 → 3x10, then slow at +3 kg', () => {
    let s = LINES.windshieldWiper.init(makeInput().baselines, DEFAULT_SETTINGS);
    expect(tgt('windshieldWiper', s)).toBe('3 x 8 per side');
    for (let i = 0; i < 13; i++) s = step('windshieldWiper', s, outcome(true, 'right'));
    expect(LINES.windshieldWiper.target(s, ctx())!.name).toBe('Lying windshield wiper');
    expect(tgt('windshieldWiper', s)).toBe('+3 kg 3 x 6 per side');
    for (let i = 0; i < 13; i++) s = step('windshieldWiper', s, outcome(true, 'right'));
    expect(LINES.windshieldWiper.target(s, ctx())!.name).toBe('Slow lying windshield wiper');
    expect(tgt('windshieldWiper', s)).toBe('+3 kg 3 x 6 per side');
  });

  it('no abs line, dips or warm-up needs a bar, at any stage [Q15]', () => {
    const text: string[] = [...WARMUP, ...ABS_WARMUP].map((w) => w.name);
    const ids = [...ABS_LINES.map((d) => d.id), 'dips', 'dipsEasy'] as LineId[];
    for (const id of ids) {
      const def = LINES[id];
      let s = def.init(makeInput().baselines, DEFAULT_SETTINGS);
      for (let i = 0; i < 80; i++) {
        const t = def.target(s, ctx())!;
        text.push(t.name ?? '', t.note ?? '', EXERCISES[t.exercise].name, t.cue ?? EXERCISES[t.exercise].cue);
        if (!def.advance) break;
        s = step(id, s, outcome(true, 'right'));
      }
    }
    for (const n of text) expect(n).not.toMatch(/\bhang|toes to|\bbars?\b|pull-up/i);
  });

  it('dragon flags: 4x5 → 4x8, then slow, then slow with +3 kg, then 8 s negatives', () => {
    let s = LINES.dragonFlag.init(makeInput().baselines, DEFAULT_SETTINGS);
    for (let i = 0; i < 13; i++) s = step('dragonFlag', s, outcome(true, 'right'));
    expect(LINES.dragonFlag.target(s, ctx())!.note).toMatch(/4 s down/);
    for (let i = 0; i < 13; i++) s = step('dragonFlag', s, outcome(true, 'right'));
    expect(tgt('dragonFlag', s)).toBe('+3 kg 4 x 5');
    for (let i = 0; i < 13; i++) s = step('dragonFlag', s, outcome(true, 'right'));
    expect(LINES.dragonFlag.target(s, ctx())!.name).toBe('Dragon flag negative');
    expect(tgt('dragonFlag', s)).toBe('+3 kg 4 x 4');
  });

  it('twists and V-ups step up by the plate; the hollow hold goes plate overhead, then ankle weights', () => {
    let r = LINES.russianTwist.init(makeInput().baselines, DEFAULT_SETTINGS);
    for (let i = 0; i < 16; i++) r = step('russianTwist', r, outcome(true, 'right'));
    expect(tgt('russianTwist', r)).toBe('+10 kg 3 x 10 per side');
    let v = LINES.weightedVup.init(makeInput().baselines, DEFAULT_SETTINGS);
    for (let i = 0; i < 13; i++) v = step('weightedVup', v, outcome(true, 'right'));
    expect(tgt('weightedVup', v)).toBe('+10 kg 3 x 8');
    let h = LINES.hollowHold.init(makeInput().baselines, DEFAULT_SETTINGS);
    for (let i = 0; i < 11; i++) h = step('hollowHold', h, outcome(true, 'right'));
    expect(LINES.hollowHold.target(h, ctx())!.name).toBe('Hollow hold, plate overhead');
    for (let i = 0; i < 11; i++) h = step('hollowHold', h, outcome(true, 'right'));
    expect(LINES.hollowHold.target(h, ctx())!.name).toBe('Hollow hold, plate and ankle weights');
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
