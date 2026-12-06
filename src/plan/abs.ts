// PLAN_SPEC §0.3. Three abs days (Days 2, 4, 6), built to leave you sore [Q08–Q10]: 4 or 5 exercises,
// 15 to 17 hard sets each, last set of every exercise to failure (dragon flags stop one rep short),
// slow negatives, a hollow-hold finisher. Each main exercise trains twice a week.
// Everything is done at home on the floor: no bar since 2026-12-06 [Q15].
// Every line calibrates its own start [P06]: until a session is rated Right or Hard, Easy jumps ahead.
import { stagedLine, type LineDef } from '../engine/rules';

export const ABS_RIR = '0–1';

/** Leg-loaded lines (leg raises, dragon flags, wipers): you have at most +3 kg for the legs [P05]. */
export const LEG_RAISE_MAX_LOAD = 3;

const legs = { start: LEG_RAISE_MAX_LOAD, step: 0 } as const;

export const ABS_LINES: LineDef[] = [
  // Abs A and C. Full dragon flags 4x5 → 4x8, then 4 s negatives, then the negatives at +3 kg.
  stagedLine(
    'dragonFlag',
    [
      { exercise: 'dragonFlag', rule: { type: 'dp', start: [5, 5, 5, 5], top: 8 }, next: 'top' },
      { exercise: 'dragonFlag', name: 'Slow dragon flag', note: '4 s down every rep', rule: { type: 'dp', start: [5, 5, 5, 5], top: 8 }, next: 'top' },
      {
        exercise: 'dragonFlag',
        name: 'Slow dragon flag',
        note: '4 s down every rep. Ankle weights',
        rule: { type: 'dp', start: [5, 5, 5, 5], top: 8, load: legs },
        next: 'top',
      },
      {
        exercise: 'dragonFlag',
        name: 'Dragon flag negative',
        note: '8 s down, ankle weights. Raise the legs any way you can',
        rule: { type: 'dp', start: [4, 4, 4, 4], top: 6, load: legs },
      },
    ],
    { calibrate: true },
  ),
  // Abs A and B. Heavy: +10 kg 4x6 → 4x10, then one plate step and back to 4x6.
  stagedLine(
    'weightedSitup',
    [
      {
        exercise: 'weightedSitup',
        note: '3 s down every rep. Last set to failure',
        rule: { type: 'dp', start: [6, 6, 6, 6], top: 10, load: { start: 10, step: 'plate' }, onTop: 'addLoad' },
      },
    ],
    { calibrate: true },
  ),
  // Abs A and C. Obliques with a plate: +5 kg 3x10 → 3x15 per side, then one plate step.
  stagedLine(
    'russianTwist',
    [
      {
        exercise: 'russianTwist',
        note: 'Last set to failure',
        rule: { type: 'dp', start: [10, 10, 10], top: 15, perSide: true, load: { start: 5, step: 'plate' }, onTop: 'addLoad' },
      },
    ],
    { calibrate: true },
  ),
  // Abs A and B. Lying (no bar since 2026-12-06 [Q15]): bodyweight 4x10 → 4x15 with the hips lifting at the top,
  // then +3 kg 4x10 → 4x20, then +3 kg slow 4x10 → 4x15 [P05].
  stagedLine(
    'legRaise',
    [
      {
        exercise: 'legRaise',
        note: 'Hips off the floor at the top, 3 s down. Last set to failure',
        rule: { type: 'dp', start: [10, 10, 10, 10], top: 15 },
        next: 'top',
      },
      {
        exercise: 'legRaise',
        note: 'Ankle weights, hips off the floor at the top. Last set to failure',
        rule: { type: 'dp', start: [10, 10, 10, 10], top: 20, load: legs },
        next: 'top',
      },
      {
        exercise: 'legRaise',
        name: 'Slow lying leg raise',
        note: '3 s up, 4 s down, ankle weights. Heels never touch the floor',
        rule: { type: 'dp', start: [10, 10, 10, 10], top: 15, load: legs },
      },
    ],
    { calibrate: true },
  ),
  // Abs B and C. Lying only (no bar [Q15]): bodyweight, then ankle weights, then slow with ankle weights.
  stagedLine(
    'windshieldWiper',
    [
      { exercise: 'windshieldWiper', name: 'Lying windshield wiper', rule: { type: 'dp', start: [8, 8, 8], top: 12, perSide: true }, next: 'top' },
      {
        exercise: 'windshieldWiper',
        name: 'Lying windshield wiper',
        note: 'Ankle weights',
        rule: { type: 'dp', start: [6, 6, 6], top: 10, perSide: true, load: legs },
        next: 'top',
      },
      {
        exercise: 'windshieldWiper',
        name: 'Slow lying windshield wiper',
        note: '3 s down to each side, ankle weights. Feet stop just above the floor',
        rule: { type: 'dp', start: [6, 6, 6], top: 10, perSide: true, load: legs },
      },
    ],
    { calibrate: true },
  ),
  // Abs B and C. +5 kg 3x8 → 3x12, then one plate step and back to 3x8.
  stagedLine(
    'weightedVup',
    [
      {
        exercise: 'weightedVup',
        note: 'Last set to failure',
        rule: { type: 'dp', start: [8, 8, 8], top: 12, load: { start: 5, step: 'plate' }, onTop: 'addLoad' },
      },
    ],
    { calibrate: true },
  ),
  // Finisher on every abs day: 2x30 s → 2x60 s (+3 s a session), then a plate overhead, then ankle weights too.
  stagedLine(
    'hollowHold',
    [
      { exercise: 'hollowHold', note: 'Finisher: hold until the lower back wants to lift', rule: { type: 'time', sets: 2, start: 30, cap: 60, step: 3 }, next: 'top' },
      {
        exercise: 'hollowHold',
        name: 'Hollow hold, plate overhead',
        note: 'Finisher. Small plate in both hands, arms straight by the ears',
        rule: { type: 'time', sets: 2, start: 30, cap: 60, step: 3 },
        next: 'top',
      },
      {
        exercise: 'hollowHold',
        name: 'Hollow hold, plate and ankle weights',
        note: 'Finisher. Plate overhead, +3 kg on the ankles',
        rule: { type: 'time', sets: 2, start: 30, cap: 60, step: 3 },
      },
    ],
    { calibrate: true },
  ),
  // Push conditioning (Day 7). L-sit 4x10 → 4x15 s, then V-sit [D41].
  stagedLine('lSit', [
    { exercise: 'lSit', name: 'L-sit compression', rule: { type: 'time', sets: 4, start: 10, cap: 15 }, next: 'top' },
    { exercise: 'lSit', name: 'V-sit compression', rule: { type: 'time', sets: 4, start: 10, cap: 15 } },
  ]),
];
