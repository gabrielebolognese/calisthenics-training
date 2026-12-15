// The taekwondo engine [T02–T06]: everything the Taekwondo tab shows, computed from its logs like the
// calisthenics engine. The plan is month 1–6 × week 1–4 × day 1–7; a day waits until it's done (or
// skipped), and the next one can be started the same day. Numbers come from the plan month by month;
// the ball height is the one number the app moves, by the plan's own rule.
import { weekStrip, type WalkResult } from '../engine/cycle';
import { addDays, maxDate, minDate, type LocalDate } from '../engine/dates';
import { estimateSeconds } from '../engine/steps';
import type { SessionLog, TimelineDay } from '../engine/types';
import { gtgDay, isDeload, nextPos, plan, planWeek, START, type Pos } from './plan';
import { buildDay, buildGtg, fromPosition, GTG_PREFIX, keyOf, toPosition, type Built } from './steps';

export type TkdEvent =
  /** "Skip this session" [T03]. */
  | { type: 'skipDay'; at: number; key: string; date: LocalDate; trained: boolean }
  /** Settings → Plan position. */
  | { type: 'jump'; at: number; fromKey: string; to: Pos };

export interface TkdInput {
  sessions: SessionLog[];
  events: TkdEvent[];
}

export const isGtgSession = (s: SessionLog) => s.key.startsWith(GTG_PREFIX);
export const isDaySession = (s: SessionLog) => !isGtgSession(s);

// ---------- Which day is today ----------

/** Before the first session nothing is due "from" a date: Day 1 is up whenever you start. */
const ALWAYS = '0000-01-01';

const dayOf = (p: Pos): TimelineDay => {
  const deload = isDeload(p);
  return { key: keyOf(p), pos: toPosition(p), kind: deload ? 'deload' : 'training', weekKind: deload ? 'deloadTest' : 'loading', weekSeq: planWeek(p), plan: 4 };
};

const byAt = <T extends { at: number }>(a: T, b: T) => a.at - b.at;

export function tkdWalk(input: TkdInput, today: LocalDate): WalkResult {
  const sessions = new Map(input.sessions.filter(isDaySession).map((s) => [s.key, s]));
  const skips = input.events.filter((e) => e.type === 'skipDay').sort(byAt);
  const jumps = input.events.filter((e) => e.type === 'jump').sort(byAt);
  const used = new Set<TkdEvent>();
  const done: TimelineDay[] = [];
  let pos: Pos = START;
  let avail: LocalDate = ALWAYS;

  for (let guard = 0; guard < 10_000; guard++) {
    const key = keyOf(pos);
    const jump = jumps.find((e) => !used.has(e) && e.fromKey === key);
    if (jump) {
      used.add(jump);
      pos = jump.to;
      continue;
    }
    const day = dayOf(pos);
    const s = sessions.get(key);
    const skip = s ? undefined : skips.find((e) => !used.has(e) && e.key === key);
    if (s) {
      done.push({ ...day, date: s.date, session: s });
      avail = maxDate(avail, addDays(s.date, 1));
    } else if (skip) {
      used.add(skip);
      const date = skip.trained && avail !== ALWAYS ? minDate(avail, skip.date) : skip.date;
      done.push({ ...day, date, skip: { trained: skip.trained, at: skip.at } });
      avail = maxDate(avail, skip.date);
    } else {
      return { done, current: day, availableFrom: avail, status: today < avail ? 'doneToday' : 'due' };
    }
    const n = nextPos(pos);
    // After month 6, week 4, day 7: the plan is complete.
    if (!n) return { done, current: day, availableFrom: avail, status: 'cycleComplete' };
    pos = n;
  }
  throw new Error('Taekwondo walk did not terminate');
}

// ---------- The ball [T04] ----------

export const BALL_UP_AT = 8;
export const BALL_DOWN_UNDER = 5;
export const BALL_STEP = 5;

/** Next session's height: 8 or more of 10 raises it 5 cm, under 5 lowers it 5 cm. */
export const nextBall = (cm: number, touched: number) =>
  touched >= BALL_UP_AT ? cm + BALL_STEP : touched < BALL_DOWN_UNDER ? Math.max(0, cm - BALL_STEP) : cm;

export interface BallPoint {
  date: LocalDate;
  cm: number;
  touched: number;
}

export function ballHeights(sessions: SessionLog[]): { now: Record<string, number>; history: Record<string, BallPoint[]> } {
  const now: Record<string, number> = {};
  const history: Record<string, BallPoint[]> = {};
  for (const s of sessions.filter(isDaySession).sort((a, b) => a.startedAt - b.startedAt)) {
    for (const l of s.lines) {
      if (!l.ball) continue;
      now[l.line] = nextBall(l.ball.cm, l.ball.touched);
      (history[l.line] ??= []).push({ date: s.date, cm: l.ball.cm, touched: l.ball.touched });
    }
  }
  return { now, history };
}

// ---------- Tests ----------

export type TestKind = 'jump' | 'kick.L' | 'kick.R' | '540' | '720' | '720rot';

export interface TkdTestPoint {
  date: LocalDate;
  kind: TestKind;
  /** cm for jump and kick, landed (or full rotations) for 540 and 720. */
  value: number;
  /** Attempts made, for 540 and 720. */
  of?: number;
}

export const TEST_LABEL: Record<TestKind, string> = {
  jump: 'Max jump',
  'kick.L': 'Highest kick, left',
  'kick.R': 'Highest kick, right',
  '540': '540 landed',
  '720': '720 landed',
  '720rot': '720 full rotations',
};

export function extractTests(sessions: SessionLog[]): TkdTestPoint[] {
  const out: TkdTestPoint[] = [];
  for (const s of sessions.filter(isDaySession).sort((a, b) => a.startedAt - b.startedAt)) {
    for (const l of s.lines) {
      if (l.line === 'tkd.test-jump' && l.sets[0]) out.push({ date: s.date, kind: 'jump', value: l.sets[0].reps ?? 0 });
      if (l.line === 'tkd.test-kick') {
        for (const x of l.sets) if (x.side) out.push({ date: s.date, kind: `kick.${x.side}`, value: x.reps ?? 0 });
      }
      const tries = l.attempts ?? [];
      if (!tries.length) continue;
      const kind: TestKind | null = l.line === 'tkd.test-540' ? '540' : l.line === 'tkd.test-720' ? '720' : l.line === 'tkd.test-720-rotations' ? '720rot' : null;
      if (kind) out.push({ date: s.date, kind, value: tries.filter(Boolean).length, of: tries.length });
    }
  }
  return out;
}

/** The latest result of each cm test: the stepper starts there. */
export function lastTests(points: TkdTestPoint[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of points) if (p.kind === 'jump') out.jump = p.value;
  for (const p of points) if (p.kind === 'kick.L') out['kick.L'] = p.value;
  for (const p of points) if (p.kind === 'kick.R') out['kick.R'] = p.value;
  return out;
}

// ---------- GTG [T06] ----------

/** The plan: at least 1 hour between sets, none in the hour after the main session. */
export const GTG_GAP_MS = 3_600_000;
/** 6 to 8 sets a day: 6 is the goal, 8 the most (4 and 4 in a deload week). */
export const GTG_GOAL = 6;

export interface GtgSlotToday {
  index: number;
  time: string;
  letter: string;
  label: string;
}

export interface TkdGtgToday {
  slots: GtgSlotToday[];
  goal: number;
  /** GTG sets logged today, in order: the ticked boxes. */
  rounds: SessionLog[];
  /** The next set, when there is one. */
  next: (GtgSlotToday & Built) | null;
  /** Earliest start of the next set: 1 h after the last set, and 1 h after a main session today. */
  nextAt: number | null;
  /** Why it's too soon, when it is. */
  wait: 'gap' | 'session' | null;
  deload: boolean;
}

const LABELS = Object.fromEntries(plan.gtg.sets.map((s) => [s.letter, s.label]));

export function gtgToday(sessions: SessionLog[], current: Pos, date: LocalDate, now: number): TkdGtgToday {
  // The plan day trained today decides the slots, so finishing Day 1 doesn't switch to Day 2's column.
  const trained = sessions.filter((s) => isDaySession(s) && s.date === date).sort((a, b) => a.finishedAt - b.finishedAt).at(-1);
  const pos = trained ? fromPosition(dayOfKey(trained.key) ?? toPosition(current)) : current;
  const g = gtgDay(pos);
  const slots = g.slots.map((s) => ({ ...s, label: LABELS[s.letter] ?? '' }));
  const rounds = sessions
    .filter((s) => isGtgSession(s) && s.date === date && s.lines.some((l) => l.sets.length > 0))
    .sort((a, b) => a.startedAt - b.startedAt);
  const slot = slots[rounds.length];
  const gapAt = rounds.length ? rounds.at(-1)!.finishedAt + GTG_GAP_MS : null;
  const sessionAt = trained ? trained.finishedAt + GTG_GAP_MS : null;
  const nextAt = gapAt === null && sessionAt === null ? null : Math.max(gapAt ?? 0, sessionAt ?? 0);
  return {
    slots,
    goal: Math.min(GTG_GOAL, slots.length),
    rounds,
    next: slot ? { ...slot, ...buildGtg(pos, slot.letter, slot.time) } : null,
    nextAt,
    wait: nextAt !== null && now < nextAt ? (sessionAt !== null && nextAt === sessionAt ? 'session' : 'gap') : null,
    deload: g.deload,
  };
}

/** "c2-w6-d3" back to its position. */
export function dayOfKey(key: string) {
  const m = /^c(\d+)-w(\d+)-d(\d+)$/.exec(key);
  return m ? { cycle: Number(m[1]), week: Number(m[2]), day: Number(m[3]) } : null;
}

// ---------- Today ----------

export interface TkdToday {
  date: LocalDate;
  walk: WalkResult;
  strip: ReturnType<typeof weekStrip>;
  /** Today's session (or the next one): prescription and steps. */
  built: Built;
  minutes: number;
  ball: Record<string, number>;
  tests: TkdTestPoint[];
  gtg: TkdGtgToday;
  pos: Pos;
}

export function computeTkdToday(input: TkdInput, now: number, date: LocalDate): TkdToday {
  const walk = tkdWalk(input, date);
  const pos = fromPosition(walk.current.pos);
  const ball = ballHeights(input.sessions).now;
  const tests = extractTests(input.sessions);
  const built = buildDay(pos, { ball, lastTest: lastTests(tests) });
  return {
    date,
    walk,
    strip: weekStrip(walk),
    built,
    minutes: Math.round(estimateSeconds(built.steps) / 60),
    ball,
    tests,
    gtg: gtgToday(input.sessions, pos, date, now),
    pos,
  };
}

/** The day a logged session was, rebuilt from the plan (for names in Logs and the summary). */
export function builtFor(s: SessionLog, ball: Record<string, number> = {}): Built | null {
  const g = /^gtg\.([A-Z])\.(\d+)$/.exec(s.key);
  if (g) return buildGtg({ month: Number(g[2]), week: 1, day: 1 }, g[1]!, '');
  const q = dayOfKey(s.key);
  return q ? buildDay(fromPosition(q), { ball }) : null;
}
