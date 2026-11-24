// Sessions logged under plan v1 (pull days, flag, old abs) after the switch to the push-only plan [P10].
import { describe, expect, it } from 'vitest';
import { legacyTitle, lineLabel } from '../../plan/legacy';
import { addDays } from '../dates';
import { describeTarget } from '../describe';
import { computeStats } from '../stats';
import type { LineResult, SessionLog } from '../types';
import { weekPreview } from '../week';
import { makeInput, noon, perfect, START, todayAt } from './helpers';

function oldWeekOne() {
  const input = makeInput();
  // Plan v1 Day 1: the push lines are the same lines today; the old abs lines are gone.
  const d1 = todayAt(input, START);
  const push: LineResult[] = d1.prescription.lines.map((p) => perfect(p));
  const s1: SessionLog = {
    id: 'v1-d1',
    key: d1.walk.current.key,
    date: START,
    startedAt: noon(START),
    finishedAt: noon(START) + 3_600_000,
    lines: [
      ...push,
      { line: 'declineCrunch', status: 'complete', sets: [{ set: 0, reps: 8, load: 5, clean: true }], effort: 'right' },
    ],
  };
  input.sessions.push(s1);
  // Plan v1 Day 2: Pull A.
  const d2 = addDays(START, 1);
  const s2: SessionLog = {
    id: 'v1-d2',
    key: todayAt(input, d2).walk.current.key,
    date: d2,
    startedAt: noon(d2),
    finishedAt: noon(d2) + 3_600_000,
    lines: [
      { line: 'highPull', status: 'complete', sets: [0, 1, 2, 3, 4].map((i) => ({ set: i, reps: 3, clean: true })), barHeight: 'chest' },
      { line: 'weightedMu', status: 'complete', sets: [0, 1, 2, 3].map((i) => ({ set: i, reps: 2, load: 5, clean: true })), effort: 'right' },
      { line: 'flag', status: 'complete', sets: [{ set: 0, seconds: 2, clean: true }] },
    ],
  };
  input.sessions.push(s2);
  return { input, s1, s2 };
}

describe('old sessions after the switch [P10]', () => {
  it('still complete their cycle days, so the plan carries on where you were', () => {
    const { input } = oldWeekOne();
    const day3 = todayAt(input, addDays(START, 2));
    expect(day3.walk.current.pos.day).toBe(3);
    expect(day3.walk.done.map((d) => d.pos.day)).toEqual([1, 2]);
  });

  it('push lines in old sessions keep progressing; pull and old abs lines are ignored', () => {
    const { input } = oldWeekOne();
    const w2d1 = todayAt(input, addDays(START, 7));
    expect(w2d1.walk.current.pos).toMatchObject({ week: 1, day: 4 });
    // Day 4 is still due (missed days wait), so look at the folded archer state through a fresh Day 1 later.
    const archer = w2d1.states.archer as { reps: number[] };
    expect(archer.reps).toEqual([3, 2, 2, 2]);
    const abs = todayAt(input, addDays(START, 2));
    expect(describeTarget(abs.fold.prescriptions['v1-d2']!.lines.find((l) => l.line === 'weightedSitup')!)).toBe('+5 kg 3 x 8');
  });

  it('keep their old titles and exercise names', () => {
    const { s1, s2 } = oldWeekOne();
    expect(legacyTitle(s2.key, s2.lines)).toBe('Pull A (intensity)');
    expect(legacyTitle(s1.key, s1.lines)).toBe('Push A (intensity)');
    expect(lineLabel('highPull')).toBe('Explosive high pull-ups');
    expect(lineLabel('flagBalance2')).toBe('Human flag, other side');
    expect(lineLabel('hspuEasy')).toBe('HSPU');
  });

  it('still add up in Statistics under their own names', () => {
    const { input } = oldWeekOne();
    const t = todayAt(input, addDays(START, 2));
    const stats = computeStats(input, t);
    const hp = stats.exercises.find((e) => e.exercise === 'highPull')!;
    expect(hp.name).toBe('Explosive high pull-ups');
    expect(hp.total).toBe(15);
    expect(stats.exercises.find((e) => e.exercise === 'weightedMu')!.maxLoad).toBe(5);
  });

  it('show as they were in the week preview', () => {
    const { input } = oldWeekOne();
    const t = todayAt(input, addDays(START, 2));
    const week = weekPreview(t, input);
    expect(week[1]).toMatchObject({ day: 2, state: 'done', title: 'Pull A (intensity)', legacy: true });
    expect(week[1]!.lines.map((l) => l.name)).toEqual(['Explosive high pull-ups', 'Weighted muscle-up', 'Human flag (monkey bars)']);
    expect(week[3]).toMatchObject({ day: 4, title: 'Push B (volume)', level: 'hard' });
    expect(week[4]).toMatchObject({ day: 5, title: 'Abs B (reps first)', level: 'abs' });
  });
});

describe('week preview [P12]', () => {
  it('shows every day of the current week with its numbers', () => {
    const input = makeInput();
    const t = todayAt(input, START);
    const week = weekPreview(t, input);
    expect(week.map((d) => [d.day, d.level, d.state])).toEqual([
      [1, 'hard', 'today'],
      [2, 'abs', 'upcoming'],
      [3, 'rest', 'upcoming'],
      [4, 'hard', 'upcoming'],
      [5, 'abs', 'upcoming'],
      [6, 'easy', 'upcoming'],
      [7, 'rest', 'upcoming'],
    ]);
    expect(week[3]!.lines[2]).toEqual({ name: 'Planche lean', what: '3 x 20 s' });
    expect(week[2]!.lines).toEqual([]);
    expect(week[0]!.minutes).toBe(t.estimatedMinutes);
  });
});
