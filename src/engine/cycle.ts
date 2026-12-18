// Which day is today (PLAN_SPEC §3.4). Day numbers, not weekdays; off days complete when the date
// they became due ends; a missed training day waits. After a session the next day is up tomorrow,
// but it can be started the same day [Q17], and "Skip this session" passes a day at once [Q16].
// A logged day follows the plan it was done under; everything else follows the current plan [Q12].
import { CYCLE_WEEKS, DAYS_PER_WEEK, isTestWeek, type WeekKind } from '../plan/blocks';
import { CURRENT_PLAN, dayKindFor, PLAN3_FROM, planOf, planOn, type PlanVersion } from '../plan/plans';
import { addDays, maxDate, minDate, type LocalDate } from './dates';
import { HANDS_KEY } from './hands';
import type { EngineEvent, EngineInput, Position, TimelineDay } from './types';

export function posKey(p: Position): string {
  return p.inserted ? `c${p.cycle}-x${p.inserted}-d${p.day}` : `c${p.cycle}-w${p.week}-d${p.day}`;
}

export type CycleStatus =
  /** current can be done today. */
  | 'due'
  /** A cycle day was already completed today; current is up tomorrow, or now if you choose [Q17]. */
  | 'doneToday'
  /** Week 24 is done; waiting for "Start next cycle". */
  | 'cycleComplete'
  /** The start date is in the future. */
  | 'notStarted';

export interface WalkResult {
  /** Completed cycle days, in order. */
  done: TimelineDay[];
  /** The first uncompleted cycle day. */
  current: TimelineDay;
  /** Earliest date current can be completed. */
  availableFrom: LocalDate;
  status: CycleStatus;
}

const byAt = <T extends { at: number }>(a: T, b: T) => a.at - b.at;

export function walk(input: Pick<EngineInput, 'baselines' | 'sessions' | 'events'>, today: LocalDate): WalkResult {
  // The optional extra practice and hand training are not cycle days [D63] [H02].
  const sessions = new Map(input.sessions.filter((s) => s.key !== 'extra' && s.key !== HANDS_KEY).map((s) => [s.key, s]));
  const inserts = input.events.filter((e) => e.type === 'earlyDeload').sort(byAt);
  const jumps = input.events.filter((e) => e.type === 'jump').sort(byAt);
  const skips = input.events.filter((e) => e.type === 'skipDay').sort(byAt);
  const started = new Set(input.events.flatMap((e) => (e.type === 'newCycle' ? [e.cycle] : [])));
  const used = new Set<EngineEvent>();

  let pos: Position = { cycle: 1, week: 1, day: 1 };
  let resume: Position | null = null;
  let insertedCount = 0;
  let avail = input.baselines.startDate;
  let weekSeq = 0;
  let weekId = '';
  const done: TimelineDay[] = [];

  const next = (p: Position): Position => {
    if (p.inserted) {
      if (p.day < DAYS_PER_WEEK) return { ...p, day: p.day + 1 };
      const r = resume!;
      resume = null;
      return r;
    }
    if (p.day < DAYS_PER_WEEK) return { ...p, day: p.day + 1 };
    if (p.week < CYCLE_WEEKS) return { cycle: p.cycle, week: p.week + 1, day: 1 };
    return { cycle: p.cycle + 1, week: 1, day: 1 };
  };

  for (let guard = 0; guard < 100_000; guard++) {
    if (!pos.inserted) {
      const key = posKey(pos);
      const jump = jumps.find((e) => !used.has(e) && e.fromKey === key);
      if (jump) {
        used.add(jump);
        pos = { cycle: jump.to.cycle, week: jump.to.week, day: jump.to.day };
        continue;
      }
      const ins = inserts.find((e) => !used.has(e) && e.beforeKey === key);
      if (ins) {
        used.add(ins);
        insertedCount++;
        resume = pos;
        pos = { cycle: pos.cycle, week: pos.week, day: 1, inserted: insertedCount };
        continue;
      }
    }

    const wid = pos.inserted ? `x${pos.inserted}` : `c${pos.cycle}w${pos.week}`;
    if (wid !== weekId) {
      weekId = wid;
      weekSeq++;
    }
    const weekKind: WeekKind = pos.inserted ? 'insertedDeload' : isTestWeek(pos.week) ? 'deloadTest' : 'loading';
    const key = posKey(pos);
    const s = sessions.get(key);
    // A rest day of the push-only plan that came and went before plan 3 stays a rest day [Q12].
    const oldRest = !s && avail < PLAN3_FROM && today > avail && dayKindFor(2, weekKind, pos.day) === 'off';
    // A skipped day keeps the plan in force when it was skipped, like a logged session [K03].
    const skip = s ? undefined : skips.find((e) => !used.has(e) && e.key === key);
    const plan: PlanVersion = s ? planOf(s) : skip ? planOn(skip.date) : oldRest ? 2 : CURRENT_PLAN;
    const day: TimelineDay = { key, pos, kind: dayKindFor(plan, weekKind, pos.day), weekKind, weekSeq, plan };
    const statusNow = (): WalkResult => ({
      done,
      current: day,
      availableFrom: avail,
      status: done.length === 0 && today < avail ? 'notStarted' : today < avail ? 'doneToday' : 'due',
    });

    if (pos.cycle > 1 && pos.week === 1 && pos.day === 1 && !pos.inserted && !started.has(pos.cycle)) {
      return { done, current: day, availableFrom: avail, status: 'cycleComplete' };
    }

    if (s) {
      done.push({ ...day, date: s.date, session: s });
      avail = maxDate(avail, addDays(s.date, 1));
      pos = next(pos);
      continue;
    }

    // Skipped [Q16]: passed without a session and without taking up the date, so the next day is
    // up at once. Trained without the app counts on the date the day was due (for the streak).
    if (skip) {
      used.add(skip);
      done.push({ ...day, date: skip.trained ? minDate(avail, skip.date) : skip.date, skip: { trained: skip.trained, at: skip.at } });
      avail = maxDate(avail, skip.date);
      pos = next(pos);
      continue;
    }

    if (day.kind === 'off') {
      if (today > avail) {
        done.push({ ...day, date: avail });
        avail = addDays(avail, 1);
        pos = next(pos);
        continue;
      }
      return statusNow();
    }
    return statusNow();
  }
  throw new Error('Cycle walk did not terminate');
}

/** The 7 days of the current week for the dot strip. "next" is the current day when it is up tomorrow. */
export function weekStrip(w: WalkResult): { day: number; key: string; state: 'done' | 'today' | 'next' | 'upcoming' | 'skipped' }[] {
  const cur = w.current;
  // A plain skip shows as skipped; trained without the app shows as done [Q16].
  const doneKeys = new Set(w.done.filter((d) => !d.skip || d.skip.trained).map((d) => d.key));
  const curState = w.status === 'due' ? 'today' : 'next';
  return Array.from({ length: DAYS_PER_WEEK }, (_, i) => {
    const pos = { ...cur.pos, day: i + 1 };
    const key = posKey(pos);
    const state = doneKeys.has(key) ? 'done' : i + 1 === cur.pos.day ? curState : i + 1 < cur.pos.day ? 'skipped' : 'upcoming';
    return { day: i + 1, key, state };
  });
}
