// PLAN_SPEC §10. Two abs-focused days (Day 2 and Day 5) run the same four lines in a different
// order, so each line trains twice a week [P04]. L-sit compression stays on the easy push day.
import { stagedLine, type LineDef } from '../engine/rules';

export const ABS_RIR = '0–1';

/** Leg raises: you have at most +3 kg for them, so the line climbs mostly by reps [P05]. */
export const LEG_RAISE_MAX_LOAD = 3;

export const ABS_LINES: LineDef[] = [
  // Full dragon flags from the start (you can do them). Then slow negatives, then +3 kg [P04].
  stagedLine(
    'dragonFlag',
    [
      { exercise: 'dragonFlag', rule: { type: 'dp', start: [5, 5, 5], top: 8 }, next: 'top' },
      { exercise: 'dragonFlag', name: 'Slow dragon flag', note: '4 s down every rep', rule: { type: 'dp', start: [5, 5, 5], top: 8 }, next: 'top' },
      {
        exercise: 'dragonFlag',
        name: 'Slow dragon flag',
        note: '4 s down every rep. Ankle weight or dumbbell between the feet',
        rule: { type: 'dp', start: [5, 5, 5], top: 8, load: { start: LEG_RAISE_MAX_LOAD, step: 0 } },
      },
    ],
    { calibrate: true },
  ),
  // Plate or dumbbell on the chest. 3x8 → 3x12, then one plate step and back to 3x8 [P04].
  stagedLine(
    'weightedSitup',
    [
      {
        exercise: 'weightedSitup',
        rule: { type: 'dp', start: [8, 8, 8], top: 12, load: { start: 5, step: 'plate' }, onTop: 'addLoad' },
      },
    ],
    { calibrate: true },
  ),
  // Bodyweight 3x10 → 3x15, then +3 kg 3x10 → 3x20, then +3 kg slow 3x10 → 3x15 [P05].
  stagedLine(
    'legRaise',
    [
      { exercise: 'legRaise', rule: { type: 'dp', start: [10, 10, 10], top: 15 }, next: 'top' },
      {
        exercise: 'legRaise',
        note: 'Ankle weights or a dumbbell between the feet',
        rule: { type: 'dp', start: [10, 10, 10], top: 20, load: { start: LEG_RAISE_MAX_LOAD, step: 0 } },
        next: 'top',
      },
      {
        exercise: 'legRaise',
        name: 'Slow hanging leg raise',
        note: '3 s up, 3 s down',
        rule: { type: 'dp', start: [10, 10, 10], top: 15, load: { start: LEG_RAISE_MAX_LOAD, step: 0 } },
      },
    ],
    { calibrate: true },
  ),
  // Obliques: the human flag used to cover them [P04]. Lying, then hanging.
  stagedLine(
    'windshieldWiper',
    [
      { exercise: 'windshieldWiper', name: 'Lying windshield wiper', rule: { type: 'dp', start: [8, 8], top: 12, perSide: true }, next: 'top' },
      { exercise: 'windshieldWiper', name: 'Hanging windshield wiper', rule: { type: 'dp', start: [4, 4], top: 8, perSide: true } },
    ],
    { calibrate: true },
  ),
  // Easy push day (Day 6). L-sit 4x10 → 4x15 s, then V-sit [D41].
  stagedLine('lSit', [
    { exercise: 'lSit', name: 'L-sit compression', rule: { type: 'time', sets: 4, start: 10, cap: 15 }, next: 'top' },
    { exercise: 'lSit', name: 'V-sit compression', rule: { type: 'time', sets: 4, start: 10, cap: 15 } },
  ]),
];
