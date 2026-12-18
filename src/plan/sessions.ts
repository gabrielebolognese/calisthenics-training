// The current plan (plan 5, since 2026-12-18): one-arm handstand and planche focused [Q01–Q15] [K01–K03].
// No abs and no Push strength: Push planche and Push balance alternate on Days 1, 3, 5, 7 and the old
// abs days (2, 4, 6) are rest days. No bar, home only [Q15]. Hand training runs every day on top,
// outside the week (engine/hands.ts) [H02]. Plans 3 and 4 are frozen in sessionsV3.ts and sessionsV4.ts.
// PLAN_SPEC §0. Rest in seconds.
import type { DayKind, WeekKind } from './blocks';
import { plancheSwitched as switched, TEST_REST, type DayTemplate, type PlanDef, type Slot, type TestDay, type TestDayKind } from './slots';

export { LEVEL_LABEL, type DayLevel, type DayTemplate, type Facts, type Slot, type SlotCtx } from './slots';

/** Push planche, on Days 1 and 5: full planche fresh, the ladder down, presses, leans [Q06]. */
const PLANCHE: Slot[] = [
  { line: 'plancheFull', rest: 180, planche: true },
  { line: 'plancheAdvTuck', rest: 120, planche: true, when: (c) => !switched(c) },
  { line: 'plancheHalfStraddle', rest: 120, planche: true, when: switched },
  { line: 'plancheBandStraddle', rest: 120, planche: true, when: (c) => switched(c) && c.settings.bands },
  // One-leg holds lead to the switch [D27]; after it, half-straddle and the band take their place.
  { line: 'plancheOneLeg', rest: 120, planche: true, when: (c) => !switched(c) },
  { line: 'tuckPlanchePushup', rest: 120, rir: '1–2' },
  { line: 'pseudoPlanche', rest: 90, rir: '2' },
  { line: 'plancheLean', rest: 90, planche: true },
];

/** Push balance, on Days 3 and 7 [Q04] [H01]. */
const BALANCE: Slot[] = [
  { line: 'oahsSwing', rest: 90 },
  { line: 'oahsTries', rest: 75, restAfter: 120 },
  { line: 'oahsFinger', rest: 120 },
  { line: 'oahsShift', rest: 120, maxAttempt: true },
  { line: 'handstandMax', rest: 180, maxAttempt: true, askEndedBy: true },
  { line: 'handstandLong', rest: 120 },
];

const planche = (day: number): DayTemplate => ({
  day,
  name: 'Push planche',
  short: 'Planche',
  focus: 'holds and presses',
  level: 'hard',
  minutes: '~60 min',
  slots: PLANCHE,
});

const rest = (day: number): DayTemplate => ({ day, name: 'Rest', short: 'Rest', focus: 'rest', level: 'rest', minutes: '0 min', slots: [] });

export const DAYS: Record<number, DayTemplate> = {
  1: planche(1),
  2: rest(2),
  3: { day: 3, name: 'Push balance', short: 'Balance', focus: 'one-arm handstand', level: 'skill', minutes: '~75 min', slots: BALANCE },
  4: rest(4),
  5: planche(5),
  6: rest(6),
  // Chest-to-wall holds stay on Day 7: they follow a handstand max that ended at the shoulders [D31].
  7: {
    day: 7,
    name: 'Push balance',
    short: 'Balance',
    focus: 'one-arm handstand',
    level: 'skill',
    minutes: '~75 min',
    slots: [...BALANCE, { line: 'chestToWall', rest: 90, when: (c) => c.facts.chestToWall }],
  },
};

/** No strength test any more: it tested Push strength's lines [K02]. Balance and planche as before. */
export const TEST_DAYS: Partial<Record<TestDayKind, TestDay>> = {
  testBalance: {
    name: 'Test day: balance',
    slots: [
      { line: 'testOahsL', rest: 90 },
      { line: 'testOahsR', rest: 90, restAfter: 120 },
      { line: 'handstandPractice', rest: 90, keepInDeload: true },
    ],
  },
  testPlanche: {
    name: 'Test day: planche',
    slots: [
      { line: 'testPlancheFull', rest: TEST_REST },
      { line: 'testPlancheHalfStraddle', rest: TEST_REST, when: switched },
      { line: 'testPlancheOneLegL', rest: TEST_REST },
      { line: 'testPlancheOneLegR', rest: TEST_REST },
      { line: 'testPlancheAdvTuck', rest: TEST_REST },
    ],
  },
};

/** The old abs days are rest days [K01]. */
export const REST_DAYS = [2, 4, 6];

/**
 * Rest days stay rest in every week. Weeks 8, 16, 24: Day 3 tests balance and Day 5 tests planche
 * (both after a rest day, as before); Days 1 and 7 deload. An inserted deload week deloads all four [K02].
 */
function dayKindFor(weekKind: WeekKind, day: number): DayKind {
  if (REST_DAYS.includes(day)) return 'off';
  if (weekKind === 'loading') return 'training';
  if (weekKind === 'insertedDeload') return 'deload';
  if (day === 3) return 'testBalance';
  if (day === 5) return 'testPlanche';
  return 'deload';
}

export const PLAN_V5: PlanDef = { version: 5, days: DAYS, tests: TEST_DAYS, dayKindFor, rirOverrides: {} };
