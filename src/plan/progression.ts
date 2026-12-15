// Every progression line from PLAN_SPEC §7.4. Rule ids from the spec are in the comments.
import { ABS_LINES } from './abs';
import { gtgReps } from './gtg';
import { TEST_LINES } from './tests';
import type { ExerciseId, LineId } from './types';
import {
  dpNext,
  fixedLine,
  progressedOk,
  repeat,
  round5,
  seqLine,
  stagedLine,
  type LineDef,
  type SeqEntry,
  type StagedState,
} from '../engine/rules';
import type { EndedBy, Target } from '../engine/types';

// ---------- H1: handstand working sets (PCT + weekly TIME) ----------

export interface HandstandState {
  work: number;
  /** The max currently used as the 65% base. */
  baseMax: number;
  /** Week being accumulated for the weekly +5 s. */
  weekSeq: number | null;
  weekClean: boolean;
  weekHadSets: boolean;
  /** round5(65% of a new higher max), applied at the next week rollover [D30]. */
  pendingBase: number;
  lastEndedBy?: EndedBy;
}

const handstand: LineDef<HandstandState> = {
  id: 'handstand',
  progressive: true,
  init: (b) => ({
    work: round5(0.65 * b.handstand),
    baseMax: b.handstand,
    weekSeq: null,
    weekClean: true,
    weekHadSets: false,
    pendingBase: 0,
  }),
  // "+5 s per set per week while every set stays clean" [D29]; a new higher max never lowers the time [D30].
  beforeSession(s, ctx) {
    if (s.weekSeq === null) return { ...s, weekSeq: ctx.weekSeq };
    if (ctx.weekSeq <= s.weekSeq) return s;
    const inc = s.weekHadSets && s.weekClean ? 5 : 0;
    return {
      ...s,
      work: Math.max(s.work + inc, s.pendingBase),
      weekSeq: ctx.weekSeq,
      weekClean: true,
      weekHadSets: false,
      pendingBase: 0,
    };
  },
  target: (s, ctx) => ({ exercise: 'handstand', kind: 'hold', seconds: repeat(ctx.slotSets ?? 4, s.work), rateable: false }),
  advance(s, o) {
    if (!o.prescription.progresses) return s;
    return { ...s, weekHadSets: true, weekClean: s.weekClean && o.success };
  },
  // The Day 4 max and the test max reset the base (H1-max), and record what ended the hold [D31].
  observe(s, session) {
    const r = session.lines.find((l) => l.line === 'handstandMax' || l.line === 'testHandstand');
    if (!r || r.status === 'skipped' || r.sets.length === 0) return s;
    const max = Math.max(...r.sets.map((x) => x.seconds ?? 0));
    const next = { ...s, lastEndedBy: r.endedBy ?? s.lastEndedBy };
    if (max <= s.baseMax) return next;
    return { ...next, baseMax: max, pendingBase: Math.max(s.pendingBase, round5(0.65 * max)) };
  },
  scale80: (s) => ({ ...s, work: Math.max(5, round5(s.work * 0.8)) }),
  rebase: (s, r) => ({
    ...s,
    work: round5(0.65 * r.latest.handstand),
    baseMax: r.latest.handstand,
    pendingBase: 0,
    weekClean: true,
    weekHadSets: false,
  }),
};

// ---------- Total-reps lines: S2 [D21] ----------

export interface TotalState {
  lastSetsUsed?: number;
  /** One-session 80% restart total [D52]. */
  override?: number;
  /** Next-cycle multiplier [D56]. */
  scale: number;
}

function totalLine(id: LineId, exercise: ExerciseId, base: number): LineDef<TotalState> {
  const totalFor = (s: TotalState) => s.override ?? round5(base * s.scale);
  return {
    id,
    progressive: true,
    init: () => ({ scale: 1 }),
    target: (s) => ({ exercise, kind: 'total', total: { target: totalFor(s), topSet: false, lastSetsUsed: s.lastSetsUsed }, rateable: true }),
    advance(s, o) {
      if (!o.attempted || o.prescription.kind !== 'total') return s;
      const counts = o.prescription.progresses && o.result?.status === 'complete';
      return { ...s, override: undefined, lastSetsUsed: counts ? o.result!.sets.length : s.lastSetsUsed };
    },
    scale80: (s) => ({ ...s, override: round5(totalFor(s) * 0.8) }),
    rebase: (s, r) => ({ ...s, override: undefined, lastSetsUsed: undefined, scale: r.latest.hspu / r.week0.hspu }),
  };
}

// ---------- S3: HSPU Block 3, total 60 then 70, top sets in weeks 2, 4, 6 [D18] [D19] ----------

export interface HspuB3State extends TotalState {
  lastSixtyOk: boolean;
  at70: boolean;
}

const b3Base = (s: HspuB3State, blockWeek: number) => (s.at70 || (blockWeek >= 4 && s.lastSixtyOk) ? 70 : 60);

const hspuB3: LineDef<HspuB3State> = {
  id: 'hspuB3',
  progressive: true,
  init: () => ({ scale: 1, lastSixtyOk: false, at70: false }),
  target: (s, ctx) => ({
    exercise: 'hspu',
    kind: 'total',
    total: {
      target: s.override ?? round5(b3Base(s, ctx.blockWeek) * s.scale),
      topSet: [2, 4, 6].includes(ctx.blockWeek),
      lastSetsUsed: s.lastSetsUsed,
    },
    rateable: true,
  }),
  advance(s, o, ctx) {
    if (!o.attempted) return s;
    if (!o.prescription.progresses) return { ...s, override: undefined };
    const base = b3Base(s, ctx.blockWeek);
    return {
      ...s,
      override: undefined,
      lastSetsUsed: o.result?.status === 'complete' ? o.result.sets.length : s.lastSetsUsed,
      at70: s.at70 || base === 70,
      lastSixtyOk: base === 60 ? o.success : s.lastSixtyOk,
    };
  },
  scale80: (s) => ({ ...s, override: round5((s.at70 ? 70 : 60) * s.scale * 0.8) }),
  rebase: (s, r) => ({ ...s, override: undefined, lastSetsUsed: undefined, at70: false, lastSixtyOk: false, scale: r.latest.hspu / r.week0.hspu }),
};

// ---------- S1: HSPU Block 1 double progression, then a 6th set [D20] ----------

const hspuB1Base = stagedLine('hspuB1', [
  { exercise: 'hspu', rule: { type: 'dp', start: repeat(5, 6), top: 8, onTop: { addSet: 6, maxSets: 6 } } },
]);

// Next cycle: 5 x round(55% of max), top = start + 2 [D56].
const hspuB1: LineDef<StagedState & { top?: number }> = {
  ...hspuB1Base,
  advance(s, o, ctx) {
    if (s.top === undefined) return hspuB1Base.advance!(s, o, ctx);
    if (!progressedOk(o)) return s;
    const next = dpNext(s.reps!, s.top);
    if (next) return { ...s, reps: next };
    if (s.reps!.length < 6) return { ...s, reps: [...s.reps!, s.top - 2] };
    return { ...s, reached: true };
  },
  rebase(s, r) {
    const start = Math.max(1, Math.round(0.55 * r.latest.hspu));
    return { ...s, stage: 0, reps: repeat(5, start), top: start + 2, reached: false };
  },
};

// ---------- Easy HSPU on the easy push day: 3 x 40% of the latest max [P03] ----------

export interface EasyHspuState {
  /** Latest HSPU test (week 0 until the first test). */
  max: number;
}

const hspuEasy: LineDef<EasyHspuState> = {
  id: 'hspuEasy',
  progressive: false,
  init: (b) => ({ max: b.hspu }),
  target: (s) => ({
    exercise: 'hspu',
    kind: 'reps',
    name: 'HSPU, easy',
    reps: repeat(3, gtgReps(s.max)),
    note: `40% of your latest max (${s.max}). Smooth reps, far from failure`,
  }),
  observe(s, session) {
    const r = session.lines.find((l) => l.line === 'testHspu');
    if (!r || r.status === 'skipped') return s;
    const clean = r.sets.filter((x) => x.clean).reduce((a, x) => a + (x.reps ?? 0), 0);
    return clean > 0 ? { max: clean } : s;
  },
};

// ---------- N1: 90 degree push-up sequence ----------

// EMOM 6, 7, 8 singles, then every 2 min 4x2, 5x2, 3x3 [D15].
const P90: SeqEntry[] = [
  { kind: 'emom', sets: 6, reps: 1, intervalSec: 60 },
  { kind: 'emom', sets: 7, reps: 1, intervalSec: 60 },
  { kind: 'emom', sets: 8, reps: 1, intervalSec: 60 },
  { kind: 'emom', sets: 4, reps: 2, intervalSec: 120 },
  { kind: 'emom', sets: 5, reps: 2, intervalSec: 120 },
  { kind: 'emom', sets: 3, reps: 3, intervalSec: 120 },
];

const pushup90 = seqLine({ id: 'pushup90', exercise: 'pushup90', entry: (i) => P90[i] ?? null });

// ---------- Staged lines: P1–P4, PL, N2, A1, PP1, DP1 ----------

const plancheOneLeg = stagedLine('plancheOneLeg', [
  { exercise: 'plancheOneLeg', rule: { type: 'time', sets: 6, start: 3, cap: 5, bilateral: 'leg' } },
]);
const plancheAdvTuck = stagedLine('plancheAdvTuck', [
  { exercise: 'plancheAdvTuck', rule: { type: 'time', sets: 3, start: 8, cap: 12 } },
]);
const plancheHalfStraddle = stagedLine('plancheHalfStraddle', [
  { exercise: 'plancheHalfStraddle', rule: { type: 'time', sets: 3, start: 4, cap: 8 } },
]);
const plancheBandStraddle = stagedLine('plancheBandStraddle', [
  {
    exercise: 'plancheBandStraddle',
    rule: { type: 'time', sets: 3, start: 5, cap: 10, onTop: 'restart', restartNote: (n) => `Use a lighter band (band ${n + 1})` },
  },
]);
// PL: the second straight-arm planche day, now that the pull days are gone [P03].
const plancheLean = stagedLine('plancheLean', [
  {
    exercise: 'plancheLean',
    rule: { type: 'time', sets: 3, start: 20, cap: 30, step: 2, onTop: 'restart', restartNote: (n) => `Lean further than in round ${n}` },
  },
]);
const hold90 = stagedLine('hold90', [{ exercise: 'hold90', rule: { type: 'time', sets: 4, start: 5, cap: 10 } }]);
const archer = stagedLine('archer', [
  { exercise: 'archerHspu', rule: { type: 'dp', start: [2, 2, 2, 2], top: 4, perSide: true } },
]);
const pseudoPlanche = stagedLine('pseudoPlanche', [
  { exercise: 'pseudoPlanchePushup', rule: { type: 'dp', start: [8, 8, 8], top: 12 } },
]);
// DP1: bodyweight 3x12 → 3x15, then weighted 3x8 → 3x12 with the backpack [P03].
const dips = stagedLine('dips', [
  { exercise: 'dips', rule: { type: 'dp', start: [12, 12, 12], top: 15 }, next: 'top' },
  {
    exercise: 'dips',
    name: 'Weighted dips',
    note: 'Backpack (a dip belt is steadier)',
    rule: { type: 'dp', start: [8, 8, 8], top: 12, load: { start: 5, step: 'plate' }, onTop: 'addLoad' },
  },
]);

// ---------- Push balance: one-arm handstand, 70% of the session [Q04] ----------

// Straddle swings left and right, then swings with a short hand lift. Reps per side, rated for quality.
const oahsSwing = stagedLine(
  'oahsSwing',
  [
    {
      exercise: 'oahsSwing',
      note: 'One rep = over to one side and back. Slow; the light hand stays flat',
      rule: { type: 'dp', start: [5, 5, 5, 5], top: 8, perSide: true },
      next: 'top',
    },
    {
      exercise: 'oahsSwing',
      name: 'Straddle swing with hand lift',
      note: 'At each side, lift the light hand off for a moment',
      rule: { type: 'dp', start: [5, 5, 5, 5], top: 8, perSide: true },
    },
  ],
  { calibrate: true },
);

// One arm + 3 fingers, then 2, then 1. Six holds per arm, +2 s per clean session.
const oahsFinger = stagedLine(
  'oahsFinger',
  [
    { exercise: 'oahsFinger', rule: { type: 'time', sets: 6, start: 10, cap: 20, step: 2, bilateral: 'arm' }, next: 'top' },
    { exercise: 'oahsFinger', name: 'One arm + 2 fingers', rule: { type: 'time', sets: 6, start: 8, cap: 16, step: 2, bilateral: 'arm' }, next: 'top' },
    { exercise: 'oahsFinger', name: 'One arm + 1 finger', rule: { type: 'time', sets: 6, start: 6, cap: 14, step: 2, bilateral: 'arm' } },
  ],
  { calibrate: true },
);

export interface TriesState {
  /** Index into OAHS_TRY_SECONDS. */
  level: number;
}

/** How long a free one-arm try must last to count as a yes, in seconds [Q04]. */
export const OAHS_TRY_SECONDS = [2, 3, 5, 8, 10, 15, 20, 30];
export const OAHS_TRIES = 12;
/** Yes answers in one session that raise the bar to the next time. */
export const OAHS_TRIES_PASS = 8;

const oahsTries: LineDef<TriesState> = {
  id: 'oahsTries',
  progressive: true,
  init: () => ({ level: 0 }),
  target: (s) => {
    const sec = OAHS_TRY_SECONDS[s.level]!;
    return {
      exercise: 'oahs',
      kind: 'attempts',
      name: 'One-arm handstand tries',
      attempts: OAHS_TRIES,
      alternate: true,
      attemptQuestion: `Held ${sec} s?`,
      note: `Alternate arms. Yes = the free hand stayed off for ${sec} s. ${OAHS_TRIES_PASS} yes out of ${OAHS_TRIES} raises it`,
    };
  },
  advance(s, o) {
    if (!o.prescription.progresses || o.result?.status !== 'complete') return s;
    const yes = (o.result.attempts ?? []).filter(Boolean).length;
    return yes >= OAHS_TRIES_PASS && s.level < OAHS_TRY_SECONDS.length - 1 ? { level: s.level + 1 } : s;
  },
  scale80: (s) => ({ level: Math.max(0, s.level - 1) }),
};

// Three rounds of max weight shifts, left then right. Logged, no rule: the best one shows in Statistics.
const oahsShift = fixedLine('oahsShift', {
  exercise: 'oahsShift',
  kind: 'maxHold',
  bilateral: 'arm',
  attempts: 3,
  note: '3 rounds, left then right, each as long as you can',
});

// The two-arm max still drives the handstand line; then 3 long holds at 75% of the best max [Q05].
const handstandLong = fixedLine('handstandLong', (ctx): Target => {
  const hs = ctx.states.handstand as HandstandState;
  const sec = Math.max(10, round5(0.75 * hs.baseMax));
  return {
    exercise: 'handstand',
    kind: 'hold',
    name: 'Handstand, long holds',
    seconds: repeat(3, sec),
    cue: 'Long, quiet holds: 75% of your best max',
    note: `Best max so far: ${hs.baseMax} s`,
  };
});

// ---------- Push planche: full planche fresh, then the ladder down, then presses [Q06] ----------

const plancheFull = stagedLine('plancheFull', [
  { exercise: 'plancheFull', note: 'Fresh only. End each hold the moment the hips or arms give', rule: { type: 'time', sets: 3, start: 2, cap: 10, step: 1 } },
]);

const tuckPlanchePushup = stagedLine(
  'tuckPlanchePushup',
  [
    { exercise: 'tuckPlanchePushup', rule: { type: 'dp', start: [5, 5, 5, 5], top: 8 }, next: 'top' },
    { exercise: 'tuckPlanchePushup', name: 'Adv tuck planche push-ups', rule: { type: 'dp', start: [4, 4, 4, 4], top: 8 }, next: 'top' },
    { exercise: 'tuckPlanchePushup', name: 'Straddle planche push-ups', rule: { type: 'dp', start: [3, 3, 3, 3], top: 6 } },
  ],
  { calibrate: true },
);

// ---------- Fixed lines ----------

const plancheLight = fixedLine('plancheLight', (ctx): Target =>
  ctx.options.plancheLight === 'advTuck'
    ? { exercise: 'plancheLight', name: 'Planche, light: adv tuck', kind: 'hold', seconds: repeat(5, 3) }
    : { exercise: 'plancheLight', name: 'Planche, light: one-leg', kind: 'hold', seconds: repeat(5, 3), bilateral: 'leg' },
);

// A1-x: optional bent-arm set, logged as assisted, never counted [D17].
const archerAssisted = fixedLine('archerAssisted', (ctx) => {
  const a = ctx.prior.archer;
  if (!a?.reps) return null;
  return {
    exercise: 'archerHspu',
    kind: 'reps',
    name: 'Archer HSPU, bent arm (assisted)',
    reps: [Math.max(...a.reps)],
    perSide: true,
    note: 'Assisted volume. Never counted for progression',
  };
});

// ---------- Registry ----------

const LIST: LineDef[] = [
  handstand,
  fixedLine('handstandMax', { exercise: 'handstand', kind: 'maxHold', name: 'Handstand max attempt' }),
  fixedLine('handstandPractice', { exercise: 'handstandPractice', kind: 'practice', practiceMinutes: 10 }),
  fixedLine('practiceShort', { exercise: 'handstandPractice', kind: 'practice', practiceMinutes: 5, name: 'Easy handstand practice' }),
  fixedLine('chestToWall', { exercise: 'chestToWall', kind: 'hold', seconds: [60, 60] }),
  plancheOneLeg,
  plancheAdvTuck,
  plancheHalfStraddle,
  plancheBandStraddle,
  plancheLean,
  plancheLight,
  pushup90,
  hold90,
  fixedLine('negative90', { exercise: 'negative90', kind: 'reps', reps: [1, 1, 1], note: '5 s down' }),
  archer,
  archerAssisted,
  pseudoPlanche,
  oahsSwing,
  oahsTries,
  oahsFinger,
  oahsShift,
  handstandLong,
  plancheFull,
  tuckPlanchePushup,
  // Push conditioning (Day 7): light, fixed, never rated [Q07].
  fixedLine('dipsEasy', { exercise: 'dips', kind: 'reps', name: 'Dips, easy', reps: [10, 10, 10], note: 'Bodyweight, smooth, far from failure' }),
  fixedLine('pushupEasy', { exercise: 'pushup', kind: 'reps', reps: [15, 15, 15], note: 'Conditioning: 5 or more left in the tank' }),
  hspuB1,
  totalLine('hspuB2', 'hspu', 50),
  hspuB3,
  hspuEasy,
  dips,
  // Hand training [H02]: prescribed and progressed by engine/hands.ts from its own sessions, never in the week.
  fixedLine('knucklePushup', { exercise: 'knucklePushup', kind: 'amrap' }),
  fixedLine('fingerPushup', { exercise: 'fingerPushup', kind: 'amrap' }),
  ...ABS_LINES,
  ...TEST_LINES,
];

export const LINES = Object.fromEntries(LIST.map((l) => [l.id, l])) as Record<LineId, LineDef>;
