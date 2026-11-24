// The whole current week at a glance, for the PC view [P12]: done days show what they prescribed,
// today shows today's numbers, and later days show their numbers as of today.
import { dayKindFor } from '../plan/blocks';
import { legacyTitle, lineLabel } from '../plan/legacy';
import { DAYS, type DayLevel } from '../plan/sessions';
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
  /** A session from before the push-only plan [P10]. */
  legacy?: boolean;
}

const levelOf = (kind: DayKind, day: number): DayLevel => {
  if (kind === 'off') return 'rest';
  if (kind === 'testPush' || kind === 'testPlanche') return 'hard';
  if (kind === 'deload') return 'easy';
  return DAYS[day]!.level;
};

export function weekPreview(t: Today, input: EngineInput): WeekDayPreview[] {
  const cur = t.walk.current;
  return t.strip.map((d) => {
    const pos = { ...cur.pos, day: d.day };
    const kind = dayKindFor(cur.weekKind, d.day);
    const doneDay = t.walk.done.find((x) => x.key === d.key);
    // A session from before the push-only plan shows what it was, not today's template [P10].
    const old = doneDay?.session ? legacyTitle(doneDay.session.key, doneDay.session.lines) : null;
    if (old && doneDay?.session) {
      return {
        day: d.day,
        key: d.key,
        state: d.state,
        kind,
        level: 'rest',
        name: DAYS[d.day]!.name,
        title: old,
        minutes: 0,
        lines: doneDay.session.lines.map((l) => ({ name: lineLabel(l.line), what: '' })),
        legacy: true,
      };
    }
    let presc: SessionPrescription | null = null;
    if (doneDay?.session) presc = t.fold.prescriptions[doneDay.session.id] ?? null;
    else if (d.key === cur.key) presc = t.prescription;
    else if (kind !== 'off') {
      const day: TimelineDay = { key: posKey(pos), pos, kind, weekKind: cur.weekKind, weekSeq: cur.weekSeq };
      presc = prescribeDay(day, runBeforeSession(t.states, day, input), input);
    }
    const lines = presc?.lines.map((l) => ({ name: l.name, what: describeTarget(l) })) ?? [];
    return {
      day: d.day,
      key: d.key,
      state: d.state,
      kind,
      level: levelOf(kind, d.day),
      name: DAYS[d.day]!.name,
      title: presc?.title ?? DAYS[d.day]!.name,
      minutes: presc && lines.length ? Math.round(estimateSeconds(buildSteps(presc)) / 60) : 0,
      lines,
    };
  });
}
