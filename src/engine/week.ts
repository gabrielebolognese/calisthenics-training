// The whole current week at a glance, for the PC view [P12]: done days show what they prescribed,
// today shows today's numbers, and later days show their numbers as of today.
import { isTestKind } from '../plan/blocks';
import { legacyTitle, lineLabel } from '../plan/legacy';
import { CURRENT_PLAN, dayKindFor, isOldDay, planDay, type PlanVersion } from '../plan/plans';
import type { DayLevel } from '../plan/slots';
import { posKey } from './cycle';
import { describeTarget } from './describe';
import type { Today } from './index';
import { prescribeDay, runBeforeSession, type SessionPrescription } from './prescribe';
import { buildSteps, estimateSeconds } from './steps';
import type { DayKind } from '../plan/blocks';
import type { EngineInput, TimelineDay } from './types';

export interface WeekDayPreview {
  day: number;
  key: string;
  state: 'done' | 'today' | 'next' | 'upcoming' | 'skipped';
  kind: DayKind;
  level: DayLevel;
  name: string;
  title: string;
  minutes: number;
  lines: { name: string; what: string }[];
  /** A day done under an earlier plan (plan v1 or the push-only plan) [P10] [Q12]. */
  legacy?: boolean;
  /** Passed with "Skip this session" [Q16]. */
  skip?: 'trained' | 'skipped';
}

const levelOf = (kind: DayKind, day: number, plan: PlanVersion): DayLevel => {
  if (kind === 'off') return 'rest';
  if (isTestKind(kind)) return 'hard';
  if (kind === 'deload') return 'easy';
  return planDay(plan, day).level;
};

export function weekPreview(t: Today, input: EngineInput): WeekDayPreview[] {
  const cur = t.walk.current;
  return t.strip.map((d) => {
    const pos = { ...cur.pos, day: d.day };
    const doneDay = t.walk.done.find((x) => x.key === d.key);
    // Done days keep the plan they were done under [Q12].
    const plan = doneDay?.plan ?? CURRENT_PLAN;
    const kind = doneDay?.kind ?? dayKindFor(plan, cur.weekKind, d.day);
    const template = planDay(plan, d.day);
    // A session from before the push-only plan shows what it was, not today's template [P10].
    const old = doneDay?.session ? legacyTitle(doneDay.session.key, doneDay.session.lines) : null;
    if (old && doneDay?.session) {
      return {
        day: d.day,
        key: d.key,
        state: d.state,
        kind,
        level: 'rest',
        name: template.name,
        title: old,
        minutes: 0,
        lines: doneDay.session.lines.map((l) => ({ name: lineLabel(l.line), what: '' })),
        legacy: true,
      };
    }
    if (doneDay?.skip) {
      return {
        day: d.day,
        key: d.key,
        state: d.state,
        kind,
        level: levelOf(kind, d.day, plan),
        name: template.name,
        title: template.name,
        minutes: 0,
        lines: [],
        skip: doneDay.skip.trained ? 'trained' : 'skipped',
      };
    }
    let presc: SessionPrescription | null = null;
    if (doneDay?.session) presc = t.fold.prescriptions[doneDay.session.id] ?? null;
    else if (d.key === cur.key) presc = t.prescription;
    else if (kind !== 'off') {
      const day: TimelineDay = { key: posKey(pos), pos, kind, weekKind: cur.weekKind, weekSeq: cur.weekSeq, plan };
      presc = prescribeDay(day, runBeforeSession(t.states, day, input), input);
    }
    const lines = presc?.lines.map((l) => ({ name: l.name, what: describeTarget(l) })) ?? [];
    return {
      day: d.day,
      key: d.key,
      state: d.state,
      kind,
      level: levelOf(kind, d.day, plan),
      name: template.name,
      title: presc?.title ?? template.name,
      legacy: isOldDay(plan, d.day) || undefined,
      minutes: presc && lines.length ? Math.round(estimateSeconds(buildSteps(presc)) / 60) : 0,
      lines,
    };
  });
}
