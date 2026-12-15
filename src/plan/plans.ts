// Plan versions [Q12]. A logged session keeps the plan it was done under, so changing the week
// never rewrites history: old sessions replay through their own days, and their lines keep
// progressing where they continue.
import type { LocalDate } from '../engine/dates';
import type { DayKind, WeekKind } from './blocks';
import { PLAN_V4 } from './sessions';
import { PLAN_V2 } from './sessionsV2';
import { PLAN_V3 } from './sessionsV3';
import type { DayTemplate, PlanDef, PlanVersion } from './slots';

export type { PlanVersion } from './slots';

export const CURRENT_PLAN: PlanVersion = 4;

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

export const PLANS: Record<PlanVersion, PlanDef> = { 2: PLAN_V2, 3: PLAN_V3, 4: PLAN_V4 };

/** Sessions store their plan since 2026-12-05 (3, then 4); older ones (push-only plan, plan v1) have no field. */
export const planOf = (s: { plan?: number }): PlanVersion => (s.plan === undefined || s.plan < 3 ? 2 : s.plan >= 4 ? 4 : 3);

/**
 * A done day that looks different from today's week (shown as "Old plan"). Plans 3 and 4 share
 * Days 1 to 6; only Day 7 changed [H01].
 */
export const isOldDay = (plan: PlanVersion, day: number): boolean => plan !== CURRENT_PLAN && !(plan === 3 && day !== 7);

export const planDay = (plan: PlanVersion, day: number): DayTemplate => PLANS[plan].days[day]!;

export const dayKindFor = (plan: PlanVersion, weekKind: WeekKind, day: number): DayKind => PLANS[plan].dayKindFor(weekKind, day);
