// The push-only plan's week (2026-11-24 to 2026-12-04) [P01–P12]. Frozen: sessions logged before
// 2026-12-05 (plan v1 ones too) replay through these days, so their lines keep the numbers they
// were given and keep feeding progression [Q12]. Do not edit; change sessions.ts instead.
import type { DayKind, WeekKind } from './blocks';
import { hspuForBlock, plancheSwitched as switched, TEST_REST, type DayTemplate, type PlanDef, type Slot, type TestDay, type TestDayKind } from './slots';
import type { LineId } from './types';

const abs = (line: LineId, rest = 60, rir = '0–1'): Slot => ({ line, rest, rir, keepInDeload: true });
const DRAGON = abs('dragonFlag', 90, '1');

const DAYS: Record<number, DayTemplate> = {
  1: {
    day: 1,
    name: 'Push A',
    focus: 'intensity',
    level: 'hard',
    minutes: '~65 min',
    slots: [
      { line: 'handstand', rest: 90, sets: 4 },
      { line: 'plancheOneLeg', rest: 120, planche: true },
      { line: 'plancheAdvTuck', rest: 120, planche: true, when: (c) => !switched(c) },
      { line: 'plancheHalfStraddle', rest: 120, planche: true, when: switched },
      { line: 'plancheBandStraddle', rest: 120, planche: true, when: (c) => switched(c) && c.settings.bands },
      { line: 'pushup90', rest: 0, restAfter: 120 },
      { line: 'archer', rest: 180, rir: '1–3' },
      { line: 'archerAssisted', rest: 180, when: (c) => c.settings.archerAssistedSet },
      { line: 'pseudoPlanche', rest: 90, rir: '2' },
    ],
  },
  2: { day: 2, name: 'Abs A', focus: 'loaded first', level: 'abs', minutes: '~25 min', slots: [DRAGON, abs('weightedSitup'), abs('legRaise'), abs('windshieldWiper')] },
  3: { day: 3, name: 'Off or tricking',
    short: 'Off', focus: 'rest', level: 'rest', minutes: '0 to 5 min', slots: [] },
  4: {
    day: 4,
    name: 'Push B',
    focus: 'volume',
    level: 'hard',
    minutes: '~60 min',
    slots: [
      { line: 'handstandMax', rest: 120, maxAttempt: true, askEndedBy: true },
      { line: 'handstand', rest: 90, sets: 3 },
      { line: 'plancheLean', rest: 90, planche: true },
      { line: hspuForBlock, rest: 120, rir: '2' },
      { line: 'hold90', rest: 120 },
      { line: 'negative90', rest: 120 },
      { line: 'dips', rest: 90, rir: '2' },
    ],
  },
  5: { day: 5, name: 'Abs B', focus: 'reps first', level: 'abs', minutes: '~25 min', slots: [abs('legRaise'), abs('windshieldWiper'), abs('weightedSitup'), DRAGON] },
  6: {
    day: 6,
    name: 'Push C',
    focus: 'skill',
    level: 'easy',
    minutes: '~45 min',
    slots: [
      { line: 'handstandPractice', rest: 90, keepInDeload: true },
      { line: 'chestToWall', rest: 90, when: (c) => c.facts.chestToWall },
      { line: 'plancheLight', rest: 120, planche: true },
      { line: 'hspuEasy', rest: 90, rir: '4+' },
      { line: 'lSit', rest: 60, keepInDeload: true },
    ],
  },
  7: { day: 7, name: 'Off', focus: 'full rest', level: 'rest', minutes: '0', slots: [] },
};

const TESTS: Partial<Record<TestDayKind, TestDay>> = {
  testPush: {
    name: 'Test day: push',
    slots: [
      { line: 'testHandstand', rest: TEST_REST, askEndedBy: true },
      { line: 'test90', rest: TEST_REST },
      { line: 'testArcherL', rest: TEST_REST },
      { line: 'testArcherR', rest: TEST_REST },
      { line: 'testHspu', rest: TEST_REST },
    ],
  },
  testPlanche: {
    name: 'Test day: planche',
    slots: [
      { line: 'testPlancheHalfStraddle', rest: TEST_REST, when: switched },
      { line: 'testPlancheOneLegL', rest: TEST_REST },
      { line: 'testPlancheOneLegR', rest: TEST_REST },
      { line: 'testPlancheAdvTuck', rest: TEST_REST },
      { line: 'handstandPractice', rest: 90, keepInDeload: true },
      { line: 'lSit', rest: 60, keepInDeload: true },
    ],
  },
};

const OFF_DAYS = [3, 7];
const ABS_DAYS = [2, 5];

function dayKindFor(weekKind: WeekKind, day: number): DayKind {
  if (OFF_DAYS.includes(day)) return 'off';
  if (weekKind === 'loading' || ABS_DAYS.includes(day)) return 'training';
  if (weekKind === 'insertedDeload') return 'deload';
  if (day === 4) return 'testPush';
  if (day === 6) return 'testPlanche';
  return 'deload';
}

export const PLAN_V2: PlanDef = { version: 2, days: DAYS, tests: TESTS, dayKindFor, rirOverrides: { hspuB1: '2–3' } };
