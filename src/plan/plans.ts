// Plan versions [Q12]. A logged session keeps the plan it was done under, so changing the week
// never rewrites history: old sessions replay through their own days, and their lines keep
// progressing where they continue.
import type { LocalDate } from '../engine/dates';
import type { DayKind, WeekKind } from './blocks';
import { PLAN_V5 } from './sessions';
import { PLAN_V2 } from './sessionsV2';
import { PLAN_V3 } from './sessionsV3';
import { PLAN_V4 } from './sessionsV4';
import type { DayTemplate, PlanDef, PlanVersion } from './slots';

export type { PlanVersion } from './slots';

export const CURRENT_PLAN: PlanVersion = 5;

/**
 * The first day of plan 3. A day that came due before it, had no session and was an off day
 * under the push-only plan (Days 3 and 7) stays done as that rest day [Q12].
 */
export const PLAN3_FROM: LocalDate = '2026-12-05';

/**
 * The first day of plan 4 (Day 7 = Push balance) [H01]. Nothing depends on it in the walk: every day
 * without a session follows the current plan, and every logged one the plan it was done under.
 */
export const PLAN4_FROM: LocalDate = '2026-12-15';

/** The first day of plan 5: no abs, no Push strength, planche and balance alternating [K01]. */
export const PLAN5_FROM: LocalDate = '2026-12-18';

export const PLANS: Record<PlanVersion, PlanDef> = { 2: PLAN_V2, 3: PLAN_V3, 4: PLAN_V4, 5: PLAN_V5 };

/** Sessions store their plan since 2026-12-05 (3, 4, then 5); older ones (push-only plan, plan v1) have no field. */
export const planOf = (s: { plan?: number }): PlanVersion =>
  s.plan === undefined || s.plan < 3 ? 2 : s.plan >= 5 ? 5 : s.plan >= 4 ? 4 : 3;

/** The plan in force on a date, for days passed without a session (a skip) [K03]. */
export const planOn = (date: LocalDate): PlanVersion =>
  date >= PLAN5_FROM ? CURRENT_PLAN : date >= PLAN4_FROM ? 4 : date >= PLAN3_FROM ? 3 : 2;

/** A done day that looks different from today's week (shown as "Old plan"): another session than today's on that day. */
export function isOldDay(plan: PlanVersion, day: number): boolean {
  if (plan === CURRENT_PLAN) return false;
  const a = PLANS[plan].days[day]!;
  const b = PLANS[CURRENT_PLAN].days[day]!;
  return a.name !== b.name || a.focus !== b.focus;
}

export const planDay = (plan: PlanVersion, day: number): DayTemplate => PLANS[plan].days[day]!;

export const dayKindFor = (plan: PlanVersion, weekKind: WeekKind, day: number): DayKind => PLANS[plan].dayKindFor(weekKind, day);
