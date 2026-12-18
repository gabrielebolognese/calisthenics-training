// Week 1 of plan 4 (2026-12-15 to 2026-12-17): the one-arm handstand and planche plan (DECISIONS Q01–Q10)
// with Push balance on Day 7 [H01]. Frozen in sessionsV4.ts; the current plan 5 is in plan5.test.ts.
import { describe, expect, it, vi } from 'vitest';
import { PLANS } from '../../plan/plans';
import { PLAN_V4 } from '../../plan/sessionsV4';
import { LINES } from '../../plan/progression';
import { ABS_WARMUP, WARMUP } from '../../plan/warmup';
import { addDays } from '../dates';
import { describeTarget } from '../describe';
import { ARM_SWITCH_REST, buildSteps, estimateSeconds, SWITCH_REST } from '../steps';
import type { Today } from '../index';
import { makeInput, START, todayAt, trainOn } from './helpers';

const { days: DAYS, tests: TEST_DAYS } = PLAN_V4;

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

function weekOne(settings = {}) {
  const input = makeInput({ settings });
  const days: Record<number, Today> = {};
  for (let i = 0; i < 7; i++) {
    const t = todayAt(input, addDays(START, i));
    days[t.walk.current.pos.day] = t;
    trainOn(input, addDays(START, i));
  }
  return days;
}

const summary = (t: Today) => t.prescription.lines.map((l) => [l.line, describeTarget(l), l.restSec]);
const ABS = ['dragonFlag', 'weightedSitup', 'russianTwist', 'legRaise', 'windshieldWiper', 'weightedVup', 'hollowHold'];

describe('week 1 numbers', () => {
  const w = weekOne();

  it('seven training days: push and abs alternate, two balance days [H01]', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((d) => w[d]!.prescription.title)).toEqual([
      'Push strength (dynamic)',
      'Abs A (heavy)',
      'Push balance (one-arm handstand)',
      'Abs B (lower abs)',
      'Push planche (holds and presses)',
      'Abs C (burnout)',
      'Push balance (one-arm handstand)',
    ]);
    for (let d = 1; d <= 7; d++) expect(w[d]!.walk.current.kind).toBe('training');
  });

  it('Day 1: Push strength, dynamic: handstand, 90°, HSPU, archer, 90° hold and negatives, dips', () => {
    expect(summary(w[1]!)).toEqual([
      ['handstand', '3 x 35 s', 90],
      ['pushup90', 'EMOM 6 x 1', 0],
      ['hspuB1', '5 x 6', 120],
      ['archer', '4 x 2 per side', 180],
      ['hold90', '4 x 5 s', 120],
      ['negative90', '3 x 1', 120],
      ['dips', '3 x 12', 90],
    ]);
    expect(w[1]!.prescription.lines.find((l) => l.line === 'hspuB1')!.rir).toBe('2–3');
  });

  it('Day 2: Abs A, heavy: four sets of dragon flags and +10 kg sit-ups, then twists, leg raises, the finisher', () => {
    expect(summary(w[2]!)).toEqual([
      ['dragonFlag', '4 x 5', 90],
      ['weightedSitup', '+10 kg 4 x 6', 75],
      ['russianTwist', '+5 kg 3 x 10 per side', 60],
      ['legRaise', '4 x 10', 60],
      ['hollowHold', '2 x 30 s', 45],
    ]);
    expect(w[2]!.prescription.lines[0]!.rir).toBe('1');
    expect(w[2]!.prescription.lines[1]!.rir).toBe('0–1');
    expect(w[2]!.prescription.notes.join(' ')).toContain('to failure');
  });

  it('Day 3: Push balance: swings, tries, finger holds and weight shifts first, then the two-arm max and long holds', () => {
    expect(summary(w[3]!)).toEqual([
      ['oahsSwing', '4 x 5 per side', 90],
      ['oahsTries', '12 attempts', 75],
      ['oahsFinger', '6 x 10 s per arm', 120],
      ['oahsShift', '3 max holds per arm', 120],
      ['handstandMax', 'Max hold', 180],
      ['handstandLong', '3 x 40 s', 120],
    ]);
    const tries = w[3]!.prescription.lines[1]!;
    expect(tries).toMatchObject({ alternate: true, attemptQuestion: 'Held 2 s?', progresses: true, askEffort: false });
    // Long holds: 75% of the best max (55 s at week 0), rounded to 5 s.
    expect(w[3]!.prescription.lines[5]!.note).toContain('55 s');
  });

  it('the one-arm work is about 70% of the balance day', () => {
    const p = w[3]!.prescription;
    const time = (two: boolean) =>
      estimateSeconds(buildSteps({ ...p, warmup: [], lines: p.lines.filter((l) => (l.exercise === 'handstand') === two) }));
    const share = time(false) / (time(false) + time(true));
    expect(share).toBeGreaterThan(0.65);
    expect(share).toBeLessThan(0.85);
  });

  it('Day 4: Abs B, leg raises first', () => {
    expect(w[4]!.prescription.lines.map((l) => l.line)).toEqual(['legRaise', 'windshieldWiper', 'weightedVup', 'weightedSitup', 'hollowHold']);
    // Day 2 went clean, so the lines it shares already moved one rep.
    expect(describeTarget(w[4]!.prescription.lines[0]!)).toBe('11, 10, 10, 10');
    expect(describeTarget(w[4]!.prescription.lines[3]!)).toBe('+10 kg 7, 6, 6, 6');
  });

  it('Day 5: Push planche: full planche first while fresh, the ladder down, presses, leans', () => {
    expect(summary(w[5]!)).toEqual([
      ['plancheFull', '3 x 2 s', 180],
      ['plancheAdvTuck', '3 x 8 s', 120],
      ['plancheOneLeg', '6 x 3 s per leg', 120],
      ['tuckPlanchePushup', '4 x 5', 120],
      ['pseudoPlanche', '3 x 8', 90],
      ['plancheLean', '3 x 20 s', 90],
    ]);
  });

  it('Day 6: Abs C, burnout: short rests', () => {
    expect(summary(w[6]!).map((x) => [x[0], x[2]])).toEqual([
      ['dragonFlag', 90],
      ['weightedVup', 45],
      ['windshieldWiper', 45],
      ['russianTwist', 45],
      ['hollowHold', 45],
    ]);
  });

  it('Day 7: Push balance again, the same session as Day 3, one session further on [H01]', () => {
    const shape = (d: number) => w[d]!.prescription.lines.map((l) => [l.line, l.restSec, l.restAfterSec]);
    expect(shape(7)).toEqual(shape(3));
    const swing = (d: number) => describeTarget(w[d]!.prescription.lines.find((l) => l.line === 'oahsSwing')!);
    expect([swing(3), swing(7)]).toEqual(['4 x 5 per side', '6, 5, 5, 5 per side']);
    expect(w[7]!.prescription.title).toBe('Push balance (one-arm handstand)');
  });

  it('no pull work and no human flag anywhere in the week', () => {
    const pull = ['highPull', 'weightedMu', 'flCluster', 'flRaise', 'weightedPullup', 'flag', 'muscleUp', 'pullup', 'tuckFlRow'];
    for (let d = 1; d <= 7; d++) {
      expect(w[d]!.prescription.lines.some((l) => pull.includes(l.exercise) || l.exercise.startsWith('flag'))).toBe(false);
    }
  });

  it('archer assisted set appears when the setting is on', () => {
    const v = weekOne({ archerAssistedSet: true });
    expect(v[1]!.prescription.lines.some((l) => l.line === 'archerAssisted')).toBe(true);
  });

  it('push days warm up 10 min, abs days 5 min', () => {
    for (const d of [1, 3, 5, 7]) expect(w[d]!.prescription.warmup).toBe(WARMUP);
    for (const d of [2, 4, 6]) expect(w[d]!.prescription.warmup).toBe(ABS_WARMUP);
  });

  it('the last line has no rest after it', () => {
    for (let d = 1; d <= 7; d++) expect(w[d]!.prescription.lines.at(-1)!.restAfterSec).toBe(0);
  });

  it('effort is asked on progressing rep lines, and on holds only while they calibrate', () => {
    const asks = (d: number) => w[d]!.prescription.lines.filter((l) => l.askEffort).map((l) => l.line);
    expect(asks(1)).toEqual(['pushup90', 'hspuB1', 'archer', 'dips']);
    expect(asks(2)).toEqual(['dragonFlag', 'weightedSitup', 'russianTwist', 'legRaise', 'hollowHold']);
    expect(asks(3)).toEqual(['oahsSwing', 'oahsFinger']);
    expect(asks(5)).toEqual(['tuckPlanchePushup', 'pseudoPlanche']);
    // Day 7 is a balance day: the swings still ask; the finger holds stopped calibrating on Day 3.
    expect(asks(7)).toEqual(['oahsSwing']);
    // Rated Right on Day 2: the hollow hold has its start, so Day 4 no longer asks.
    expect(w[4]!.prescription.lines.find((l) => l.line === 'hollowHold')!.askEffort).toBe(false);
  });

  it('sessions are stamped with the plan they follow', () => {
    for (let d = 1; d <= 7; d++) expect(w[d]!.prescription.plan).toBe(4);
  });
});

describe('weekly structure [Q02]', () => {
  const w = weekOne();
  const all = [1, 2, 3, 4, 5, 6, 7].map((d) => w[d]!.prescription.lines.map((l) => l.exercise as string));
  const daysWith = (pred: (e: string) => boolean) => all.filter((ex) => ex.some(pred)).length;

  it('handstand on three push days, straight-arm planche on one, one-arm work on two, HSPU on one, abs on three [H01]', () => {
    expect(daysWith((e) => e.startsWith('handstand'))).toBe(3);
    expect(daysWith((e) => e.startsWith('planche'))).toBe(1);
    expect(daysWith((e) => e.startsWith('oahs'))).toBe(2);
    expect(daysWith((e) => e === 'hspu' || e === 'archerHspu')).toBe(1);
    expect(daysWith((e) => ABS.includes(e))).toBe(3);
  });

  it('abs days hold only abs work; every main abs exercise trains twice, the finisher three times', () => {
    for (const d of [2, 4, 6]) {
      expect(DAYS[d]!.level).toBe('abs');
      expect(w[d]!.prescription.lines.every((l) => ABS.includes(l.line))).toBe(true);
    }
    const count = (id: string) => [2, 4, 6].filter((d) => w[d]!.prescription.lines.some((l) => l.line === id)).length;
    for (const id of ABS.filter((x) => x !== 'hollowHold')) expect(count(id)).toBe(2);
    expect(count('hollowHold')).toBe(3);
    expect([1, 3, 5, 7].map((d) => DAYS[d]!.level)).toEqual(['hard', 'skill', 'hard', 'skill']);
  });

  it('15 to 17 hard abs sets per abs day', () => {
    for (const d of [2, 4, 6]) {
      const sets = w[d]!.prescription.lines.reduce((a, l) => a + (l.reps?.length ?? l.seconds?.length ?? 0), 0);
      expect(sets).toBeGreaterThanOrEqual(15);
      expect(sets).toBeLessThanOrEqual(17);
    }
  });

  it('every slot of every plan points at a defined line', () => {
    for (const p of Object.values(PLANS)) {
      for (const t of [...Object.values(p.days), ...Object.values(p.tests)]) {
        for (const s of t!.slots) if (typeof s.line === 'string') expect(LINES[s.line]).toBeDefined();
      }
    }
    expect(Object.keys(TEST_DAYS)).toEqual(['testPush', 'testBalance', 'testPlanche']);
  });
});

describe('player steps', () => {
  const w = weekOne();

  it('per-leg holds: left and right with a short switch, starting leg alternates', () => {
    const steps = buildSteps(w[5]!.prescription);
    const oneLeg = steps.filter((s) => s.kind === 'hold' && s.line === 'plancheOneLeg');
    expect(oneLeg).toHaveLength(12);
    expect(oneLeg.slice(0, 4).map((s) => (s.kind === 'hold' ? s.sideLabel : ''))).toEqual(['LEFT LEG', 'RIGHT LEG', 'RIGHT LEG', 'LEFT LEG']);
    const i = steps.findIndex((s) => s.kind === 'hold' && s.line === 'plancheOneLeg');
    expect(steps[i + 1]).toMatchObject({ kind: 'rest', seconds: SWITCH_REST, reason: 'switch' });
    expect(steps[i + 3]).toMatchObject({ kind: 'rest', seconds: 120, reason: 'set' });
  });

  it('one arm + 3 fingers: left and right arm per set; the calibration question comes after the last hold', () => {
    const steps = buildSteps(w[3]!.prescription);
    const finger = steps.filter((s) => s.kind === 'hold' && s.line === 'oahsFinger');
    expect(finger).toHaveLength(12);
    expect(finger.slice(0, 2).map((s) => (s.kind === 'hold' ? s.sideLabel : ''))).toEqual(['LEFT ARM', 'RIGHT ARM']);
    expect(finger.map((s) => s.kind === 'hold' && s.askEffort)).toEqual([...Array(11).fill(false), true]);
  });

  it('max weight shifts: 3 rounds, left then right, a 30 s switch between arms', () => {
    const steps = buildSteps(w[3]!.prescription);
    const i = steps.findIndex((s) => s.kind === 'maxHold' && s.line === 'oahsShift');
    const shift = steps.filter((s) => s.kind === 'maxHold' && s.line === 'oahsShift');
    expect(shift.map((s) => (s.kind === 'maxHold' ? `${s.set}${s.side}` : ''))).toEqual(['0L', '0R', '1L', '1R', '2L', '2R']);
    expect(steps[i + 1]).toMatchObject({ kind: 'rest', seconds: ARM_SWITCH_REST, reason: 'switch' });
    expect(steps[i + 3]).toMatchObject({ kind: 'rest', seconds: 120, reason: 'set' });
  });

  it('one-arm tries alternate arms and ask whether the hold lasted', () => {
    const tries = buildSteps(w[3]!.prescription).find((s) => s.kind === 'attempts');
    expect(tries).toMatchObject({ count: 12, alternate: true, question: 'Held 2 s?', restBetween: 75 });
  });

  it('starts with the warm-up, rests preview the next step, effort only on the last set', () => {
    const steps = buildSteps(w[1]!.prescription);
    expect(steps[0]).toMatchObject({ kind: 'warmup', items: WARMUP });
    const rest = steps.find((s) => s.kind === 'rest')!;
    expect(rest.kind === 'rest' && rest.next).toContain('Freestanding handstand');
    const archer = steps.filter((s) => s.kind === 'reps' && s.line === 'archer');
    expect(archer.map((s) => s.kind === 'reps' && s.askEffort)).toEqual([false, false, false, true]);
  });

  it('abs days start with the abs warm-up; wipers and twists are per side', () => {
    const steps = buildSteps(w[2]!.prescription);
    expect(steps[0]).toMatchObject({ kind: 'warmup', items: ABS_WARMUP });
    expect(steps.find((s) => s.kind === 'reps' && s.line === 'russianTwist')).toMatchObject({ perSide: true });
    expect(buildSteps(w[4]!.prescription).find((s) => s.kind === 'reps' && s.line === 'windshieldWiper')).toMatchObject({ perSide: true });
  });

  it('estimated lengths: balance the longest (twice), strength ~70, planche ~60, abs ~30 min', () => {
    const m = (d: number) => w[d]!.estimatedMinutes;
    expect(m(3)).toBeGreaterThan(m(1));
    expect(m(3)).toBeGreaterThan(m(5));
    expect(m(1)).toBeGreaterThan(62);
    expect(m(1)).toBeLessThan(78);
    expect(m(5)).toBeGreaterThan(52);
    expect(m(5)).toBeLessThan(68);
    expect(Math.abs(m(7) - m(3))).toBeLessThanOrEqual(3);
    for (const d of [2, 4, 6]) {
      expect(m(d)).toBeGreaterThan(22);
      expect(m(d)).toBeLessThan(40);
    }
  });
});
