// Week 1 of the push-only plan (PLAN_SPEC §6, DECISIONS P01–P05).
import { describe, expect, it } from 'vitest';
import { LINES } from '../../plan/progression';
import { DAYS, TEST_DAYS } from '../../plan/sessions';
import { ABS_WARMUP, WARMUP } from '../../plan/warmup';
import { addDays } from '../dates';
import { describeTarget } from '../describe';
import { buildSteps, SWITCH_REST } from '../steps';
import type { Today } from '../index';
import { makeInput, START, todayAt, trainOn } from './helpers';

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

describe('week 1 numbers', () => {
  const w = weekOne();

  it('Day 1: Push A, hard (intensity), no abs any more', () => {
    expect(w[1]!.prescription.title).toBe('Push A (intensity)');
    expect(summary(w[1]!)).toEqual([
      ['handstand', '4 x 35 s', 90],
      ['plancheOneLeg', '6 x 3 s per leg', 120],
      ['plancheAdvTuck', '3 x 8 s', 120],
      ['pushup90', 'EMOM 6 x 1', 0],
      ['archer', '4 x 2 per side', 180],
      ['pseudoPlanche', '3 x 8', 90],
    ]);
  });

  it('Day 2: Abs A, loaded lines first', () => {
    expect(w[2]!.prescription.title).toBe('Abs A (loaded first)');
    expect(summary(w[2]!)).toEqual([
      ['dragonFlag', '3 x 5', 90],
      ['weightedSitup', '+5 kg 3 x 8', 60],
      ['legRaise', '3 x 10', 60],
      ['windshieldWiper', '2 x 8 per side', 60],
    ]);
    expect(w[2]!.prescription.lines[0]!.rir).toBe('1');
    expect(w[2]!.prescription.lines[1]!.rir).toBe('0–1');
  });

  it('Day 3 and Day 7 are off', () => {
    expect(w[3]!.walk.current.kind).toBe('off');
    expect(w[3]!.prescription.lines).toEqual([]);
    expect(w[7]!.walk.current.kind).toBe('off');
  });

  it('Day 4: Push B, hard (volume), with planche leans', () => {
    expect(summary(w[4]!)).toEqual([
      ['handstandMax', 'Max hold', 120],
      ['handstand', '3 x 35 s', 90],
      ['plancheLean', '3 x 20 s', 90],
      ['hspuB1', '5 x 6', 120],
      ['hold90', '4 x 5 s', 120],
      ['negative90', '3 x 1', 120],
      ['dips', '3 x 12', 90],
    ]);
    expect(w[4]!.prescription.lines.find((l) => l.line === 'hspuB1')!.rir).toBe('2–3');
  });

  it('Day 5: Abs B, the same lines in reverse emphasis, one session further on', () => {
    expect(w[5]!.prescription.lines.map((l) => l.line)).toEqual(['legRaise', 'windshieldWiper', 'weightedSitup', 'dragonFlag']);
    // Day 2 went clean, so every line already moved one rep.
    expect(summary(w[5]!).map((x) => x[1])).toEqual(['11, 10, 10', '9, 8 per side', '+5 kg 9, 8, 8', '6, 5, 5']);
  });

  it('Day 6: Push C, easy: practice, light planche, easy HSPU at 40% of the max, L-sit', () => {
    expect(summary(w[6]!)).toEqual([
      ['handstandPractice', '10 min', 90],
      ['plancheLight', '5 x 3 s per leg', 120],
      ['hspuEasy', '3 x 4', 90],
      ['lSit', '4 x 10 s', 60],
    ]);
    const easy = w[6]!.prescription.lines.find((l) => l.line === 'hspuEasy')!;
    expect(easy.rir).toBe('4+');
    expect(easy.askEffort).toBe(false);
  });

  it('no pull work and no human flag anywhere in the week', () => {
    const pull = ['highPull', 'weightedMu', 'flCluster', 'flRaise', 'weightedPullup', 'flag', 'muscleUp', 'pullup', 'tuckFlRow'];
    for (const d of [1, 2, 4, 5, 6]) {
      expect(w[d]!.prescription.lines.some((l) => pull.includes(l.exercise) || l.exercise.startsWith('flag'))).toBe(false);
    }
  });

  it('archer assisted set appears when the setting is on', () => {
    const v = weekOne({ archerAssistedSet: true });
    expect(v[1]!.prescription.lines.some((l) => l.line === 'archerAssisted')).toBe(true);
  });

  it('push days warm up 10 min, abs days 5 min', () => {
    expect(w[1]!.prescription.warmup).toBe(WARMUP);
    expect(w[2]!.prescription.warmup).toBe(ABS_WARMUP);
    expect(w[5]!.prescription.warmup).toBe(ABS_WARMUP);
    expect(w[6]!.prescription.warmup).toBe(WARMUP);
  });

  it('the last line has no rest after it', () => {
    for (const d of [1, 2, 4, 5, 6]) expect(w[d]!.prescription.lines.at(-1)!.restAfterSec).toBe(0);
  });

  it('effort is asked only on progressing rep lines', () => {
    const asks = (d: number) => w[d]!.prescription.lines.filter((l) => l.askEffort).map((l) => l.line);
    expect(asks(1)).toEqual(['pushup90', 'archer', 'pseudoPlanche']);
    expect(asks(2)).toEqual(['dragonFlag', 'weightedSitup', 'legRaise', 'windshieldWiper']);
    expect(asks(4)).toEqual(['hspuB1', 'dips']);
    expect(asks(6)).toEqual([]);
  });
});

describe('weekly structure [P02] [P03]', () => {
  const w = weekOne();
  const all = [1, 2, 4, 5, 6].map((d) => w[d]!.prescription.lines.map((l) => l.exercise));
  const daysWith = (pred: (e: string) => boolean) => all.filter((ex) => ex.some(pred)).length;

  it('handstand 3, straight-arm planche 3, HSPU family 3, abs 2 days plus the L-sit', () => {
    expect(daysWith((e) => e.startsWith('handstand'))).toBe(3);
    expect(daysWith((e) => e.startsWith('planche'))).toBe(3);
    expect(daysWith((e) => e === 'hspu' || e === 'archerHspu')).toBe(3);
    const abs = ['dragonFlag', 'weightedSitup', 'legRaise', 'windshieldWiper'];
    expect(daysWith((e) => abs.includes(e))).toBe(2);
    expect(daysWith((e) => e === 'lSit')).toBe(1);
  });

  it('abs days hold only abs work, between the push days', () => {
    const abs = ['dragonFlag', 'weightedSitup', 'legRaise', 'windshieldWiper'];
    for (const d of [2, 5]) {
      expect(DAYS[d]!.level).toBe('abs');
      expect(w[d]!.prescription.lines.every((l) => abs.includes(l.exercise))).toBe(true);
    }
    expect(DAYS[1]!.level).toBe('hard');
    expect(DAYS[4]!.level).toBe('hard');
    expect(DAYS[6]!.level).toBe('easy');
  });

  it('22 hard abs sets per week, each abs line twice', () => {
    const sets = [2, 5].flatMap((d) => w[d]!.prescription.lines.map((l) => l.reps!.length));
    expect(sets.reduce((a, b) => a + b, 0)).toBe(22);
  });

  it('every slot points at a defined line', () => {
    for (const t of [...Object.values(DAYS), ...Object.values(TEST_DAYS)]) {
      for (const s of t.slots) if (typeof s.line === 'string') expect(LINES[s.line]).toBeDefined();
    }
  });
});

describe('player steps', () => {
  const w = weekOne();

  it('per-leg holds: left and right with a short switch, starting leg alternates', () => {
    const steps = buildSteps(w[1]!.prescription);
    const oneLeg = steps.filter((s) => s.kind === 'hold' && s.line === 'plancheOneLeg');
    expect(oneLeg).toHaveLength(12);
    expect(oneLeg.slice(0, 4).map((s) => (s.kind === 'hold' ? s.sideLabel : ''))).toEqual([
      'LEFT LEG',
      'RIGHT LEG',
      'RIGHT LEG',
      'LEFT LEG',
    ]);
    const i = steps.findIndex((s) => s.kind === 'hold' && s.line === 'plancheOneLeg');
    expect(steps[i + 1]).toMatchObject({ kind: 'rest', seconds: SWITCH_REST, reason: 'switch' });
    expect(steps[i + 3]).toMatchObject({ kind: 'rest', seconds: 120, reason: 'set' });
  });

  it('starts with the warm-up, rests preview the next step, effort only on the last set', () => {
    const steps = buildSteps(w[1]!.prescription);
    expect(steps[0]).toMatchObject({ kind: 'warmup', items: WARMUP });
    const rest = steps.find((s) => s.kind === 'rest')!;
    expect(rest.kind === 'rest' && rest.next).toContain('Freestanding handstand');
    const archer = steps.filter((s) => s.kind === 'reps' && s.line === 'archer');
    expect(archer.map((s) => s.kind === 'reps' && s.askEffort)).toEqual([false, false, false, true]);
  });

  it('abs days start with the abs warm-up; wipers are per side', () => {
    const steps = buildSteps(w[2]!.prescription);
    expect(steps[0]).toMatchObject({ kind: 'warmup', items: ABS_WARMUP });
    const wiper = steps.find((s) => s.kind === 'reps' && s.line === 'windshieldWiper');
    expect(wiper).toMatchObject({ perSide: true });
  });

  it('estimated session lengths: hard ~60 to 70, easy ~45, abs ~25 min', () => {
    expect(w[1]!.estimatedMinutes).toBeGreaterThan(55);
    expect(w[1]!.estimatedMinutes).toBeLessThan(75);
    expect(w[4]!.estimatedMinutes).toBeGreaterThan(50);
    expect(w[4]!.estimatedMinutes).toBeLessThan(70);
    expect(w[6]!.estimatedMinutes).toBeLessThan(50);
    expect(w[2]!.estimatedMinutes).toBeGreaterThan(15);
    expect(w[2]!.estimatedMinutes).toBeLessThan(35);
  });
});
