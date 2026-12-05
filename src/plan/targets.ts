import type { GoalId } from './types';

// PLAN_SPEC §1 (PDF p.1), push goals only since the push-only plan [P01]; one-arm handstand added and
// the planche target raised on 2026-12-05 [Q13].
export interface Goal {
  id: GoalId;
  skill: string;
  unit: 'reps' | 'reps/side' | 's' | 's/side' | 'level' | 'text';
  week0: string;
  target: string;
  /** Lower bound of the target, used for the progress bar [D59]. */
  targetValue?: number;
  priority: string;
  realistic: string;
}

export const GOALS: Goal[] = [
  { id: 'hspu', skill: 'HSPU', unit: 'reps', week0: '11 reps (fatigued at 6)', target: '20 to 25', targetValue: 20, priority: 'Primary', realistic: '16 to 20' },
  { id: 'pushup90', skill: '90 degree push-up', unit: 'reps', week0: '2 clean (3rd at ~80 degrees)', target: '5+', targetValue: 5, priority: 'Primary', realistic: '4 to 5' },
  { id: 'archer', skill: 'Archer HSPU', unit: 'reps/side', week0: '2 per side clean (3 with bent arm)', target: '4 per side clean', targetValue: 4, priority: 'Primary', realistic: '3 to 4 per side' },
  { id: 'handstand', skill: 'Freestanding handstand', unit: 's', week0: '55 s', target: '120 s', targetValue: 120, priority: 'Primary', realistic: '90 to 120 s' },
  { id: 'oahs', skill: 'One-arm handstand', unit: 's/side', week0: 'one arm + 3 fingers, free tries', target: '10 s per arm, free hand off', targetValue: 10, priority: 'Primary', realistic: '3 to 5 s per arm' },
  { id: 'planche', skill: 'Planche', unit: 'level', week0: 'adv tuck, one-leg for a few seconds (2 s full planche fresh by December)', target: 'full planche, 5 clean seconds', priority: 'Primary', realistic: 'full planche 3 to 5 s'},
  { id: 'abs', skill: 'Abs', unit: 'text', week0: 'already strong', target: 'thicker and sharper, heavier loads every block', priority: 'Primary', realistic: 'visibly sharper' },
];

/** Week 0 test values, preloaded at onboarding and editable there (PLAN_SPEC §1). */
export const WEEK0 = {
  hspu: 11,
  pushup90: 2,
  archer: 2,
  handstand: 55,
} as const;

/** The PDF's bodyweight target, shown as a reference band on the chart [D60]. */
export const BODYWEIGHT_TARGET = 'Flat to −0.5 kg per month';
