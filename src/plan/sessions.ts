// The current plan (plan 4, since 2026-12-15): one-arm handstand and planche focused [Q01–Q15].
// Four push days (strength, balance, planche, balance again) alternate with three abs days [H01].
// No bar, home only [Q15]. Hand training runs every day on top, outside the week (engine/hands.ts) [H02].
// Plan 3 (Day 7 = Push conditioning) is frozen in sessionsV3.ts. PLAN_SPEC §0. Rest in seconds.
import { ABS_RIR } from './abs';
import type { DayKind, WeekKind } from './blocks';
import { hspuForBlock, plancheSwitched as switched, TEST_REST, type DayTemplate, type PlanDef, type Slot, type TestDay, type TestDayKind } from './slots';
import type { LineId } from './types';

export { LEVEL_LABEL, type DayLevel, type DayTemplate, type Facts, type Slot, type SlotCtx } from './slots';

const abs = (line: LineId, rest = 60, rir = ABS_RIR): Slot => ({ line, rest, rir, keepInDeload: true });
// Dragon flags stop one rep short: a failed rep there loads the lower back [P04].
const dragon = abs('dragonFlag', 90, '1');
// Every abs day ends with a hollow hold, so the last thing is a burn [Q09].
const FINISHER: Slot = { line: 'hollowHold', rest: 45, keepInDeload: true };

/** Push balance, on Day 3 and again on Day 7 [Q04] [H01]. */
const BALANCE: Slot[] = [
  { line: 'oahsSwing', rest: 90 },
  { line: 'oahsTries', rest: 75, restAfter: 120 },
  { line: 'oahsFinger', rest: 120 },
  { line: 'oahsShift', rest: 120, maxAttempt: true },
  { line: 'handstandMax', rest: 180, maxAttempt: true, askEndedBy: true },
  { line: 'handstandLong', rest: 120 },
];

export const DAYS: Record<number, DayTemplate> = {
  1: {
    day: 1,
    name: 'Push strength',
    short: 'Strength',
    focus: 'dynamic',
    level: 'hard',
    minutes: '~70 min',
    slots: [
      { line: 'handstand', rest: 90, sets: 3 },
      { line: 'pushup90', rest: 0, restAfter: 120 },
      { line: hspuForBlock, rest: 120, rir: '2' },
      { line: 'archer', rest: 180, rir: '1–3' },
      { line: 'archerAssisted', rest: 180, when: (c) => c.settings.archerAssistedSet },
      { line: 'hold90', rest: 120 },
      { line: 'negative90', rest: 120 },
      { line: 'dips', rest: 90, rir: '2' },
    ],
  },
  2: {
    day: 2,
    name: 'Abs A',
    focus: 'heavy',
    level: 'abs',
    minutes: '~35 min',
    slots: [dragon, abs('weightedSitup', 75), abs('russianTwist'), abs('legRaise'), FINISHER],
  },
  3: {
    day: 3,
    name: 'Push balance',
    short: 'Balance',
    focus: 'one-arm handstand',
    level: 'skill',
    minutes: '~75 min',
    slots: BALANCE,
  },
  4: {
    day: 4,
    name: 'Abs B',
    focus: 'lower abs',
    level: 'abs',
    minutes: '~30 min',
    slots: [abs('legRaise'), abs('windshieldWiper'), abs('weightedVup'), abs('weightedSitup', 75), FINISHER],
  },
  5: {
    day: 5,
    name: 'Push planche',
    short: 'Planche',
    focus: 'holds and presses',
    level: 'hard',
    minutes: '~60 min',
    slots: [
      { line: 'plancheFull', rest: 180, planche: true },
      { line: 'plancheAdvTuck', rest: 120, planche: true, when: (c) => !switched(c) },
      { line: 'plancheHalfStraddle', rest: 120, planche: true, when: switched },
      { line: 'plancheBandStraddle', rest: 120, planche: true, when: (c) => switched(c) && c.settings.bands },
      // One-leg holds lead to the switch [D27]; after it, half-straddle and the band take their place.
      { line: 'plancheOneLeg', rest: 120, planche: true, when: (c) => !switched(c) },
      { line: 'tuckPlanchePushup', rest: 120, rir: '1–2' },
      { line: 'pseudoPlanche', rest: 90, rir: '2' },
      { line: 'plancheLean', rest: 90, planche: true },
    ],
  },
  6: {
    day: 6,
    name: 'Abs C',
    focus: 'burnout',
    level: 'abs',
    minutes: '~30 min',
    slots: [dragon, abs('weightedVup', 45), abs('windshieldWiper', 45), abs('russianTwist', 45), FINISHER],
  },
  // Push balance again in place of Push conditioning [H01]. Chest-to-wall holds moved here with it:
  // they still follow a handstand max that ended at the shoulders [D31].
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

export const TEST_DAYS: Record<TestDayKind, TestDay> = {
  testPush: {
    name: 'Test day: strength',
    slots: [
      { line: 'testHandstand', rest: TEST_REST, askEndedBy: true },
      { line: 'test90', rest: TEST_REST },
      { line: 'testArcherL', rest: TEST_REST },
      { line: 'testArcherR', rest: TEST_REST },
      { line: 'testHspu', rest: TEST_REST },
    ],
  },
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

/** Abs days: no push work, so the push days around them recover [Q02]. */
export const ABS_DAYS = [2, 4, 6];

/** Abs days run as normal in every week [P07]; the push days deload or test in week 8, 16 and 24 [Q11]. */
function dayKindFor(weekKind: WeekKind, day: number): DayKind {
  if (weekKind === 'loading' || ABS_DAYS.includes(day)) return 'training';
  if (weekKind === 'insertedDeload') return 'deload';
  if (day === 1) return 'testPush';
  if (day === 3) return 'testBalance';
  if (day === 5) return 'testPlanche';
  return 'deload';
}

export const PLAN_V4: PlanDef = { version: 4, days: DAYS, tests: TEST_DAYS, dayKindFor, rirOverrides: { hspuB1: '2–3' } };
