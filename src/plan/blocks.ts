// PLAN_SPEC §3. Three 8-week blocks: 7 loading weeks, then 1 deload and test week.

export const WEEKS_PER_BLOCK = 8;
export const BLOCK_COUNT = 3;
export const CYCLE_WEEKS = WEEKS_PER_BLOCK * BLOCK_COUNT;
export const DAYS_PER_WEEK = 7;

export const BLOCKS = [
  { block: 1, name: 'Base', focus: 'Volume at moderate intensity', changes: 'Double progression everywhere, one-leg planche, bodyweight dips' },
  { block: 2, name: 'Intensity', focus: 'Heavier and denser', changes: 'Total-reps method for HSPU, half-straddle planche, weighted dips' },
  { block: 3, name: 'Peak', focus: 'Quality and top sets', changes: 'Higher HSPU totals, top sets, longer holds' },
] as const;

export const blockOf = (week: number) => Math.ceil(week / WEEKS_PER_BLOCK);
export const blockWeekOf = (week: number) => ((week - 1) % WEEKS_PER_BLOCK) + 1;
export const isTestWeek = (week: number) => week % WEEKS_PER_BLOCK === 0;

export const OFF_DAYS = [3, 7];
/** Abs-focused days: no push work, so the push days around them recover [P02]. */
export const ABS_DAYS = [2, 5];

export type WeekKind = 'loading' | 'deloadTest' | 'insertedDeload';
export type DayKind = 'training' | 'off' | 'deload' | 'testPush' | 'testPlanche';

/**
 * Day mapping inside each kind of week (PLAN_SPEC §8). Abs days run as normal in every week,
 * like abs always did in deload weeks [P07].
 */
export function dayKindFor(weekKind: WeekKind, day: number): DayKind {
  if (OFF_DAYS.includes(day)) return 'off';
  if (weekKind === 'loading' || ABS_DAYS.includes(day)) return 'training';
  if (weekKind === 'insertedDeload') return 'deload';
  if (day === 4) return 'testPush';
  if (day === 6) return 'testPlanche';
  return 'deload';
}
