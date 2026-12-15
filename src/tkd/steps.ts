// Turns a taekwondo plan day into this app's session: line prescriptions and the steps the shared
// player runs [T02]. Moved here from the Taekwondo Timer (src/lib/steps.ts), where it built the old
// runner's steps. The plan's rules it encoded stay: each exercise's rest from the plan (jumps and
// strength 2 min, tricks 90 s, flexibility 30 s), the longer of two rests between exercises, a side
// switch, PNF phases back to back, supersets, shuffled moving-ball rounds. What changed is the
// format: reps, holds, EMOMs, attempts and tests are the calisthenics player's own steps.
import type { SessionPrescription } from '../engine/prescribe';
import { SWITCH_REST, stepLabel, type Step } from '../engine/steps';
import type { LinePrescription, Position, Side } from '../engine/types';
import type { TkdId } from '../plan/types';
import type { WarmupItem } from '../plan/warmup';
import { baseName } from './movements';
import { getDay, gtgSet, isDeload, planWeek, type Pos } from './plan';
import type { CircuitItem, Exercise, GtgPart, WarmupItem as PlanWarmupItem } from './types';

/** Sessions follow the calisthenics plan version only for type's sake; taekwondo has its own plan [T02]. */
const PLAN_STAMP = 4 as const;

/** Between a max-test attempt on the left and the right. */
export const TEST_SWITCH = 30;

// ---------- Ids and names ----------

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** One id per exercise across months: "Weighted pistol, more weight" and "Weighted pistol" are one line. */
export const lineId = (name: string): TkdId => `tkd.${slug(baseName(name).replace(/\s+at (hip|chest) height$/i, ''))}`;

/** Exercises with a ball whose height the app moves [T04]. EMOMs show it but don't ask. */
export const isBallExercise = (name: string) => /\bball\b/i.test(name) && !/^emom/i.test(name);

/** The name without its bracketed how-to, which becomes the cue. */
const shortName = (name: string) => name.replace(/\s*\([^)]*\)/g, '').trim();
const bracket = (name: string) => /\(([^)]*)\)/.exec(name)?.[1];

const CAT_CUE: Record<Exercise['cat'], string> = {
  jump: 'Max height every rep, fully rested',
  strength: 'Controlled, full range',
  trick: 'Full quality every rep. Film the set',
  flex: 'Relax into it and breathe',
  contrast: 'Push hard, then jump at once',
};

export const keyOf = (p: Pos) => `c${p.month}-w${planWeek(p)}-d${p.day}`;
export const toPosition = (p: Pos): Position => ({ cycle: p.month, week: planWeek(p), day: p.day });
export const fromPosition = (q: Position): Pos => ({ month: q.cycle, week: q.week - (q.cycle - 1) * 4, day: q.day });

// ---------- Warm-up ----------

/** Rep items get a time so the guided warm-up flows; "Next item" moves on whenever you're done. */
function warmupItems(items: PlanWarmupItem[]): WarmupItem[] {
  return items.map((w) => {
    if (w.sec) return { name: w.name, seconds: w.sec };
    const what = `${w.sets ? `${w.sets}×` : ''}${w.reps ?? ''}${w.unit ? ` ${w.unit}` : ''}${w.perSide ? ' per side' : ''}`.trim();
    const reps = (w.sets ?? 1) * (w.reps ?? 10) * (w.perSide ? 2 : 1) * (w.unit === 'per direction' ? 2 : 1);
    const seconds = Math.min(120, Math.max(30, Math.round((reps * 2) / 15) * 15));
    return { name: what ? `${w.name} ${what}` : w.name, seconds };
  });
}

// ---------- One day ----------

export interface BuildCtx {
  /** Ball height per ball exercise, cm [T04]. */
  ball: Record<string, number>;
  /** Last test results, to prefill the stepper (cm). */
  lastTest?: Record<string, number>;
  /** Shuffles the moving-ball kicks; Math.random unless a test passes its own. */
  rng?: () => number;
}

export interface Built {
  prescription: SessionPrescription;
  steps: Step[];
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const repeat = (n: number, v: number) => Array.from({ length: n }, () => v);

function repUnit(unit: string, perSide: boolean, reps: number, target?: string): string {
  if (unit === 'per kick') return perSide ? 'per kick, per side' : 'per kick';
  if (unit === 'per direction') return perSide ? 'per direction, per leg' : 'per direction';
  if (unit === 'sprint') return target ? `sprint, ${target}` : 'sprint';
  if (unit === 'reps' || !unit) return perSide ? 'per side' : reps === 1 ? 'rep' : 'reps';
  return perSide ? `${unit}, per side` : unit;
}

const sideLabel = (side: Side) => (side === 'L' ? 'LEFT SIDE' : 'RIGHT SIDE');

class DayBuilder {
  lines: LinePrescription[] = [];
  steps: Step[] = [];
  constructor(private c: BuildCtx) {}

  private line(p: Omit<LinePrescription, 'restAfterSec' | 'askEffort' | 'progresses'>): number {
    this.lines.push({ ...p, restAfterSec: 0, askEffort: false, progresses: false });
    return this.lines.length - 1;
  }

  private base(li: number) {
    const l = this.lines[li]!;
    return { lineIndex: li, line: l.line, name: l.name, cue: l.cue, standard: 'tkd' as const, note: l.note };
  }

  private rest(seconds: number, reason: 'set' | 'switch' | 'exercise' = 'set') {
    if (seconds > 0) this.steps.push({ kind: 'rest', seconds, reason, next: '' });
  }

  private reps(li: number, reps: number, perSide: boolean, unit: string, set: number, sets: number) {
    this.steps.push({
      ...this.base(li),
      kind: 'reps',
      reps,
      perSide,
      set,
      sets,
      askEffort: false,
      askBarHeight: false,
      endOnNotClean: false,
      unit,
      stopRule: true,
    });
  }

  private hold(li: number, seconds: number, set: number, sets: number, side?: Side, extra: { chain?: boolean; phase?: string } = {}) {
    this.steps.push({ ...this.base(li), kind: 'hold', seconds, set, sets, side, sideLabel: side ? sideLabel(side) : undefined, askEffort: false, ...extra });
  }

  /** Left, a short switch, right; or one hold. */
  private holdSides(li: number, seconds: number, set: number, sets: number, perSide: boolean) {
    if (!perSide) return this.hold(li, seconds, set, sets);
    this.hold(li, seconds, set, sets, 'L');
    this.rest(SWITCH_REST, 'switch');
    this.hold(li, seconds, set, sets, 'R');
  }

  /** The ball question goes on the line's last step, so it's asked once, at the end [T04]. */
  private askBall(li: number, id: TkdId) {
    const last = [...this.steps].reverse().find((s) => s.kind !== 'rest' && s.kind !== 'warmup' && s.lineIndex === li);
    if (last && (last.kind === 'reps' || last.kind === 'attempts')) last.askBall = { cm: this.c.ball[id] };
  }

  private ballNote(id: TkdId): string {
    const cm = this.c.ball[id];
    return cm !== undefined ? `Ball at ${cm} cm` : 'Set the ball where you touch it 8 times out of 10';
  }

  exercise(ex: Exercise) {
    const id = lineId(ex.name);
    const ball = isBallExercise(ex.name);
    const cue = bracket(ex.name) ? cap(bracket(ex.name)!) : CAT_CUE[ex.cat];
    const notes = (...xs: (string | undefined)[]) => xs.filter(Boolean).join('. ') || undefined;
    const common = { name: shortName(ex.name), cue, restSec: ex.restSec, display: ex.do };

    switch (ex.kind) {
      case 'sets': {
        if (ex.parts?.length) {
          // Superset: the parts alternate set by set (calf raise, tibialis raise, calf raise...).
          const lis = ex.parts.map((part) =>
            this.line({ ...common, line: lineId(part), exercise: lineId(part), name: part, kind: 'reps', reps: repeat(ex.sets, ex.reps), perSide: ex.perSide, display: `${ex.sets}×${ex.reps}`, note: notes(ex.note) }),
          );
          for (let s = 0; s < ex.sets; s++) {
            lis.forEach((li, k) => {
              if (k > 0) this.rest(SWITCH_REST, 'switch');
              this.reps(li, ex.reps, ex.perSide, repUnit(ex.unit, ex.perSide, ex.reps, ex.target), s, ex.sets);
            });
            if (s < ex.sets - 1) this.rest(ex.restSec);
          }
          return;
        }
        const li = this.line({ ...common, line: id, exercise: id, kind: 'reps', reps: repeat(ex.sets, ex.reps), perSide: ex.perSide, note: notes(ex.note, ball ? this.ballNote(id) : undefined) });
        for (let s = 0; s < ex.sets; s++) {
          this.reps(li, ex.reps, ex.perSide, repUnit(ex.unit, ex.perSide, ex.reps, ex.target), s, ex.sets);
          if (s < ex.sets - 1) this.rest(ex.restSec);
        }
        if (ex.finalHoldSec) {
          this.rest(SWITCH_REST, 'switch');
          this.hold(li, ex.finalHoldSec, ex.sets, ex.sets + 1, undefined, { phase: 'Final hold' });
        }
        if (ball) this.askBall(li, id);
        return;
      }
      case 'hold': {
        const li = this.line({ ...common, line: id, exercise: id, kind: 'hold', seconds: repeat(ex.sets, ex.sec), bilateral: ex.perSide ? 'side' : undefined, note: notes(ex.note) });
        for (let s = 0; s < ex.sets; s++) {
          this.holdSides(li, ex.sec, s, ex.sets, ex.perSide);
          if (s < ex.sets - 1) this.rest(ex.restSec);
        }
        return;
      }
      case 'pnf': {
        // Each round: the phases run back to back (hold, push, deeper), left then right when per side.
        const li = this.line({
          ...common,
          line: id,
          exercise: id,
          kind: 'hold',
          seconds: ex.phases.map((p) => p.sec),
          bilateral: ex.perSide ? 'side' : undefined,
          note: notes(ex.note, ex.phases.map((p) => `${p.label} ${p.sec} s`).join(', then ')),
        });
        for (let r = 0; r < ex.rounds; r++) {
          const sides: (Side | undefined)[] = ex.perSide ? ['L', 'R'] : [undefined];
          sides.forEach((side, k) => {
            if (k > 0) this.rest(SWITCH_REST, 'switch');
            ex.phases.forEach((ph, j) => this.hold(li, ph.sec, r, ex.rounds, side, { chain: j > 0, phase: ph.label }));
          });
          if (r < ex.rounds - 1) this.rest(ex.restSec);
        }
        return;
      }
      case 'circuit': {
        // Hip block: every item once per set, back to back, then the rest [T02].
        const item = (it: CircuitItem): LinePrescription['name'] => (it.desc ? it.desc : cap(it.name));
        const lis = ex.items.map((it) => {
          const iid: TkdId = `${id}-${slug(it.name)}`;
          return this.line({
            ...common,
            line: iid,
            exercise: iid,
            name: item(it),
            cue: `${shortName(ex.name)}, set by set`,
            kind: it.sec ? 'hold' : 'reps',
            ...(it.sec ? { seconds: repeat(ex.sets, it.sec), bilateral: it.perSide ? ('side' as const) : undefined } : { reps: repeat(ex.sets, it.reps ?? 0), perSide: it.perSide }),
            display: `${ex.sets}×${it.sec ? `${it.sec} s` : it.reps}${it.perSide ? ' per side' : ''}`,
            note: notes(it.note),
          });
        });
        for (let s = 0; s < ex.sets; s++) {
          ex.items.forEach((it, k) => {
            if (k > 0) this.rest(SWITCH_REST, 'switch');
            const li = lis[k]!;
            if (it.sec) this.holdSides(li, it.sec, s, ex.sets, it.perSide);
            else this.reps(li, it.reps ?? 0, it.perSide, repUnit('reps', it.perSide, it.reps ?? 0), s, ex.sets);
          });
          if (s < ex.sets - 1) this.rest(ex.restSec);
        }
        return;
      }
      case 'rounds': {
        // Moving ball: every round is the kicks in a new random order; Yes when they all touched.
        const li = this.line({ ...common, line: id, exercise: id, kind: 'attempts', attempts: ex.rounds, note: notes(this.ballNote(id), 'Each round: every kick once, in the order shown') });
        const rng = this.c.rng ?? Math.random;
        this.steps.push({
          ...this.base(li),
          kind: 'attempts',
          count: ex.rounds,
          restBetween: ex.restSec,
          alternate: false,
          question: 'Touched the ball?',
          labels: Array.from({ length: ex.rounds }, () => shuffle(ex.options, rng).join(' → ')),
          stopRule: true,
        });
        this.askBall(li, id);
        return;
      }
      case 'emom': {
        const li = this.line({ ...common, line: id, exercise: id, kind: 'emom', emom: { rounds: ex.minutes, reps: 1, intervalSec: 60 }, note: notes(`${cap(ex.perMinute)} per minute`) });
        this.steps.push({ ...this.base(li), kind: 'emom', rounds: ex.minutes, reps: 1, intervalSec: 60, askEffort: false, endOnNotClean: false, cues: ex.cues });
        return;
      }
      case 'test': {
        const tid: TkdId = ex.log === 'rotations' ? `tkd.test-${ex.test}-rotations` : `tkd.test-${ex.test}`;
        if (ex.log === 'best') {
          const li = this.line({ ...common, line: tid, exercise: tid, kind: 'amrap', cue: `${ex.do}. ${cue}`, side: undefined });
          const sides: (Side | undefined)[] = ex.perSide ? ['L', 'R'] : [undefined];
          sides.forEach((side, k) => {
            if (k > 0) this.rest(TEST_SWITCH, 'switch');
            const start = this.c.lastTest?.[side ? `${ex.test}.${side}` : ex.test];
            this.steps.push({ ...this.base(li), kind: 'amrap', side, sideLabel: side ? sideLabel(side) : undefined, unit: 'cm', ...(start !== undefined ? { start } : {}) });
          });
          return;
        }
        const li = this.line({ ...common, line: tid, exercise: tid, kind: 'attempts', attempts: ex.attempts });
        this.steps.push({
          ...this.base(li),
          kind: 'attempts',
          count: ex.attempts,
          restBetween: ex.restSec,
          alternate: false,
          question: ex.log === 'rotations' ? 'Full rotation?' : 'Landed?',
        });
        return;
      }
      case 'timed': {
        const li = this.line({ ...common, line: id, exercise: id, kind: 'practice', practiceMinutes: Math.round(ex.sec / 60) });
        this.steps.push({ ...this.base(li), kind: 'practice', minutes: Math.round(ex.sec / 60) });
        return;
      }
      case 'contrast': {
        // Not in the current plan; kept so a plan edit that adds one still runs: push, then jumps.
        const li = this.line({ ...common, line: id, exercise: id, kind: 'reps', reps: repeat(ex.rounds, ex.jumps) });
        for (let r = 0; r < ex.rounds; r++) {
          this.hold(li, ex.pushSec, r, ex.rounds, undefined, { phase: 'Push' });
          this.reps(li, ex.jumps, false, 'jumps', r, ex.rounds);
          if (r < ex.rounds - 1) this.rest(ex.restSec);
        }
        return;
      }
    }
  }
}

const withNext = (steps: Step[]): Step[] => steps.map((s, i) => (s.kind === 'rest' ? { ...s, next: steps[i + 1] ? stepLabel(steps[i + 1]!) : '' } : s));

/** A plan day as a session: what Today lists and what START runs. */
export function buildDay(pos: Pos, c: BuildCtx): Built {
  const d = getDay(pos);
  const deload = isDeload(pos);
  const b = new DayBuilder(c);
  if (d.warmup) b.steps.push({ kind: 'warmup', items: warmupItems(d.warmup.items) });
  d.exercises.forEach((ex, i) => {
    const first = b.lines.length;
    b.exercise(ex);
    const next = d.exercises[i + 1];
    const restAfter = next ? Math.max(ex.restSec, next.restSec) : 0;
    if (next && restAfter > 0) b.steps.push({ kind: 'rest', seconds: restAfter, reason: 'exercise', next: '' });
    if (b.lines.length > first) b.lines[b.lines.length - 1] = { ...b.lines[b.lines.length - 1]!, restAfterSec: restAfter };
  });

  const notes = [...d.notes];
  if (deload) notes.push('Deload week: half the sets, same effort.');
  if (d.exercises.some((e) => e.cat === 'jump' || e.cat === 'trick')) {
    notes.push('Stop rule: 3 reps in a row under 90% of your session best and that exercise is done for the day (menu ⋯ → Finish this exercise).');
  }
  return {
    prescription: {
      key: keyOf(pos),
      pos: toPosition(pos),
      kind: deload ? 'deload' : 'training',
      weekKind: deload ? 'deloadTest' : 'loading',
      weekSeq: planWeek(pos),
      plan: PLAN_STAMP,
      title: d.title,
      warmup: d.warmup ? warmupItems(d.warmup.items) : [],
      lines: b.lines,
      notes,
    },
    steps: withNext(b.steps),
  };
}

// ---------- GTG ----------

export const GTG_PREFIX = 'gtg.';
export const gtgKey = (letter: string, month: number) => `${GTG_PREFIX}${letter}.${month}`;
export const parseGtgKey = (key: string): { letter: string; month: number } | null => {
  const m = /^gtg\.([A-Z])\.(\d+)$/.exec(key);
  return m ? { letter: m[1]!, month: Number(m[2]) } : null;
};

/** One GTG set (A front, B side, C kicks, D spins), as this month's version prescribes it [T06]. */
export function buildGtg(pos: Pos, letter: string, label: string): Built {
  const { set, version } = gtgSet(letter, pos.month);
  const b = new GtgBuilder();
  version.parts.forEach((part, k) => {
    if (k > 0) b.steps.push({ kind: 'rest', seconds: SWITCH_REST, reason: 'switch', next: '' });
    b.part(part);
  });
  return {
    prescription: {
      key: gtgKey(letter, pos.month),
      pos: toPosition(pos),
      kind: 'training',
      weekKind: 'loading',
      weekSeq: planWeek(pos),
      plan: PLAN_STAMP,
      title: `GTG ${letter}: ${set.label}${label ? ` · ${label}` : ''}`,
      warmup: [],
      lines: b.lines,
      notes: ['Effort 50 to 70%. Never to failure, never a max stretch.'],
    },
    steps: withNext(b.steps),
  };
}

class GtgBuilder {
  lines: LinePrescription[] = [];
  steps: Step[] = [];
  part(p: GtgPart) {
    const id = lineId(p.name);
    const li = this.lines.length;
    const name = cap(p.name);
    const cue = p.note ? cap(p.note) : 'Easy and smooth, 50 to 70%';
    const base = { lineIndex: li, line: id, name, cue, standard: 'tkd' as const };
    if (p.sec) {
      this.lines.push({ line: id, exercise: id, name, cue, kind: 'hold', seconds: [p.sec], bilateral: p.perSide ? 'side' : undefined, display: `${p.sec} s${p.perSide ? ' per side' : ''}`, restSec: 0, restAfterSec: 0, askEffort: false, progresses: false });
      const sides: (Side | undefined)[] = p.perSide ? ['L', 'R'] : [undefined];
      sides.forEach((side, k) => {
        if (k > 0) this.steps.push({ kind: 'rest', seconds: SWITCH_REST, reason: 'switch', next: '' });
        this.steps.push({ ...base, kind: 'hold', seconds: p.sec!, set: 0, sets: 1, side, sideLabel: side ? sideLabel(side) : undefined, askEffort: false });
      });
      return;
    }
    const reps = p.reps ?? 5;
    this.lines.push({ line: id, exercise: id, name, cue, kind: 'reps', reps: [reps], perSide: p.perSide, display: `${reps}${p.perSide ? ' per side' : ''}`, restSec: 0, restAfterSec: 0, askEffort: false, progresses: false });
    this.steps.push({ ...base, kind: 'reps', reps, perSide: p.perSide, set: 0, sets: 1, askEffort: false, askBarHeight: false, endOnNotClean: false, unit: p.perSide ? 'per side' : 'reps' });
  }
}
