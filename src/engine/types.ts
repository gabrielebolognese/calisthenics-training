import type { DayKind, WeekKind } from '../plan/blocks';
import type { PlanVersion } from '../plan/plans';
import type { AnyLineId, ExerciseId, LineId } from '../plan/types';
import type { LocalDate } from './dates';

// ---------- Position in the plan ----------

export interface Position {
  cycle: number;
  /** 1–24 overall. For an inserted deload week: the week it was inserted into. */
  week: number;
  day: number;
  /** Set when this day belongs to an inserted early-deload week (1-based count). */
  inserted?: number;
}

// ---------- User settings and baselines ----------

export type PlateIncrement = 5 | 2.5 | 1.25;

export interface Settings {
  plateIncrement: PlateIncrement;
  bands: boolean;
  gtg: boolean;
  /** When GTG was last switched on (ms). */
  gtgSince?: number;
  archerAssistedSet: boolean;
}

export interface Baselines {
  startDate: LocalDate;
  hspu: number;
  pushup90: number;
  archer: number;
  handstand: number;
  // Plan v1 only (pull and flag goals). Still in older data, no longer used [P10].
  frontLeverBad?: number;
  frontLeverGood?: number;
  flag?: number;
  muscleUp?: number;
  weightedPullupLoad?: number;
}

// ---------- Logs ----------

export type Side = 'L' | 'R';
export type Effort = 'easy' | 'right' | 'hard';
export type BarHeight = 'chest' | 'lowerChest' | 'waist';
export type EndedBy = 'balance' | 'shoulders';

export interface SetResult {
  /** 0-based set (or round, or attempt) index. */
  set: number;
  side?: Side;
  reps?: number;
  seconds?: number;
  load?: number;
  clean: boolean;
}

/**
 * complete: the line ran to its end (including the 90° early stop rule).
 * stoppedEarly: cut by "Finish early". pain: "Stop exercise (pain)". skipped: never reached.
 */
export type LineStatus = 'complete' | 'stoppedEarly' | 'pain' | 'skipped';

export interface LineResult {
  /** Plan v1 lines (pull days, flag, old abs) only appear in old sessions [P10]. */
  line: AnyLineId;
  status: LineStatus;
  sets: SetResult[];
  effort?: Effort;
  barHeight?: BarHeight;
  endedBy?: EndedBy;
  /** Attempt rows (NT muscle-up, flag on straight bar). */
  attempts?: boolean[];
  /** Day 6 light planche variant actually done. */
  variant?: 'oneLeg' | 'advTuck';
  /** Hand training: done on the knees (false: full push-ups) [H02]. */
  knees?: boolean;
  /** Taekwondo ball exercises: the ball height used and how many of 10 touched it [T04]. */
  ball?: { cm: number; touched: number };
}

export interface SessionLog {
  id: string;
  /** Timeline key of the cycle day, or 'extra' for the optional off-day practice. */
  key: string;
  date: LocalDate;
  startedAt: number;
  finishedAt: number;
  finishedEarly?: boolean;
  /** Time the session spent paused, not counted as time trained [R02]. */
  pausedMs?: number;
  /** The session's title when it was done ("Push strength (dynamic)"). Missing in sessions before 2026-11-24. */
  title?: string;
  /** The plan the session was done under: 3 since 2026-12-05. Missing before (push-only plan or plan v1) [Q12]. */
  plan?: number;
  lines: LineResult[];
  notes?: string;
}

export interface CheckIn {
  /** The timeline week this check-in reports on. */
  weekSeq: number;
  at: number;
  bodyweight?: number;
  sleepAvg?: number;
  nightsUnder6: number;
  painMax: number;
  painOver24h: boolean;
  planchePain: boolean;
  notes?: string;
}

export type AlertKind = 'deload' | 'longBreak' | 'unlock' | 'backup' | 'checkIn';

export type EngineEvent =
  /** Early deload accepted: insert a deload week before this (uncompleted) day. */
  | { type: 'earlyDeload'; at: number; beforeKey: string }
  /** Manual shift from Settings or the dev panel. */
  | { type: 'jump'; at: number; fromKey: string; to: Position }
  /**
   * "Skip this session" on Today [Q16]: the day counts as passed without a session, so the next
   * day comes up at once. trained: done without the app (keeps the streak). Undo deletes the event.
   */
  | { type: 'skipDay'; at: number; key: string; date: LocalDate; trained: boolean }
  | { type: 'restart80'; at: number }
  | { type: 'newCycle'; at: number; cycle: number }
  | { type: 'dismiss'; at: number; what: AlertKind }
  | { type: 'gtgDecision'; at: number; keep: boolean };

export interface EngineInput {
  baselines: Baselines;
  settings: Settings;
  sessions: SessionLog[];
  checkins: CheckIn[];
  events: EngineEvent[];
}

// ---------- Timeline ----------

export interface TimelineDay {
  key: string;
  pos: Position;
  kind: DayKind;
  weekKind: WeekKind;
  /** Sequential week counter across the whole history, inserted weeks included. */
  weekSeq: number;
  /** Completion date for done days. */
  date?: LocalDate;
  session?: SessionLog;
  /** Passed with "Skip this session" [Q16]: no session, so no line moves. */
  skip?: { trained: boolean; at: number };
  /** Which plan's week this day follows: a logged session keeps the plan it was done under [Q12]. */
  plan: PlanVersion;
}

// ---------- Prescriptions ----------

export type TargetKind = 'reps' | 'hold' | 'emom' | 'total' | 'practice' | 'attempts' | 'maxHold' | 'amrap';

/** The numbers a line's rule produces, before deload or pain changes. */
export interface Target {
  exercise: ExerciseId;
  kind: TargetKind;
  /** Display name override for a variation ("Toes to bar"). */
  name?: string;
  /** Cue override, when the exercise's own cue is about other sets. */
  cue?: string;
  reps?: number[];
  seconds?: number[];
  /** Reps per side, both sides in one set (archer). */
  perSide?: boolean;
  /** Holds where each set is two timed holds: left + right leg, side A + side B, or left + right arm. */
  bilateral?: 'leg' | 'side' | 'arm';
  side?: Side;
  load?: number;
  emom?: { rounds: number; reps: number; intervalSec: number };
  total?: { target: number; topSet: boolean; lastSetsUsed?: number };
  practiceMinutes?: number;
  /** Attempt rows: how many. Max holds: tries per side (default 1), the best one counts. */
  attempts?: number;
  /** Attempt rows that alternate left and right arm, starting left (one-arm handstand tries). */
  alternate?: boolean;
  /** The yes/no question after each attempt (default "Clean?"). */
  attemptQuestion?: string;
  /** Rule reads the Easy/Right/Hard rating. */
  rateable?: boolean;
  note?: string;
  stage?: number;
  /** Hand training: sets to max, each one asked after it [H02]. */
  amrapSets?: number;
  /** Hand training: on the knees [H02]. */
  knees?: boolean;
  /** Taekwondo: the plan's own wording, shown instead of the generated text [T02]. */
  display?: string;
}

export interface LinePrescription extends Target {
  line: LineId;
  name: string;
  cue: string;
  rir?: string;
  restSec: number;
  restAfterSec: number;
  askEffort: boolean;
  /** Whether this session's result can move the line forward. */
  progresses: boolean;
  isTest?: boolean;
  askBarHeight?: boolean;
  askEndedBy?: boolean;
  /** 90 degree rule: a not-clean rep ends the line for the day. */
  endOnNotClean?: boolean;
  notCleanLabel?: string;
}

export interface Outcome {
  prescription: LinePrescription;
  result?: LineResult;
  /** The line ran and the result met every set clean, without a Hard rating. */
  success: boolean;
  /** Ran to the end but finished below prescription (feeds the deload trigger). */
  below: boolean;
  attempted: boolean;
}
