import { blockOf, blockWeekOf, isTestKind, type DayKind, type WeekKind } from '../plan/blocks';
import { EXERCISES, STANDARDS } from '../plan/exercises';
import { CURRENT_PLAN, PLANS, type PlanVersion } from '../plan/plans';
import { LINES } from '../plan/progression';
import type { PlanDef, Slot, SlotCtx, TestDayKind } from '../plan/slots';
import { TEST_NOTES } from '../plan/tests';
import type { LineId } from '../plan/types';
import { ABS_WARMUP, WARMUP, type WarmupItem } from '../plan/warmup';
import { deloadLine, plancheCut } from './deload';
import { deriveFacts } from './facts';
import type { LineCtx, SessionOptions, StateMap } from './rules';
import type { CheckIn, EngineInput, LinePrescription, Position, Target, TargetKind, TimelineDay } from './types';

export interface SessionPrescription {
  key: string;
  pos: Position;
  kind: DayKind;
  weekKind: WeekKind;
  weekSeq: number;
  /** The plan this session follows; stored on the session log [Q12]. */
  plan: PlanVersion;
  title: string;
  /** Warm-up items: the 10 min push warm-up, the 5 min abs warm-up, or none. */
  warmup: WarmupItem[];
  lines: LinePrescription[];
  notes: string[];
}

type PlanInput = Pick<EngineInput, 'settings' | 'baselines' | 'checkins'>;

export function makeCtx(day: TimelineDay, states: StateMap, input: PlanInput, options: SessionOptions = {}): LineCtx {
  return {
    pos: day.pos,
    block: blockOf(day.pos.week),
    blockWeek: blockWeekOf(day.pos.week),
    dayKind: day.kind,
    weekSeq: day.weekSeq,
    settings: input.settings,
    baselines: input.baselines,
    states,
    prior: {},
    options,
  };
}

/** Lets lines react to the session's week before anything is prescribed (handstand weekly +5 s). */
export function runBeforeSession(states: StateMap, day: TimelineDay, input: PlanInput): StateMap {
  const ctx = makeCtx(day, states, input);
  const next = { ...states };
  for (const def of Object.values(LINES)) {
    if (def.beforeSession) next[def.id] = def.beforeSession(next[def.id], ctx);
  }
  return next;
}

export const planchePainActive = (checkins: CheckIn[], weekSeq: number) =>
  checkins.some((c) => c.planchePain && weekSeq > c.weekSeq && weekSeq <= c.weekSeq + 2);

const PROGRESS_KINDS: TargetKind[] = ['reps', 'hold', 'emom', 'total', 'attempts'];

export function dayTitle(kind: DayKind, day: number, plan: PlanVersion = CURRENT_PLAN): string {
  const p = PLANS[plan];
  if (kind === 'off') return p.days[day]!.name;
  if (isTestKind(kind)) return p.tests[kind as TestDayKind]?.name ?? 'Test day';
  const t = p.days[day]!;
  const title = `${t.name} (${t.focus})`;
  return kind === 'deload' ? `${t.name} · deload` : title;
}

function slotsFor(p: PlanDef, kind: DayKind, day: number): Slot[] {
  if (kind === 'off') return [];
  if (isTestKind(kind)) return p.tests[kind as TestDayKind]?.slots ?? [];
  return p.days[day]!.slots;
}

function toPrescription(id: LineId, t: Target, slot: Slot, dayKind: DayKind, plan: PlanDef = PLANS[CURRENT_PLAN]): LinePrescription {
  const ex = EXERCISES[t.exercise];
  const def = LINES[id];
  const counts = dayKind === 'training' || slot.keepInDeload === true;
  const progresses = def.progressive && PROGRESS_KINDS.includes(t.kind) && counts;
  return {
    ...t,
    line: id,
    name: t.name ?? ex.name,
    // A working-set cue ("~65% of your max") is wrong on a max attempt: show the standard that ends it.
    cue: t.kind === 'maxHold' ? `Max effort. ${STANDARDS[ex.standard]}` : t.kind === 'amrap' ? `Max clean reps. ${STANDARDS[ex.standard]}` : (t.cue ?? ex.cue),
    rir: plan.rirOverrides[id] ?? slot.rir,
    restSec: slot.rest,
    restAfterSec: slot.restAfter ?? slot.rest,
    askEffort: progresses && !!t.rateable,
    progresses,
    isTest: t.kind === 'maxHold' || t.kind === 'amrap' || id.startsWith('test'),
    askEndedBy: slot.askEndedBy,
    endOnNotClean: id === 'pushup90',
    notCleanLabel: ex.notCleanLabel,
  };
}

/** Day 3's optional easy handstand practice as a one-line session, logged as 'extra' [D63]. */
export function extraPracticePrescription(day: TimelineDay, states: StateMap, input: PlanInput): SessionPrescription {
  const t = LINES.practiceShort.target(states.practiceShort, makeCtx(day, states, input))!;
  const line = toPrescription('practiceShort', t, { line: 'practiceShort', rest: 0 }, 'training');
  return {
    key: 'extra',
    pos: day.pos,
    kind: day.kind,
    weekKind: day.weekKind,
    weekSeq: day.weekSeq,
    plan: CURRENT_PLAN,
    title: 'Easy handstand practice',
    warmup: [],
    lines: [{ ...line, restAfterSec: 0, progresses: false, askEffort: false }],
    notes: [],
  };
}

export function prescribeDay(
  day: TimelineDay,
  states: StateMap,
  input: PlanInput,
  options: SessionOptions = {},
): SessionPrescription {
  const plan = PLANS[day.plan];
  const ctx = makeCtx(day, states, input, options);
  const slotCtx: SlotCtx = { block: ctx.block, blockWeek: ctx.blockWeek, settings: input.settings, facts: deriveFacts(states) };
  const deload = day.kind === 'deload';
  const pain = planchePainActive(input.checkins, day.weekSeq);
  const lines: LinePrescription[] = [];

  for (const slot of slotsFor(plan, day.kind, day.pos.day)) {
    if (slot.when && !slot.when(slotCtx)) continue;
    const id = typeof slot.line === 'function' ? slot.line(slotCtx) : slot.line;
    const t = LINES[id].target(states[id], { ...ctx, slotSets: slot.sets });
    if (!t) continue;
    ctx.prior[id] = t;
    let p: LinePrescription | null = toPrescription(id, t, slot, day.kind, plan);
    if (deload && !slot.keepInDeload) p = slot.maxAttempt ? null : deloadLine(p);
    if (p && pain && slot.planche) p = plancheCut(p);
    if (p) lines.push(p);
  }
  if (lines.length) lines[lines.length - 1] = { ...lines[lines.length - 1]!, restAfterSec: 0 };

  const notes: string[] = [];
  if (day.kind.startsWith('test')) notes.push(...TEST_NOTES);
  if (deload) {
    notes.push(
      day.plan >= 4
        ? 'Deload: same exercises, half the sets, RIR 4, no max attempts.'
        : 'Deload: same exercises, half the sets, RIR 4, no max attempts. Handstand practice and L-sits as normal.',
    );
  }
  const template = day.kind === 'off' ? null : plan.days[day.pos.day];
  if (template?.level === 'abs' && lines.length) notes.push('Last set of every exercise to failure (dragon flags: one rep short). You should feel this tomorrow.');
  if (pain && lines.some((l) => l.note?.includes('pain rule'))) notes.push('Planche pain rule active: planche volume cut by 50%.');

  return {
    key: day.key,
    pos: day.pos,
    kind: day.kind,
    weekKind: day.weekKind,
    weekSeq: day.weekSeq,
    plan: day.plan,
    title: dayTitle(day.kind, day.pos.day, day.plan),
    warmup: lines.length === 0 ? [] : template?.level === 'abs' ? ABS_WARMUP : WARMUP,
    lines,
    notes,
  };
}
