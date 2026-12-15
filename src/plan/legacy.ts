// Plan v1 lines that are gone since the push-only plan (2026-11-24) [P10]. Old sessions keep them:
// Logs and Statistics read names and units from here; the engine ignores them.
import { EXERCISES } from './exercises';
import type { AnyLineId, ExerciseId, LegacyLineId, LineId } from './types';

export interface LegacyLine {
  exercise: ExerciseId;
  name?: string;
  perSide?: boolean;
}

export const LEGACY_LINES: Record<LegacyLineId, LegacyLine> = {
  ntMu: { exercise: 'ntMu' },
  highPull: { exercise: 'highPull' },
  weightedMu: { exercise: 'weightedMu' },
  flCluster: { exercise: 'flCluster' },
  flRaise: { exercise: 'flRaise' },
  weightedPullup: { exercise: 'weightedPullup' },
  flag: { exercise: 'flag' },
  flagBalance2: { exercise: 'flag', name: 'Human flag, other side' },
  muEmom: { exercise: 'muscleUp' },
  muTotal30: { exercise: 'muscleUp' },
  muTotal40: { exercise: 'muscleUp' },
  flDuration: { exercise: 'flOneLeg', name: 'One-leg or straddle front lever' },
  tuckRow: { exercise: 'tuckFlRow' },
  pullup: { exercise: 'pullup' },
  flagStraddle: { exercise: 'flagStraddle' },
  flagBalance5: { exercise: 'flagStraddle', name: 'Straddle flag, other side' },
  flagNegative: { exercise: 'flagNegative' },
  flagStraightBar: { exercise: 'flagStraightBar' },
  declineCrunch: { exercise: 'declineCrunch' },
  abWheel: { exercise: 'abWheel' },
  weightedCrunch: { exercise: 'weightedCrunch' },
  testFrontLever: { exercise: 'flCluster', name: 'Front lever max hold' },
  testMuscleUp: { exercise: 'muscleUp', name: 'Muscle-up AMRAP' },
  testFlag: { exercise: 'flag', name: 'Human flag max' },
  testFlagOther: { exercise: 'flag', name: 'Human flag max, other side' },
  testNtMu: { exercise: 'ntMu', name: 'No-transition muscle-up attempts' },
};

export const isLegacyLine = (id: AnyLineId): id is LegacyLineId => id in LEGACY_LINES;
export const isCurrentLine = (id: AnyLineId): id is LineId => !isLegacyLine(id);

export const legacyName = (id: LegacyLineId) => LEGACY_LINES[id].name ?? EXERCISES[LEGACY_LINES[id].exercise].name;

/** Plan v1 day names, for sessions logged before the change. */
const V1_DAYS: Record<number, string> = {
  1: 'Push A (intensity)',
  2: 'Pull A (intensity)',
  4: 'Push B (volume)',
  5: 'Pull B (volume)',
  6: 'Skill (short)',
};

/** Title of a plan v1 session, from its cycle day key ("c1-w3-d2"), when it holds plan v1 lines. */
export function legacyTitle(key: string, lines: { line: AnyLineId }[]): string | null {
  if (!lines.some((l) => isLegacyLine(l.line))) return null;
  const day = Number(/-d(\d)$/.exec(key)?.[1]);
  if (lines.some((l) => l.line === 'testFrontLever' || l.line === 'testMuscleUp')) return 'Test day: pull';
  if (lines.some((l) => l.line === 'testFlag')) return 'Test day: flag and planche';
  return V1_DAYS[day] ?? 'Session (old plan)';
}

/** The base exercise of each current line, for labels where no prescription is at hand. */
const LINE_EXERCISE: Record<LineId, ExerciseId> = {
  handstand: 'handstand',
  plancheOneLeg: 'plancheOneLeg',
  plancheAdvTuck: 'plancheAdvTuck',
  plancheHalfStraddle: 'plancheHalfStraddle',
  plancheBandStraddle: 'plancheBandStraddle',
  pushup90: 'pushup90',
  archer: 'archerHspu',
  archerAssisted: 'archerHspu',
  pseudoPlanche: 'pseudoPlanchePushup',
  handstandMax: 'handstand',
  plancheLean: 'plancheLean',
  hspuB1: 'hspu',
  hspuB2: 'hspu',
  hspuB3: 'hspu',
  hold90: 'hold90',
  negative90: 'negative90',
  dips: 'dips',
  handstandPractice: 'handstandPractice',
  practiceShort: 'handstandPractice',
  chestToWall: 'chestToWall',
  plancheLight: 'plancheLight',
  hspuEasy: 'hspu',
  lSit: 'lSit',
  dragonFlag: 'dragonFlag',
  weightedSitup: 'weightedSitup',
  legRaise: 'legRaise',
  windshieldWiper: 'windshieldWiper',
  russianTwist: 'russianTwist',
  weightedVup: 'weightedVup',
  hollowHold: 'hollowHold',
  oahsSwing: 'oahsSwing',
  oahsTries: 'oahs',
  oahsFinger: 'oahsFinger',
  oahsShift: 'oahsShift',
  handstandLong: 'handstand',
  plancheFull: 'plancheFull',
  tuckPlanchePushup: 'tuckPlanchePushup',
  dipsEasy: 'dips',
  pushupEasy: 'pushup',
  testHandstand: 'handstand',
  test90: 'pushup90',
  testArcherL: 'archerHspu',
  testArcherR: 'archerHspu',
  testHspu: 'hspu',
  testOahsL: 'oahs',
  testOahsR: 'oahs',
  testPlancheFull: 'plancheFull',
  testPlancheHalfStraddle: 'plancheHalfStraddle',
  testPlancheOneLegL: 'plancheOneLeg',
  testPlancheOneLegR: 'plancheOneLeg',
  testPlancheAdvTuck: 'plancheAdvTuck',
  knucklePushup: 'knucklePushup',
  fingerPushup: 'fingerPushup',
};

/** A readable name for any stored line, current or plan v1. */
export const lineLabel = (id: AnyLineId): string => (isLegacyLine(id) ? legacyName(id) : EXERCISES[LINE_EXERCISE[id]].name);
