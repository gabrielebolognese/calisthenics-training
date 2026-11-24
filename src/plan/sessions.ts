// PLAN_SPEC §6 (session tables) and §9 (test days). Rest in seconds.
// Push only since 2026-11-24: two hard push days, one easy push day, two abs days [P01–P03].
import { ABS_RIR } from './abs';
import type { DayKind } from './blocks';
import type { LineId } from './types';
import type { Settings } from '../engine/types';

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

/** How hard a day is, shown as a chip [P03]. */
export type DayLevel = 'hard' | 'easy' | 'abs' | 'rest';

export interface DayTemplate {
  day: number;
  name: string;
  focus: string;
  level: DayLevel;
  /** Rough session length, from the app's own estimate [P11]. */
  minutes: string;
  slots: Slot[];
}

export const LEVEL_LABEL: Record<DayLevel, string> = { hard: 'Hard', easy: 'Easy', abs: 'Abs', rest: 'Rest' };

const switched = (c: SlotCtx) => c.facts.plancheSwitched;

const abs = (line: LineId, rest = 60, rir = ABS_RIR): Slot => ({ line, rest, rir, keepInDeload: true });
// Dragon flags stop one rep short: a failed rep there loads the lower back [P04].
const DRAGON = abs('dragonFlag', 90, '1');

export const DAYS: Record<number, DayTemplate> = {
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
  2: {
    day: 2,
    name: 'Abs A',
    focus: 'loaded first',
    level: 'abs',
    minutes: '~25 min',
    slots: [DRAGON, abs('weightedSitup'), abs('legRaise'), abs('windshieldWiper')],
  },
  3: { day: 3, name: 'Off or tricking', focus: 'rest', level: 'rest', minutes: '0 to 5 min', slots: [] },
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
      { line: (c) => (c.block === 1 ? 'hspuB1' : c.block === 2 ? 'hspuB2' : 'hspuB3'), rest: 120, rir: '2' },
      { line: 'hold90', rest: 120 },
      { line: 'negative90', rest: 120 },
      { line: 'dips', rest: 90, rir: '2' },
    ],
  },
  5: {
    day: 5,
    name: 'Abs B',
    focus: 'reps first',
    level: 'abs',
    minutes: '~25 min',
    slots: [abs('legRaise'), abs('windshieldWiper'), abs('weightedSitup'), DRAGON],
  },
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

/** HSPU Block 1 is "RIR 2 to 3" in the PDF; later blocks are RIR 2. */
export const RIR_OVERRIDES: Partial<Record<LineId, string>> = { hspuB1: '2–3' };

export type TestDayKind = Extract<DayKind, 'testPush' | 'testPlanche'>;

const TEST_REST = 180; // [D08]

export const TEST_DAYS: Record<TestDayKind, { name: string; slots: Slot[] }> = {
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
