// Hand training as grease-the-groove [H02] [H05–H08]: fingers and knuckles, 3 to 5 short rounds a day,
// on top of the week. Each round is its own little session (key 'hands'): it never replaces, blocks or
// counts as the cycle day, and it progresses only from its own logs. A round is one set of knuckle
// push-ups and one of fingertip push-ups, each to a clean max; the app asks the reps after each set
// and works out the rest between them.
import { EXERCISES } from '../plan/exercises';
import { CURRENT_PLAN } from '../plan/plans';
import type { LocalDate } from './dates';
import type { SessionPrescription } from './prescribe';
import { estimateSeconds, restFor, stepLabel, type RestRule, type Step } from './steps';
import type { LinePrescription, SessionLog, TimelineDay } from './types';

export const HANDS_KEY = 'hands';

/** Knuckles first, then fingers. */
export const HAND_LINES = ['knucklePushup', 'fingerPushup'] as const;
export type HandLine = (typeof HAND_LINES)[number];

/** Rounds a day: 3 is the goal, 5 the most [H05]. */
export const HAND_GOAL = 3;
export const HAND_MAX_ROUNDS = 5;
/** Sets of each exercise in one round [H05]. */
export const HAND_SETS_PER_ROUND = 1;
/** Hours between rounds, shown on Today; starting sooner asks for a second tap [H07]. */
export const HAND_GAP_MS = 2 * 3_600_000;

/** Rest between the knuckle and the finger set: 30 s + 4 s per rep just done, between 40 and 75 s [H03]. */
export const HAND_REST: RestRule = { base: 30, perRep: 4, min: 40, max: 75 };

/** On the knees, each of the day's first 3 rounds must reach this, on 2 judged days in a row, to go full [H06]. */
export const HAND_KNEES_BAR = 15;
export const HAND_STEP_DAYS = 2;
/** On full push-ups, a day whose best round is under this (2 judged days in a row) goes back to the knees. */
export const HAND_BACK_REPS = 2;

export interface HandLineState {
  /** On the knees (the easy version) or full push-ups. */
  knees: boolean;
  /** Judged days in a row that met the bar (on the knees). */
  good: number;
  /** Judged days in a row on full push-ups with a best round under HAND_BACK_REPS. */
  low: number;
}

export type HandState = Record<HandLine, HandLineState>;

export const HAND_START: HandLineState = { knees: true, good: 0, low: 0 };

export const isHandSession = (s: SessionLog) => s.key === HANDS_KEY;

/** A logged round: a hand session with at least one set. */
export const isRound = (s: SessionLog) => isHandSession(s) && s.lines.some((l) => l.sets.length > 0);

/** The reps of one exercise in one round: its best set (old sessions had two or three). */
export function roundReps(s: SessionLog, line: HandLine): { reps: number; knees?: boolean } | null {
  const r = s.lines.find((l) => l.line === line);
  if (!r?.sets.length) return null;
  return { reps: Math.max(...r.sets.map((x) => x.reps ?? 0)), knees: r.knees };
}

/**
 * One day of rounds moves one exercise's state [H06]. Only the day's first 3 rounds at the current
 * level are judged; with fewer than 3 the day counts neither way.
 */
export function advanceDay(s: HandLineState, reps: number[]): HandLineState {
  if (reps.length < HAND_GOAL) return s;
  const judged = reps.slice(0, HAND_GOAL);
  if (s.knees) {
    if (Math.min(...judged) < HAND_KNEES_BAR) return { ...s, good: 0 };
    const good = s.good + 1;
    return good >= HAND_STEP_DAYS ? { knees: false, good: 0, low: 0 } : { ...s, good };
  }
  if (Math.max(...judged) >= HAND_BACK_REPS) return { ...s, low: 0 };
  const low = s.low + 1;
  return low >= HAND_STEP_DAYS ? { knees: true, good: 0, low: 0 } : { ...s, low };
}

/** Replays every day with rounds before `until` (exclusive), so a level changes only between days. */
export function handState(sessions: SessionLog[], until?: LocalDate): HandState {
  const st: HandState = { knucklePushup: HAND_START, fingerPushup: HAND_START };
  const byDate = new Map<LocalDate, SessionLog[]>();
  for (const s of sessions.filter(isRound).sort((a, b) => a.startedAt - b.startedAt)) {
    if (until !== undefined && s.date >= until) continue;
    byDate.set(s.date, [...(byDate.get(s.date) ?? []), s]);
  }
  for (const date of [...byDate.keys()].sort()) {
    for (const id of HAND_LINES) {
      const level = st[id].knees;
      // A round logged at another level (an older rule, an edit) can't judge this one.
      const reps = byDate
        .get(date)!
        .map((s) => roundReps(s, id))
        .filter((x): x is { reps: number; knees?: boolean } => x !== null && (x.knees === undefined || x.knees === level))
        .map((x) => x.reps);
      st[id] = advanceDay(st[id], reps);
    }
  }
  return st;
}

/** What has to happen for the next step, in words. */
export function handNext(s: HandLineState): string {
  if (!s.knees) return 'Full push-ups: the reps keep climbing';
  const progress = s.good > 0 ? ` (${s.good} of ${HAND_STEP_DAYS} days done)` : '';
  return `Each of the first ${HAND_GOAL} rounds ${HAND_KNEES_BAR}+ on ${HAND_STEP_DAYS} days in a row: full push-ups${progress}`;
}

export const handName = (id: HandLine, s: HandLineState) => `${EXERCISES[id].name}${s.knees ? ', on knees' : ''}`;

/** The latest round's reps for this exercise at this level: the stepper starts there. */
function lastReps(sessions: SessionLog[], id: HandLine, knees: boolean): number | undefined {
  const rounds = sessions.filter(isRound).sort((a, b) => b.startedAt - a.startedAt);
  for (const s of rounds) {
    const r = roundReps(s, id);
    if (r && (r.knees === undefined || r.knees === knees)) return r.reps;
  }
  return undefined;
}

export const roundLabel = (n: number) => (n <= HAND_GOAL ? `Round ${n} of ${HAND_GOAL}` : `Extra round ${n}`);

function handLine(id: HandLine, s: HandLineState, last: number | undefined): LinePrescription {
  const ex = EXERCISES[id];
  return {
    line: id,
    exercise: id,
    kind: 'amrap',
    name: handName(id, s),
    cue: `${s.knees ? 'On the knees. ' : ''}${ex.cue}. One set to a clean max: stop at the first rep that slows down or hurts`,
    note: handNext(s),
    amrapSets: HAND_SETS_PER_ROUND,
    knees: s.knees,
    reps: last !== undefined ? [last] : undefined,
    restSec: HAND_REST.min,
    restAfterSec: 0,
    askEffort: false,
    progresses: false,
  };
}

/** The next round. Uses the current day only for the fields a prescription carries. */
export function handsPrescription(st: HandState, sessions: SessionLog[], day: TimelineDay, round: number): SessionPrescription {
  return {
    key: HANDS_KEY,
    pos: day.pos,
    kind: day.kind,
    weekKind: day.weekKind,
    weekSeq: day.weekSeq,
    plan: CURRENT_PLAN,
    title: `Hand training · ${roundLabel(round).toLowerCase()}`,
    warmup: [],
    lines: HAND_LINES.map((id) => handLine(id, st[id], lastReps(sessions, id, st[id].knees))),
    notes: [],
  };
}

/** One round: knuckles, a rest worked out from their reps [H03], fingers. */
export function handSteps(p: SessionPrescription, round: number): Step[] {
  const out: Step[] = [];
  p.lines.forEach((l, li) => {
    for (let set = 0; set < (l.amrapSets ?? 1); set++) {
      const prev = out.at(-1);
      if (prev && prev.kind === 'amrap') {
        // The planned rest assumes last time's reps; the player recomputes it from the real ones.
        out.push({ kind: 'rest', seconds: restFor(HAND_REST, prev.start ?? 0), reason: 'set', next: '', afterReps: HAND_REST });
      }
      out.push({
        kind: 'amrap',
        lineIndex: li,
        line: l.line,
        name: l.name,
        cue: l.cue,
        standard: EXERCISES[l.exercise].standard,
        note: l.note,
        set,
        sets: l.amrapSets,
        start: l.reps?.[set],
        label: roundLabel(round),
      });
    }
  });
  return out.map((s, i) => (s.kind === 'rest' ? { ...s, next: stepLabel(out[i + 1]!) } : s));
}

/** About how long one round takes: 25 s per set plus the rest. */
export function handMinutes(steps: Step[]): number {
  const sets = steps.filter((s) => s.kind === 'amrap').length;
  const rests = estimateSeconds(steps.filter((s) => s.kind === 'rest'));
  return Math.max(1, Math.round((sets * 25 + rests) / 60));
}

export interface HandsToday {
  /** Levels today: they change only between days. */
  state: HandState;
  /** Levels from tomorrow, counting today's rounds. */
  tomorrow: HandState;
  /** Rounds logged today, in order: the ticked boxes. */
  rounds: SessionLog[];
  /** The next round (also shown when all 5 are done). */
  prescription: SessionPrescription;
  steps: Step[];
  minutes: number;
  /** Earliest start of the next round, 2 h after the last one ended (ms). Null before the first. */
  nextAt: number | null;
  /** A round today was stopped for pain. */
  painToday: boolean;
}

export function handsToday(sessions: SessionLog[], day: TimelineDay, date: LocalDate): HandsToday {
  const state = handState(sessions, date);
  const rounds = sessions.filter((s) => isRound(s) && s.date === date).sort((a, b) => a.startedAt - b.startedAt);
  const round = Math.min(rounds.length + 1, HAND_MAX_ROUNDS);
  const prescription = handsPrescription(state, sessions, day, round);
  const steps = handSteps(prescription, round);
  const last = rounds.at(-1);
  return {
    state,
    tomorrow: handState(sessions),
    rounds,
    prescription,
    steps,
    minutes: handMinutes(steps),
    nextAt: last ? last.finishedAt + HAND_GAP_MS : null,
    painToday: sessions.some((s) => isHandSession(s) && s.date === date && s.lines.some((l) => l.status === 'pain')),
  };
}
