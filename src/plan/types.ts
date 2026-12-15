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
  | 'oahs'
  | 'hands'
  // Taekwondo: the plan's stop rule and quality standard [T05]
  | 'tkd'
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
  // One-arm handstand and planche plan (2026-12-05)
  | 'oahsSwing'
  | 'oahsFinger'
  | 'oahsShift'
  | 'oahs'
  | 'plancheFull'
  | 'tuckPlanchePushup'
  | 'pushup'
  | 'russianTwist'
  | 'weightedVup'
  | 'hollowHold'
  | 'knucklePushup'
  | 'fingerPushup'
  // Taekwondo exercises (src/tkd): named from the plan, never in the calisthenics tables [T02]
  | `tkd.${string}`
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

/** A taekwondo line or exercise id (src/tkd): both unions accept it [T02]. */
export type TkdId = `tkd.${string}`;

export type GoalId = 'hspu' | 'pushup90' | 'archer' | 'handstand' | 'oahs' | 'planche' | 'abs';

/**
 * Progression lines with a rule in the engine. The current plan (since 2026-12-05) uses most of them;
 * the rest are kept so sessions logged under the push-only plan (2026-11-24) still replay [Q12].
 * One exercise can have several lines (HSPU per block).
 */
export type LineId =
  // Push strength (Day 1)
  | 'handstand'
  | 'pushup90'
  | 'hspuB1'
  | 'hspuB2'
  | 'hspuB3'
  | 'archer'
  | 'archerAssisted'
  | 'hold90'
  | 'negative90'
  | 'dips'
  // Push balance (Day 3): one-arm handstand, then the two-arm max
  | 'oahsSwing'
  | 'oahsTries'
  | 'oahsFinger'
  | 'oahsShift'
  | 'handstandMax'
  | 'handstandLong'
  // Push planche (Day 5)
  | 'plancheFull'
  | 'plancheOneLeg'
  | 'plancheAdvTuck'
  | 'plancheHalfStraddle'
  | 'plancheBandStraddle'
  | 'tuckPlanchePushup'
  | 'pseudoPlanche'
  | 'plancheLean'
  // Push conditioning (Day 7)
  | 'handstandPractice'
  | 'chestToWall'
  | 'hspuEasy'
  | 'dipsEasy'
  | 'pushupEasy'
  | 'lSit'
  // Abs (Days 2, 4, 6)
  | 'dragonFlag'
  | 'weightedSitup'
  | 'russianTwist'
  | 'legRaise'
  | 'windshieldWiper'
  | 'weightedVup'
  | 'hollowHold'
  // Push-only plan only (Push C light planche, Day 3 extra practice)
  | 'plancheLight'
  | 'practiceShort'
  // Hand training, every day outside the week [H02]
  | 'knucklePushup'
  | 'fingerPushup'
  // Taekwondo lines (src/tkd): run by the same player, kept in their own database [T02]
  | `tkd.${string}`
  // Tests
  | 'testHandstand'
  | 'test90'
  | 'testArcherL'
  | 'testArcherR'
  | 'testHspu'
  | 'testOahsL'
  | 'testOahsR'
  | 'testPlancheFull'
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
