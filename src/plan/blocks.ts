// PLAN_SPEC §3. Three 8-week blocks: 7 loading weeks, then 1 deload and test week.
// Which day is what (off, abs, test) depends on the plan version: see plans.ts.

export const WEEKS_PER_BLOCK = 8;
export const BLOCK_COUNT = 3;
export const CYCLE_WEEKS = WEEKS_PER_BLOCK * BLOCK_COUNT;
export const DAYS_PER_WEEK = 7;

export const BLOCKS = [
  { block: 1, name: 'Base', focus: 'Volume at moderate intensity', changes: 'Double progression everywhere, HSPU 5 sets, bodyweight dips' },
  { block: 2, name: 'Intensity', focus: 'Heavier and denser', changes: 'Total-reps method for HSPU, weighted dips' },
  { block: 3, name: 'Peak', focus: 'Quality and top sets', changes: 'Higher HSPU totals, top sets, longer holds' },
] as const;

export const blockOf = (week: number) => Math.ceil(week / WEEKS_PER_BLOCK);
export const blockWeekOf = (week: number) => ((week - 1) % WEEKS_PER_BLOCK) + 1;
export const isTestWeek = (week: number) => week % WEEKS_PER_BLOCK === 0;

export type WeekKind = 'loading' | 'deloadTest' | 'insertedDeload';
export type DayKind = 'training' | 'off' | 'deload' | 'testPush' | 'testBalance' | 'testPlanche';

export const isTestKind = (k: DayKind) => k === 'testPush' || k === 'testBalance' || k === 'testPlanche';
