// Types for the plan as data. Every value in src/plan traces back to PLAN_SPEC.md.

export type StandardKey =
  | 'hspu'
  | 'pushup90'
  | 'archer'
  | 'handstand'
  | 'frontLever'
  | 'flag'
  | 'muscleUp'
  | 'planche'
  | 'tempo';

export type ExerciseId =
  | 'handstand'
  | 'handstandPractice'
  | 'chestToWall'
  | 'plancheOneLeg'
  | 'plancheAdvTuck'
  | 'plancheHalfStraddle'
  | 'plancheBandStraddle'
  | 'plancheLight'
  | 'plancheLean'
  | 'pushup90'
  | 'hold90'
  | 'negative90'
  | 'archerHspu'
  | 'hspu'
  | 'pseudoPlanchePushup'
  | 'dips'
  | 'dragonFlag'
  | 'weightedSitup'
  | 'legRaise'
  | 'windshieldWiper'
  | 'lSit'
  // Plan v1 only (pull days, flag, old abs). Kept so old logs still show names and totals.
  | 'highPull'
  | 'weightedMu'
  | 'ntMu'
  | 'flCluster'
  | 'flRaise'
  | 'weightedPullup'
  | 'flag'
  | 'muscleUp'
  | 'flOneLeg'
  | 'flStraddle'
  | 'tuckFlRow'
  | 'pullup'
  | 'flagStraddle'
  | 'flagNegative'
  | 'flagStraightBar'
  | 'declineCrunch'
  | 'dragonFlagNeg'
  | 'abWheel'
  | 'weightedCrunch';

export type ExerciseType = 'reps' | 'hold' | 'perSideReps' | 'perLegHold' | 'emom' | 'practice' | 'attempts';

export interface Exercise {
  id: ExerciseId;
  name: string;
  type: ExerciseType;
  /** The short note shown under the instruction. */
  cue: string;
  standard: StandardKey;
  weighted?: boolean;
  /** How a rep that misses the standard is logged (PDF rep standards). */
  notCleanLabel?: string;
}

export type GoalId = 'hspu' | 'pushup90' | 'archer' | 'handstand' | 'planche' | 'abs';

/** Progression lines of the current plan (push only, plus abs). One exercise can have several lines (HSPU per block). */
export type LineId =
  // Push A (Day 1)
  | 'handstand'
  | 'plancheOneLeg'
  | 'plancheAdvTuck'
  | 'plancheHalfStraddle'
  | 'plancheBandStraddle'
  | 'pushup90'
  | 'archer'
  | 'archerAssisted'
  | 'pseudoPlanche'
  // Push B (Day 4)
  | 'handstandMax'
  | 'plancheLean'
  | 'hspuB1'
  | 'hspuB2'
  | 'hspuB3'
  | 'hold90'
  | 'negative90'
  | 'dips'
  // Push C (Day 6) and the Day 3 extra
  | 'handstandPractice'
  | 'practiceShort'
  | 'chestToWall'
  | 'plancheLight'
  | 'hspuEasy'
  | 'lSit'
  // Abs (Days 2 and 5)
  | 'dragonFlag'
  | 'weightedSitup'
  | 'legRaise'
  | 'windshieldWiper'
  // Tests
  | 'testHandstand'
  | 'test90'
  | 'testArcherL'
  | 'testArcherR'
  | 'testHspu'
  | 'testPlancheHalfStraddle'
  | 'testPlancheOneLegL'
  | 'testPlancheOneLegR'
  | 'testPlancheAdvTuck';

/** Lines of plan v1 that are gone (pull days, flag, old abs). They only appear in old logs [P10]. */
export type LegacyLineId =
  | 'ntMu'
  | 'highPull'
  | 'weightedMu'
  | 'flCluster'
  | 'flRaise'
  | 'weightedPullup'
  | 'flag'
  | 'flagBalance2'
  | 'muEmom'
  | 'muTotal30'
  | 'muTotal40'
  | 'flDuration'
  | 'tuckRow'
  | 'pullup'
  | 'flagStraddle'
  | 'flagBalance5'
  | 'flagNegative'
  | 'flagStraightBar'
  | 'declineCrunch'
  | 'abWheel'
  | 'weightedCrunch'
  | 'testFrontLever'
  | 'testMuscleUp'
  | 'testFlag'
  | 'testFlagOther'
  | 'testNtMu';

/** Any line a stored session can contain. */
export type AnyLineId = LineId | LegacyLineId;
