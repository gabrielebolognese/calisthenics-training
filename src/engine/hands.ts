// Hand training [H02–H04]: fingers and knuckles, every day, on top of the week. It is its own little
// session (key 'hands'): it never replaces, blocks or counts as the cycle day, and it progresses only
// from its own logs. Two exercises alternate, every set to max; the app asks the reps after each set
// and works out the rest from them.
import { EXERCISES } from '../plan/exercises';
import { CURRENT_PLAN } from '../plan/plans';
import type { LocalDate } from './dates';
import type { SessionPrescription } from './prescribe';
import { estimateSeconds, restFor, stepLabel, type RestRule, type Step } from './steps';
import type { LinePrescription, LineResult, SessionLog, TimelineDay } from './types';

export const HANDS_KEY = 'hands';

/** Knuckles first, then fingers, alternating set by set. */
export const HAND_LINES = ['knucklePushup', 'fingerPushup'] as const;
export type HandLine = (typeof HAND_LINES)[number];

/** Rest after each set: 30 s + 4 s per rep just done, between 40 and 75 s [H03]. */
export const HAND_REST: RestRule = { base: 30, perRep: 4, min: 40, max: 75 };

/** Sessions in a row that must meet the bar before the next step [H04]. */
export const HAND_STEP_SESSIONS = 2;
/** On the full version, a best set under this many reps this many sessions in a row sends it back to the knees. */
export const HAND_BACK_REPS = 2;

export interface HandLineState {
  /** On the knees (the easy version) or full push-ups. */
  knees: boolean;
  /** Sets to max: 2, then 3. */
  sets: number;
  /** Sessions in a row where every set reached the bar. */
  good: number;
  /** Full version: sessions in a row with a best set under HAND_BACK_REPS. */
  low: number;
  /** The last session's reps at this level: prefill and "last time". */
  last: number[];
}

export type HandState = Record<HandLine, HandLineState>;

export const HAND_START: HandLineState = { knees: true, sets: 2, good: 0, low: 0, last: [] };

/**
 * The reps every set must reach, two sessions in a row, for the next step [H04]:
 * knees 2 sets → 8 (then 3 sets), knees 3 sets → 12 (then full, 2 sets), full 2 sets → 5 (then 3 sets).
 * Full with 3 sets is the end of the ladder: reps keep climbing set by set.
 */
export function handBar(s: HandLineState): number | null {
  if (s.knees) return s.sets < 3 ? 8 : 12;
  return s.sets < 3 ? 5 : null;
}

/** One hand session's result for one exercise moves its state. Not done: nothing changes. */
export function advanceHand(s: HandLineState, r: LineResult | undefined): HandLineState {
  const reps = (r?.sets ?? []).map((x) => x.reps ?? 0);
  if (!reps.length) return s;
  // Logged at another level than the state's (an old rule, an edit): it can't judge this level.
  if (r?.knees !== undefined && r.knees !== s.knees) return s;
  const next: HandLineState = { ...s, last: reps };

  if (!s.knees && Math.max(...reps) < HAND_BACK_REPS) {
    const low = s.low + 1;
    return low >= HAND_STEP_SESSIONS ? { knees: true, sets: 3, good: 0, low: 0, last: [] } : { ...next, low, good: 0 };
  }
  next.low = 0;

  const bar = handBar(s);
  // Fewer sets than prescribed (finished early): it doesn't count either way.
  if (bar === null || reps.length < s.sets) return next;
  if (Math.min(...reps.slice(0, s.sets)) < bar) return { ...next, good: 0 };
  const good = s.good + 1;
  if (good < HAND_STEP_SESSIONS) return { ...next, good };
  if (s.sets < 3) return { ...next, sets: 3, good: 0 };
  return { knees: false, sets: 2, good: 0, low: 0, last: [] };
}

export const isHandSession = (s: SessionLog) => s.key === HANDS_KEY;

/** Replays every hand session in order. */
export function handState(sessions: SessionLog[]): HandState {
  const st: HandState = { knucklePushup: HAND_START, fingerPushup: HAND_START };
  for (const s of sessions.filter(isHandSession).sort((a, b) => a.startedAt - b.startedAt)) {
    for (const id of HAND_LINES) st[id] = advanceHand(st[id], s.lines.find((l) => l.line === id));
  }
  return st;
}

/** What has to happen for the next step, in words. */
export function handNext(s: HandLineState): string {
  const bar = handBar(s);
  if (bar === null) return 'Top of the ladder: every set to max, the reps keep climbing';
  const what = s.sets < 3 ? 'a third set' : 'full push-ups (2 sets)';
  return `Every set ${bar}+ on ${HAND_STEP_SESSIONS} days in a row: ${what}`;
}

export const handName = (id: HandLine, s: HandLineState) => `${EXERCISES[id].name}${s.knees ? ', on knees' : ''}`;

function handLine(id: HandLine, s: HandLineState): LinePrescription {
  const ex = EXERCISES[id];
  return {
    line: id,
    exercise: id,
    kind: 'amrap',
    name: handName(id, s),
    cue: `${s.knees ? 'On the knees. ' : ''}${ex.cue}. Every set to max, clean reps only`,
    note: handNext(s),
    amrapSets: s.sets,
    knees: s.knees,
    reps: s.last.length ? s.last : undefined,
    restSec: HAND_REST.min,
    restAfterSec: 0,
    askEffort: false,
    progresses: false,
  };
}

/** Today's hand session. Uses the current day only for the fields a prescription carries. */
export function handsPrescription(st: HandState, day: TimelineDay): SessionPrescription {
  return {
    key: HANDS_KEY,
    pos: day.pos,
    kind: day.kind,
    weekKind: day.weekKind,
    weekSeq: day.weekSeq,
    plan: CURRENT_PLAN,
    title: 'Hand training',
    warmup: [],
    lines: HAND_LINES.map((id) => handLine(id, st[id])),
    notes: [],
  };
}

/** Knuckles and fingers alternate set by set, with a rest worked out from each set's reps [H03]. */
export function handSteps(p: SessionPrescription): Step[] {
  const out: Step[] = [];
  const most = Math.max(...p.lines.map((l) => l.amrapSets ?? 1));
  for (let set = 0; set < most; set++) {
    p.lines.forEach((l, li) => {
      const sets = l.amrapSets ?? 1;
      if (set >= sets) return;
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
        sets,
        start: l.reps?.[set],
      });
    });
  }
  return out.map((s, i) => (s.kind === 'rest' ? { ...s, next: stepLabel(out[i + 1]!) } : s));
}

/** About how long: 25 s per set plus the rests. */
export function handMinutes(steps: Step[]): number {
  const sets = steps.filter((s) => s.kind === 'amrap').length;
  const rests = estimateSeconds(steps.filter((s) => s.kind === 'rest'));
  return Math.max(1, Math.round((sets * 25 + rests) / 60));
}

export interface HandsToday {
  state: HandState;
  prescription: SessionPrescription;
  steps: Step[];
  minutes: number;
  /** Hand sessions logged today. */
  done: SessionLog[];
}

export function handsToday(sessions: SessionLog[], day: TimelineDay, date: LocalDate): HandsToday {
  const state = handState(sessions);
  const prescription = handsPrescription(state, day);
  const steps = handSteps(prescription);
  return {
    state,
    prescription,
    steps,
    minutes: handMinutes(steps),
    done: sessions.filter((s) => isHandSession(s) && s.date === date),
  };
}
