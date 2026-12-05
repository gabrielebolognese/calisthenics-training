// Plan versions [Q12]. A logged session keeps the plan it was done under, so changing the week
// never rewrites history: old sessions replay through their own days, and their lines keep
// progressing where they continue.
import type { LocalDate } from '../engine/dates';
import type { DayKind, WeekKind } from './blocks';
import { PLAN_V3 } from './sessions';
import { PLAN_V2 } from './sessionsV2';
import type { DayTemplate, PlanDef, PlanVersion } from './slots';

export type { PlanVersion } from './slots';

export const CURRENT_PLAN: PlanVersion = 3;

/**
 * The first day of plan 3. A day that came due before it, had no session and was an off day
 * under the push-only plan (Days 3 and 7) stays done as that rest day [Q12].
 */
export const PLAN3_FROM: LocalDate = '2026-12-05';

export const PLANS: Record<PlanVersion, PlanDef> = { 2: PLAN_V2, 3: PLAN_V3 };

/** Sessions store plan 3 from 2026-12-05; older ones (push-only plan, plan v1) have no field. */
export const planOf = (s: { plan?: number }): PlanVersion => (s.plan !== undefined && s.plan >= 3 ? 3 : 2);

export const planDay = (plan: PlanVersion, day: number): DayTemplate => PLANS[plan].days[day]!;

export const dayKindFor = (plan: PlanVersion, weekKind: WeekKind, day: number): DayKind => PLANS[plan].dayKindFor(weekKind, day);
