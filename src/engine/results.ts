// Test points and maxes for Progress, GTG and the next-cycle baselines.
// Plan v1 lines (pull and flag tests) have no goal any more and are skipped [P10].
import { RESULT_GOALS } from '../plan/tests';
import type { AnyLineId, GoalId } from '../plan/types';
import type { LocalDate } from './dates';
import type { Baselines, LineResult, SessionLog, Side, TimelineDay } from './types';

export interface TestPoint {
  goal: GoalId;
  value: number;
  side?: Side;
  level?: string;
  date: LocalDate;
  weekSeq: number;
  cycle: number;
  week: number;
  source: 'week0' | 'test' | 'training';
}

function valueOf(r: LineResult): number | null {
  if (r.status === 'skipped') return null;
  if (r.attempts) return r.attempts.some(Boolean) ? 1 : 0;
  const clean = r.sets.filter((s) => s.clean);
  if (!clean.length) return r.sets.length ? 0 : null;
  if (clean.some((s) => s.seconds !== undefined)) return Math.max(...clean.map((s) => s.seconds ?? 0));
  return clean.reduce((sum, s) => sum + (s.reps ?? 0), 0);
}

export function week0Points(b: Baselines): TestPoint[] {
  const at = { date: b.startDate, weekSeq: 0, cycle: 1, week: 0, source: 'week0' as const };
  return [
    { goal: 'hspu', value: b.hspu, ...at },
    { goal: 'pushup90', value: b.pushup90, ...at },
    { goal: 'archer', value: b.archer, ...at },
    { goal: 'handstand', value: b.handstand, ...at },
  ];
}

export function extractTests(done: TimelineDay[], b: Baselines): TestPoint[] {
  const points = week0Points(b);
  for (const d of done) {
    if (!d.session) continue;
    for (const r of d.session.lines) {
      const map = RESULT_GOALS[r.line];
      if (!map) continue;
      const value = valueOf(r);
      if (value === null) continue;
      points.push({
        goal: map.goal,
        value,
        side: map.side,
        level: map.level,
        date: d.date!,
        weekSeq: d.weekSeq,
        cycle: d.pos.cycle,
        week: d.pos.week,
        source: map.source,
      });
    }
  }
  return points;
}

const BEST_LINES: Partial<Record<GoalId, AnyLineId[]>> = {
  hspu: ['hspuB1', 'hspuB2', 'hspuB3', 'testHspu'],
  pushup90: ['pushup90', 'test90'],
  archer: ['archer', 'testArcherL', 'testArcherR'],
  handstand: ['handstandMax', 'testHandstand'],
  oahs: ['testOahsL', 'testOahsR'],
};

/** Best clean set or hold in training and tests [D58]. */
export function bestTraining(goal: GoalId, sessions: SessionLog[]): number | null {
  const lines = BEST_LINES[goal];
  if (!lines) return null;
  let best: number | null = null;
  for (const s of sessions) {
    for (const r of s.lines) {
      if (!lines.includes(r.line)) continue;
      for (const set of r.sets) {
        const v = set.seconds ?? set.reps;
        if (set.clean && v !== undefined && (best === null || v > best)) best = v;
      }
    }
  }
  return best;
}

/** Latest test (or week 0) value per goal. For archer and the one-arm handstand, the lower side of the latest test. */
export function latestTest(points: TestPoint[], goal: GoalId): number {
  const tests = points.filter((p) => p.goal === goal && p.source !== 'training');
  if (!tests.length) return 0;
  const last = tests[tests.length - 1]!;
  const same = tests.filter((p) => p.weekSeq === last.weekSeq);
  return goal === 'archer' || goal === 'oahs' ? Math.min(...same.map((p) => p.value)) : last.value;
}
