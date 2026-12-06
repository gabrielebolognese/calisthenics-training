// Sessions logged under earlier plans: plan v1 (pull days, flag, old abs) [P10] and the push-only plan
// (2026-11-24 to 2026-12-04), replayed after the switch to the one-arm handstand and planche plan [Q12].
import { describe, expect, it } from 'vitest';
import { legacyTitle, lineLabel } from '../../plan/legacy';
import { dayKindFor, PLAN3_FROM } from '../../plan/plans';
import { addDays, type LocalDate } from '../dates';
import { describeTarget } from '../describe';
import { prescribeDay, runBeforeSession } from '../prescribe';
import { initStates } from '../progression';
import { computeStats, streak } from '../stats';
import type { EngineInput, LineResult, SessionLog, TimelineDay } from '../types';
import { weekPreview } from '../week';
import { makeInput, noon, perfect, todayAt, trainOn } from './helpers';

/** The push-only plan's prescription for a week-1 day, as the old app gave it. */
function oldPresc(input: EngineInput, day: number) {
  const d: TimelineDay = { key: `c1-w1-d${day}`, pos: { cycle: 1, week: 1, day }, kind: dayKindFor(2, 'loading', day), weekKind: 'loading', weekSeq: 1, plan: 2 };
  return prescribeDay(d, runBeforeSession(initStates(input), d, input), input);
}

function log(id: string, day: number, date: LocalDate, lines: LineResult[], extra: Partial<SessionLog> = {}): SessionLog {
  return { id, key: `c1-w1-d${day}`, date, startedAt: noon(date), finishedAt: noon(date) + 3_600_000, lines, ...extra };
}

const OCT: LocalDate = '2026-10-19'; // a Monday, long before the switch

/** Plan v1 week 1 (October): the old app logged Days 1, 2, 4, 5 and 6; Days 3 and 7 were rest days. */
function v1Week() {
  const input = makeInput({ baselines: { startDate: OCT } });
  const push = (day: number) => oldPresc(input, day).lines.map((p) => perfect(p));
  input.sessions.push(
    log('v1-d1', 1, OCT, [...push(1), { line: 'declineCrunch', status: 'complete', sets: [{ set: 0, reps: 8, load: 5, clean: true }], effort: 'right' }]),
    log('v1-d2', 2, addDays(OCT, 1), [
      { line: 'highPull', status: 'complete', sets: [0, 1, 2, 3, 4].map((i) => ({ set: i, reps: 3, clean: true })), barHeight: 'chest' },
      { line: 'weightedMu', status: 'complete', sets: [0, 1, 2, 3].map((i) => ({ set: i, reps: 2, load: 5, clean: true })), effort: 'right' },
      { line: 'flag', status: 'complete', sets: [{ set: 0, seconds: 2, clean: true }] },
    ]),
    // Plan v1's Push B had no planche leans: everything else is the same lines.
    log('v1-d4', 4, addDays(OCT, 3), push(4).filter((l) => l.line !== 'plancheLean')),
    log('v1-d5', 5, addDays(OCT, 4), [{ line: 'tuckRow', status: 'complete', sets: [{ set: 0, reps: 5, clean: true }] }]),
    log('v1-d6', 6, addDays(OCT, 5), [{ line: 'handstandPractice', status: 'complete', sets: [{ set: 0, seconds: 600, clean: true }] }]),
  );
  return input;
}

describe('plan v1 sessions after the switch [P10] [Q12]', () => {
  it('keep their week: rest days stay rest days, so the plan carries on at the next day', () => {
    const t = todayAt(v1Week(), PLAN3_FROM);
    expect(t.walk.done.map((d) => [d.pos.day, d.kind, d.plan])).toEqual([
      [1, 'training', 2],
      [2, 'training', 2],
      [3, 'off', 2],
      [4, 'training', 2],
      [5, 'training', 2],
      [6, 'training', 2],
      [7, 'off', 2],
    ]);
    expect(t.walk.current.pos).toMatchObject({ week: 2, day: 1 });
    expect(t.walk.current.plan).toBe(3);
    expect(t.prescription.title).toBe('Push strength (dynamic)');
  });

  it('push lines keep progressing, even when they moved to another day', () => {
    const t = todayAt(v1Week(), PLAN3_FROM);
    const at = (id: string) => describeTarget(t.prescription.lines.find((l) => l.line === id)!);
    expect(at('archer')).toBe('3, 2, 2, 2 per side'); // Day 1 then, Day 1 now
    expect(at('hspuB1')).toBe('7, 6, 6, 6, 6'); // Day 4 then, Day 1 now
    expect(at('dips')).toBe('13, 12, 12');
    expect(at('hold90')).toBe('4 x 6 s');
    expect(at('handstand')).toBe('3 x 40 s'); // a clean week: +5 s
    expect(at('pushup90')).toBe('EMOM 7 x 1');
  });

  it('planche lines carry over to the planche day', () => {
    const input = v1Week();
    for (let i = 0; i < 4; i++) trainOn(input, addDays(PLAN3_FROM, i));
    const t = todayAt(input, addDays(PLAN3_FROM, 4));
    expect(t.walk.current.pos.day).toBe(5);
    const at = (id: string) => describeTarget(t.prescription.lines.find((l) => l.line === id)!);
    expect(at('plancheOneLeg')).toBe('6 x 4 s per leg');
    expect(at('plancheAdvTuck')).toBe('3 x 9 s');
    expect(at('pseudoPlanche')).toBe('9, 8, 8');
    // Plan v1 never logged leans, so they start where they started.
    expect(at('plancheLean')).toBe('3 x 20 s');
  });

  it('keep their old titles and exercise names', () => {
    const input = v1Week();
    const [s1, s2] = input.sessions;
    expect(legacyTitle(s2!.key, s2!.lines)).toBe('Pull A (intensity)');
    expect(legacyTitle(s1!.key, s1!.lines)).toBe('Push A (intensity)');
    expect(todayAt(input, PLAN3_FROM).fold.prescriptions['v1-d4']!.title).toBe('Push B (volume)');
    expect(lineLabel('highPull')).toBe('Explosive high pull-ups');
    expect(lineLabel('flagBalance2')).toBe('Human flag, other side');
    expect(lineLabel('oahsTries')).toBe('One-arm handstand');
  });

  it('still add up in Statistics under their own names', () => {
    const input = v1Week();
    const stats = computeStats(input, todayAt(input, PLAN3_FROM));
    const hp = stats.exercises.find((e) => e.exercise === 'highPull')!;
    expect(hp.name).toBe('Explosive high pull-ups');
    expect(hp.total).toBe(15);
    expect(stats.exercises.find((e) => e.exercise === 'weightedMu')!.maxLoad).toBe(5);
  });
});

describe('the switch week: push-only sessions, then the new plan [Q12]', () => {
  // A week that started on Monday 2026-11-30 under the push-only plan.
  const MON: LocalDate = '2026-11-30';
  function switchWeek() {
    const input = makeInput({ baselines: { startDate: MON } });
    const title = (day: number) => oldPresc(input, day).title;
    input.sessions.push(
      log('p-d1', 1, MON, oldPresc(input, 1).lines.map((p) => perfect(p)), { title: title(1) }),
      log('p-d2', 2, addDays(MON, 1), oldPresc(input, 2).lines.map((p) => perfect(p)), { title: title(2) }),
    );
    return input;
  }

  it('a rest day that came before the switch stays done; the next day follows the new plan', () => {
    const t = todayAt(switchWeek(), PLAN3_FROM);
    expect(t.walk.done.map((d) => [d.pos.day, d.kind, d.plan, d.date])).toEqual([
      [1, 'training', 2, MON],
      [2, 'training', 2, '2026-12-01'],
      [3, 'off', 2, '2026-12-02'],
    ]);
    expect(t.walk.current).toMatchObject({ pos: { day: 4 }, plan: 3, kind: 'training' });
    expect(t.prescription.title).toBe('Abs B (lower abs)');
  });

  it('shows the week as it was, then as it will be', () => {
    const input = switchWeek();
    const week = weekPreview(todayAt(input, PLAN3_FROM), input);
    expect(week.map((d) => [d.day, d.state, d.legacy ?? false, d.title])).toEqual([
      [1, 'done', true, 'Push A (intensity)'],
      [2, 'done', true, 'Abs A (loaded first)'],
      [3, 'done', true, 'Off or tricking'],
      [4, 'today', false, 'Abs B (lower abs)'],
      [5, 'upcoming', false, 'Push planche (holds and presses)'],
      [6, 'upcoming', false, 'Abs C (burnout)'],
      [7, 'upcoming', false, 'Push conditioning (light)'],
    ]);
    expect(week[0]!.level).toBe('hard');
    expect(week[4]!.lines[0]).toEqual({ name: 'Full planche', what: '3 x 2 s' });
  });

  it('the old rest day still counts for the streak', () => {
    // Monday, Tuesday, rest Wednesday: a run of 3. Thursday and Friday had no session, so it ended.
    expect(streak(todayAt(switchWeek(), PLAN3_FROM))).toEqual({ current: 0, best: 3, today: false });
    expect(streak(todayAt(switchWeek(), '2026-12-03'))).toMatchObject({ current: 3 });
  });

  it('a rest day due on the switch date becomes the new day, and does not flip back the next day', () => {
    const input = makeInput({ baselines: { startDate: addDays(PLAN3_FROM, -2) } });
    input.sessions.push(
      log('p-d1', 1, addDays(PLAN3_FROM, -2), oldPresc(input, 1).lines.map((p) => perfect(p)), { title: 'Push A (intensity)' }),
      log('p-d2', 2, addDays(PLAN3_FROM, -1), oldPresc(input, 2).lines.map((p) => perfect(p)), { title: 'Abs A (loaded first)' }),
    );
    for (const date of [PLAN3_FROM, addDays(PLAN3_FROM, 1), addDays(PLAN3_FROM, 3)]) {
      const t = todayAt(input, date);
      expect(t.walk.current).toMatchObject({ pos: { day: 3 }, plan: 3, kind: 'training' });
      expect(t.prescription.title).toBe('Push balance (one-arm handstand)');
    }
  });
});

describe('week preview [P12]', () => {
  it('shows every day of the current week with its numbers', () => {
    const input = makeInput();
    const t = todayAt(input, input.baselines.startDate);
    const week = weekPreview(t, input);
    expect(week.map((d) => [d.day, d.level, d.state])).toEqual([
      [1, 'hard', 'today'],
      [2, 'abs', 'upcoming'],
      [3, 'skill', 'upcoming'],
      [4, 'abs', 'upcoming'],
      [5, 'hard', 'upcoming'],
      [6, 'abs', 'upcoming'],
      [7, 'easy', 'upcoming'],
    ]);
    expect(week[2]!.lines[2]).toEqual({ name: 'One arm + 3 fingers', what: '6 x 10 s per arm' });
    expect(week.every((d) => !d.legacy)).toBe(true);
    expect(week[0]!.minutes).toBe(t.estimatedMinutes);
  });
});
