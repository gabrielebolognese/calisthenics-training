// PLAN_SPEC §9. Test lines: no progression, results feed Progress, the handstand base, easy HSPU and GTG.
import { fixedLine, type LineDef } from '../engine/rules';
import type { AnyLineId, GoalId } from './types';

export const TEST_NOTES = [
  'Same time of day, same surface, full warm-up, film every attempt.',
  'Count only reps that pass the rep standards.',
];

export const TEST_LINES: LineDef[] = [
  fixedLine('testHandstand', { exercise: 'handstand', kind: 'maxHold', name: 'Handstand max' }),
  fixedLine('test90', { exercise: 'pushup90', kind: 'amrap', name: '90 degree push-up max' }),
  fixedLine('testArcherL', { exercise: 'archerHspu', kind: 'amrap', side: 'L', name: 'Archer HSPU max, left' }),
  fixedLine('testArcherR', { exercise: 'archerHspu', kind: 'amrap', side: 'R', name: 'Archer HSPU max, right' }),
  fixedLine('testHspu', { exercise: 'hspu', kind: 'amrap', name: 'HSPU AMRAP' }),
  // Best of 3 tries per arm, free hand off the floor [Q11].
  fixedLine('testOahsL', { exercise: 'oahs', kind: 'maxHold', side: 'L', attempts: 3, name: 'One-arm handstand max, left arm' }),
  fixedLine('testOahsR', { exercise: 'oahs', kind: 'maxHold', side: 'R', attempts: 3, name: 'One-arm handstand max, right arm' }),
  fixedLine('testPlancheFull', { exercise: 'plancheFull', kind: 'maxHold', name: 'Full planche max' }),
  fixedLine('testPlancheHalfStraddle', { exercise: 'plancheHalfStraddle', kind: 'maxHold', name: 'Half-straddle planche max' }),
  fixedLine('testPlancheOneLegL', { exercise: 'plancheOneLeg', kind: 'maxHold', side: 'L', name: 'One-leg planche max, left leg' }),
  fixedLine('testPlancheOneLegR', { exercise: 'plancheOneLeg', kind: 'maxHold', side: 'R', name: 'One-leg planche max, right leg' }),
  fixedLine('testPlancheAdvTuck', { exercise: 'plancheAdvTuck', kind: 'maxHold', name: 'Adv tuck planche max' }),
];

/** Which goal each result counts toward (tests and the weekly handstand max). */
export const RESULT_GOALS: Partial<Record<AnyLineId, { goal: GoalId; source: 'test' | 'training'; level?: string; side?: 'L' | 'R' }>> = {
  testHandstand: { goal: 'handstand', source: 'test' },
  handstandMax: { goal: 'handstand', source: 'training' },
  test90: { goal: 'pushup90', source: 'test' },
  testArcherL: { goal: 'archer', source: 'test', side: 'L' },
  testArcherR: { goal: 'archer', source: 'test', side: 'R' },
  testHspu: { goal: 'hspu', source: 'test' },
  testOahsL: { goal: 'oahs', source: 'test', side: 'L' },
  testOahsR: { goal: 'oahs', source: 'test', side: 'R' },
  testPlancheFull: { goal: 'planche', source: 'test', level: 'Full' },
  testPlancheHalfStraddle: { goal: 'planche', source: 'test', level: 'Half-straddle' },
  testPlancheOneLegL: { goal: 'planche', source: 'test', level: 'One-leg', side: 'L' },
  testPlancheOneLegR: { goal: 'planche', source: 'test', level: 'One-leg', side: 'R' },
  testPlancheAdvTuck: { goal: 'planche', source: 'test', level: 'Adv tuck' },
};
