// Shapes shared by every plan version's week (PLAN_SPEC §6 session tables). Rest in seconds.
import type { DayKind, WeekKind } from './blocks';
import type { LineId } from './types';
import type { Settings } from '../engine/types';

/**
 * 2: the push-only plan (and plan v1 before it), 3: the one-arm handstand and planche plan [Q12],
 * 4: the same with Push balance on Day 7 instead of Push conditioning [H01], 5: no abs and no Push
 * strength, planche and balance alternating with rest days between [K01].
 */
export type PlanVersion = 2 | 3 | 4 | 5;

/** Facts derived from line states that decide which slots appear. */
export interface Facts {
  /** One-leg planche 6x5 s clean on both legs: adv tuck is replaced [D27]. */
  plancheSwitched: boolean;
  /** Last handstand max ended at the shoulders [D31]. */
  chestToWall: boolean;
}

export interface SlotCtx {
  block: number;
  blockWeek: number;
  settings: Settings;
  facts: Facts;
}

export interface Slot {
  line: LineId | ((c: SlotCtx) => LineId);
  /** Rest between sets. */
  rest: number;
  /** Rest after the last set, before the next line. Default: rest [D07]. */
  restAfter?: number;
  rir?: string;
  /** Set count override. */
  sets?: number;
  when?: (c: SlotCtx) => boolean;
  /** Max attempts are dropped in deload weeks. */
  maxAttempt?: boolean;
  /** Straight-arm planche: halved by the planche pain rule [D51]. */
  planche?: boolean;
  /** Abs and handstand practice stay normal in deload weeks. */
  keepInDeload?: boolean;
  askEndedBy?: boolean;
}

/** How a day feels, shown as a chip [P03] [Q02]. */
export type DayLevel = 'hard' | 'skill' | 'easy' | 'abs' | 'rest';

export const LEVEL_LABEL: Record<DayLevel, string> = { hard: 'Hard', skill: 'Skill', easy: 'Easy', abs: 'Abs', rest: 'Rest' };

export interface DayTemplate {
  day: number;
  name: string;
  /** Fits under a dot of the phone week strip. Default: name. */
  short?: string;
  focus: string;
  level: DayLevel;
  /** Rough session length, from the app's own estimate [P11]. */
  minutes: string;
  slots: Slot[];
}

export type TestDayKind = Extract<DayKind, 'testPush' | 'testBalance' | 'testPlanche'>;

export interface TestDay {
  name: string;
  slots: Slot[];
}

export interface PlanDef {
  version: PlanVersion;
  days: Record<number, DayTemplate>;
  tests: Partial<Record<TestDayKind, TestDay>>;
  /** Day mapping inside each kind of week (PLAN_SPEC §8). */
  dayKindFor(weekKind: WeekKind, day: number): DayKind;
  /** RIR that differs from the slot's (HSPU Block 1 is "RIR 2 to 3" in the PDF). */
  rirOverrides: Partial<Record<LineId, string>>;
}

export const TEST_REST = 180; // [D08]

export const hspuForBlock = (c: SlotCtx): LineId => (c.block === 1 ? 'hspuB1' : c.block === 2 ? 'hspuB2' : 'hspuB3');
export const plancheSwitched = (c: SlotCtx) => c.facts.plancheSwitched;
