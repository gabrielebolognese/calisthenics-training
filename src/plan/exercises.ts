import type { Exercise, ExerciseId, StandardKey } from './types';

// PLAN_SPEC §2.1 (PDF p.2). "tempo" is the fallback for exercises without a standard [D10].
export const STANDARDS: Record<StandardKey, string> = {
  hspu: 'Head reaches the same depth every rep, full lockout at the top, no kip.',
  pushup90:
    'Start and end in a handstand, lower until the body is horizontal, press back up. A rep that stops at 80 degrees is logged as partial, not counted.',
  archer: 'The extended arm stays fully straight. Bent-arm reps are logged as assisted, not counted.',
  handstand: 'The clock stops at the first step, hand shift or broken line.',
  frontLever: 'Straight arms, hips in line with shoulders. The clock stops when the hips drop.',
  flag: 'Body parallel to the ground (within about 10 degrees).',
  muscleUp: 'Dead hang start, no kip, no chicken wing, full dip lockout.',
  planche:
    'Straight arms, shoulders protracted, hips at shoulder height. Adv tuck counts only with a flat back.',
  oahs: 'Support arm straight and stacked over the hand. The clock stops when the free hand touches (or presses harder than shown), at a step or a broken line.',
  hands:
    'Body straight from the knees (or the feet) to the shoulders, chest down to a fist above the floor, full lockout. Stop the set at the first rep that hurts a finger or a knuckle.',
  tkd: 'Every rep at full quality: max height, flight time or rotation. Stop rule: 3 reps in a row under 90% of your session best and that exercise is done for the day.',
  tempo: 'Controlled, about 2 s down. Negatives: 3 to 5 s down. Stop at the RIR shown.',
};

/** Shown under "How?" with every standard (PLAN_SPEC §2.2). */
export const EFFORT_RULES = [
  'Strength and rep work: stop at the RIR written for each exercise, usually 1 to 3.',
  'Holds: end the set 1 to 2 s before form breaks.',
  'Failure is only allowed on test days and on abs (last set of each abs exercise to failure).',
  'If a set turns ugly, end it.',
];

const ex = (e: Exercise): Exercise => e;

// PLAN_SPEC §5. The second group is plan v1 only: kept so old logs keep their names [P10].
export const EXERCISES: Record<ExerciseId, Exercise> = {
  handstand: ex({ id: 'handstand', name: 'Freestanding handstand', type: 'hold', cue: '~65% of your max', standard: 'handstand' }),
  handstandPractice: ex({ id: 'handstandPractice', name: 'Handstand practice', type: 'practice', cue: 'Balance quality, no max attempts', standard: 'handstand' }),
  chestToWall: ex({ id: 'chestToWall', name: 'Chest-to-wall handstand', type: 'hold', cue: 'Shoulder endurance: your last max ended at the shoulders', standard: 'handstand' }),
  plancheOneLeg: ex({ id: 'plancheOneLeg', name: 'One-leg planche', type: 'perLegHold', cue: 'Stop before hips drop', standard: 'planche' }),
  plancheAdvTuck: ex({ id: 'plancheAdvTuck', name: 'Adv tuck planche', type: 'hold', cue: 'Flat back only', standard: 'planche' }),
  plancheHalfStraddle: ex({ id: 'plancheHalfStraddle', name: 'Half-straddle planche', type: 'hold', cue: 'Stop before hips drop', standard: 'planche' }),
  plancheBandStraddle: ex({ id: 'plancheBandStraddle', name: 'Band-assisted straddle planche', type: 'hold', cue: 'Band under the hips', standard: 'planche' }),
  plancheLight: ex({ id: 'plancheLight', name: 'Planche, light', type: 'perLegHold', cue: 'Effort about 6 out of 10', standard: 'planche' }),
  plancheLean: ex({ id: 'plancheLean', name: 'Planche lean', type: 'hold', cue: 'Straight arms, shoulders well ahead of the hands, protracted', standard: 'planche' }),
  pushup90: ex({ id: 'pushup90', name: '90 degree push-up', type: 'emom', cue: 'Stop the block if a rep drops to 80 degrees', standard: 'pushup90', notCleanLabel: 'Partial (80°)' }),
  hold90: ex({ id: 'hold90', name: '90 degree hold', type: 'hold', cue: 'Static at the horizontal position', standard: 'pushup90' }),
  negative90: ex({ id: 'negative90', name: '90 degree negative', type: 'reps', cue: 'From handstand to horizontal, 5 s down', standard: 'pushup90' }),
  archerHspu: ex({ id: 'archerHspu', name: 'Archer HSPU', type: 'perSideReps', cue: 'Straight extended arm. First rep each side: 3 s down', standard: 'archer', notCleanLabel: 'Bent arm (assisted)' }),
  hspu: ex({ id: 'hspu', name: 'HSPU', type: 'reps', cue: 'Main rep builder', standard: 'hspu' }),
  pseudoPlanchePushup: ex({ id: 'pseudoPlanchePushup', name: 'Pseudo planche push-ups', type: 'reps', cue: 'Shoulders ahead of hands', standard: 'tempo' }),
  dips: ex({ id: 'dips', name: 'Dips', type: 'reps', cue: 'Between two sturdy chairs or on a kitchen counter corner, knees bent. Full lockout at the top, shoulders below the elbows at the bottom', standard: 'tempo' }),
  dragonFlag: ex({ id: 'dragonFlag', name: 'Dragon flag', type: 'reps', cue: 'Body straight from shoulders to toes, no hip bend', standard: 'tempo' }),
  weightedSitup: ex({ id: 'weightedSitup', name: 'Weighted sit-up', type: 'reps', cue: 'Plate or dumbbell on the chest, 3 s down', standard: 'tempo', weighted: true }),
  legRaise: ex({ id: 'legRaise', name: 'Lying leg raise', type: 'reps', cue: 'On the floor, hands holding something heavy behind the head. Straight legs up, then lift the hips until the feet point at the ceiling. Heels stop just above the floor', standard: 'tempo' }),
  windshieldWiper: ex({ id: 'windshieldWiper', name: 'Windshield wiper', type: 'perSideReps', cue: 'Lying, arms out wide, shoulders flat on the floor. Legs straight and together, slow to each side', standard: 'tempo' }),
  lSit: ex({ id: 'lSit', name: 'L-sit compression', type: 'hold', cue: 'Supports handstand and press work', standard: 'tempo' }),
  oahsSwing: ex({ id: 'oahsSwing', name: 'Straddle swing, left and right', type: 'perSideReps', cue: 'Straddle handstand: shift the hips over one hand until the other goes light, back through the middle, then the other side', standard: 'oahs' }),
  oahsFinger: ex({ id: 'oahsFinger', name: 'One arm + 3 fingers', type: 'hold', cue: 'All the weight on the straight arm, the other hand on 3 fingertips, as light as you can', standard: 'oahs' }),
  oahsShift: ex({ id: 'oahsShift', name: 'Max weight shift', type: 'hold', cue: 'Shift as far as you can over one arm, the other hand as light as it gets. Hold as long as the line stays', standard: 'oahs' }),
  oahs: ex({ id: 'oahs', name: 'One-arm handstand', type: 'attempts', cue: 'Free hand fully off the floor', standard: 'oahs' }),
  plancheFull: ex({ id: 'plancheFull', name: 'Full planche', type: 'hold', cue: 'Only while fresh: first thing after the warm-up', standard: 'planche' }),
  tuckPlanchePushup: ex({ id: 'tuckPlanchePushup', name: 'Tuck planche push-ups', type: 'reps', cue: 'On chairs or parallettes. Feet stay off the floor, shoulders ahead of the hands', standard: 'planche' }),
  pushup: ex({ id: 'pushup', name: 'Push-ups', type: 'reps', cue: 'Smooth and easy, far from failure', standard: 'tempo' }),
  russianTwist: ex({ id: 'russianTwist', name: 'Weighted Russian twist', type: 'perSideReps', cue: 'Feet off the floor, rotate from the ribs, touch the weight down each side', standard: 'tempo', weighted: true }),
  weightedVup: ex({ id: 'weightedVup', name: 'Weighted V-up', type: 'reps', cue: 'Dumbbell or plate in the hands, touch it to the shins, 2 s down', standard: 'tempo', weighted: true }),
  hollowHold: ex({ id: 'hollowHold', name: 'Hollow body hold', type: 'hold', cue: 'Lower back pressed into the floor, arms by the ears', standard: 'tempo' }),
  knucklePushup: ex({ id: 'knucklePushup', name: 'Knuckle push-up', type: 'reps', cue: 'On the first two knuckles of each fist, wrists straight. A mat or a folded towel under the hands', standard: 'hands' }),
  fingerPushup: ex({ id: 'fingerPushup', name: 'Fingertip push-up', type: 'reps', cue: 'On the fingertips, fingers spread and slightly bent. They never collapse flat', standard: 'hands' }),

  highPull: ex({ id: 'highPull', name: 'Explosive high pull-ups', type: 'reps', cue: 'Pull the bar to lower chest or higher, done fresh', standard: 'tempo' }),
  weightedMu: ex({ id: 'weightedMu', name: 'Weighted muscle-up', type: 'reps', cue: 'Dip belt or backpack', standard: 'muscleUp', weighted: true }),
  ntMu: ex({ id: 'ntMu', name: 'No-transition muscle-up', type: 'attempts', cue: 'Fresh, before everything else', standard: 'muscleUp' }),
  flCluster: ex({ id: 'flCluster', name: 'Front lever clusters', type: 'hold', cue: 'Full lever, ~60% of a 5 s bad day', standard: 'frontLever' }),
  flRaise: ex({ id: 'flRaise', name: 'Front lever raises', type: 'reps', cue: 'From inverted hang to lever, slow', standard: 'frontLever' }),
  weightedPullup: ex({ id: 'weightedPullup', name: 'Weighted pull-ups', type: 'reps', cue: 'Pick the load where 5 reps leave 2 in the tank', standard: 'tempo', weighted: true }),
  flag: ex({ id: 'flag', name: 'Human flag (monkey bars)', type: 'hold', cue: 'Both sides if you train both', standard: 'flag' }),
  muscleUp: ex({ id: 'muscleUp', name: 'Muscle-up', type: 'emom', cue: 'Main rep builder, RIR 2+', standard: 'muscleUp' }),
  flOneLeg: ex({ id: 'flOneLeg', name: 'One-leg front lever', type: 'perLegHold', cue: 'Longer holds at an easier level', standard: 'frontLever' }),
  flStraddle: ex({ id: 'flStraddle', name: 'Straddle front lever', type: 'hold', cue: 'Longer holds at an easier level', standard: 'frontLever' }),
  tuckFlRow: ex({ id: 'tuckFlRow', name: 'Tuck front lever rows', type: 'reps', cue: 'Pull to the bar keeping the lever line', standard: 'frontLever' }),
  pullup: ex({ id: 'pullup', name: 'Pull-ups', type: 'reps', cue: 'Endurance base for muscle-ups', standard: 'tempo' }),
  flagStraddle: ex({ id: 'flagStraddle', name: 'Straddle flag', type: 'hold', cue: 'Easier level, longer holds', standard: 'flag' }),
  flagNegative: ex({ id: 'flagNegative', name: 'Flag negative', type: 'reps', cue: 'Lower from vertical to horizontal, slow', standard: 'flag' }),
  flagStraightBar: ex({ id: 'flagStraightBar', name: 'Flag on straight bar', type: 'attempts', cue: 'Skill practice, not effort', standard: 'flag' }),
  declineCrunch: ex({ id: 'declineCrunch', name: 'Weighted decline crunch or sit-up', type: 'reps', cue: 'Plate on chest', standard: 'tempo', weighted: true }),
  dragonFlagNeg: ex({ id: 'dragonFlagNeg', name: 'Dragon flag negatives', type: 'reps', cue: '5 s down', standard: 'tempo' }),
  abWheel: ex({ id: 'abWheel', name: 'Ab wheel rollout', type: 'reps', cue: 'Knees first, then standing', standard: 'tempo' }),
  weightedCrunch: ex({ id: 'weightedCrunch', name: 'Weighted crunch', type: 'reps', cue: 'Plate on chest', standard: 'tempo', weighted: true }),
};
