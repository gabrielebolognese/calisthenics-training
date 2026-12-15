// Hand training as grease-the-groove: 3 to 5 rounds a day on top of the week, one clean max set of
// knuckles and of fingers per round, rest from the reps, progression judged per day [H02] [H05–H08].
import { describe, expect, it } from 'vitest';
import { reduce, remainingMs, startSession, tick, toSessionLog, type LiveSession } from '../../player/machine';
import { addDays, type LocalDate } from '../dates';
import { advanceDay, HAND_GAP_MS, HAND_START, handState, HANDS_KEY, type HandLineState } from '../hands';
import { computeStats, streak } from '../stats';
import type { EngineInput, SessionLog } from '../types';
import { makeInput, noon, runDays, skipOn, START, todayAt, trainOn } from './helpers';

const HOUR = 3_600_000;

/** Logs one round (one set each, or several for old sessions) at the level the app prescribes that day. */
function round(input: EngineInput, date: LocalDate, knuckles: number | number[], fingers: number | number[], hour = 8): SessionLog {
  const p = todayAt(input, date).hands.prescription;
  const reps = [knuckles, fingers].map((x) => (Array.isArray(x) ? x : [x]));
  const lines = p.lines.map((l, i) => ({
    line: l.line,
    status: 'complete' as const,
    knees: l.knees,
    sets: reps[i]!.map((r, set) => ({ set, reps: r, clean: true })),
  }));
  const at = noon(date) + (hour - 12) * HOUR;
  const s: SessionLog = { id: `h${input.sessions.length}`, key: HANDS_KEY, date, startedAt: at, finishedAt: at + 120_000, plan: 4, title: p.title, lines };
  input.sessions.push(s);
  return s;
}

/** A day of rounds, 2 h apart from 08:00. */
function day(input: EngineInput, date: LocalDate, rounds: [number, number][]) {
  rounds.forEach(([k, f], i) => round(input, date, k, f, 8 + 2 * i));
}

const level = (s: HandLineState) => (s.knees ? 'knees' : 'full');

describe('hand training as GTG: what a round is [H05]', () => {
  it('one round: one clean max set of knuckle push-ups, a rest, one of fingertip push-ups, on the knees', () => {
    const t = todayAt(makeInput(), START);
    const h = t.hands;
    expect(h.prescription.title).toBe('Hand training · round 1 of 3');
    expect(h.prescription.lines.map((l) => [l.line, l.name, l.amrapSets, l.knees])).toEqual([
      ['knucklePushup', 'Knuckle push-up, on knees', 1, true],
      ['fingerPushup', 'Fingertip push-up, on knees', 1, true],
    ]);
    expect(h.steps.map((s) => (s.kind === 'amrap' ? `${s.line} · ${s.label}` : s.kind))).toEqual([
      'knucklePushup · Round 1 of 3',
      'rest',
      'fingerPushup · Round 1 of 3',
    ]);
    expect(h.minutes).toBeLessThanOrEqual(2);
    expect([h.rounds, h.nextAt, h.painToday]).toEqual([[], null, false]);
  });

  it('counts today\'s rounds, knows the next one and when it is due (2 h after the last)', () => {
    const input = makeInput();
    day(input, START, [[6, 4], [5, 4], [5, 3]]);
    const h = todayAt(input, START).hands;
    expect(h.rounds).toHaveLength(3);
    expect(h.prescription.title).toBe('Hand training · extra round 4');
    expect(h.nextAt).toBe(h.rounds[2]!.finishedAt + HAND_GAP_MS);
    // Yesterday's rounds are not today's boxes.
    expect(todayAt(input, addDays(START, 1)).hands.rounds).toEqual([]);
  });

  it('a round with nothing logged is not a round; a pain stop is remembered for the day', () => {
    const input = makeInput();
    const p = todayAt(input, START).hands.prescription;
    input.sessions.push({
      id: 'empty',
      key: HANDS_KEY,
      date: START,
      startedAt: noon(START),
      finishedAt: noon(START) + 1000,
      lines: p.lines.map((l) => ({ line: l.line, status: l.line === 'knucklePushup' ? ('pain' as const) : ('skipped' as const), sets: [] })),
    });
    const h = todayAt(input, START).hands;
    expect(h.rounds).toEqual([]);
    expect(h.painToday).toBe(true);
  });

  it('shows up every day, whatever the main session is doing', () => {
    const input = makeInput();
    expect(todayAt(input, addDays(START, -3)).walk.status).toBe('notStarted');
    expect(todayAt(input, addDays(START, -3)).hands.prescription.lines).toHaveLength(2);
    trainOn(input, START);
    expect(todayAt(input, START).walk.status).toBe('doneToday');
    expect(todayAt(input, START).hands.rounds).toEqual([]);
    skipOn(input, addDays(START, 1));
    expect(todayAt(input, addDays(START, 1)).hands.prescription.lines).toHaveLength(2);
  });

  it('never replaces, blocks or counts as the cycle day, even with 5 rounds', () => {
    const input = makeInput();
    const before = todayAt(input, START);
    day(input, START, [[6, 5], [6, 5], [5, 4], [5, 4], [4, 4]]);
    const after = todayAt(input, START);
    expect(after.walk).toEqual(before.walk);
    expect(after.fold.states).toEqual(before.fold.states);
    expect(after.walk.status).toBe('due');
    expect(streak(after).today).toBe(false);
    expect(trainOn(input, START)!.key).toBe('c1-w1-d1');
    expect(todayAt(input, addDays(START, 1)).walk.current.pos.day).toBe(2);
  });

  it('adds up in Statistics under its own exercises, every round', () => {
    const input = makeInput();
    day(input, START, [[6, 4], [5, 3], [5, 3]]);
    const ex = computeStats(input, todayAt(input, START)).exercises;
    expect(ex.find((e) => e.exercise === 'knucklePushup')).toMatchObject({ name: 'Knuckle push-up', total: 16, best: 6, sessions: 3 });
    expect(ex.find((e) => e.exercise === 'fingerPushup')).toMatchObject({ name: 'Fingertip push-up', total: 10, best: 4, sessions: 3 });
  });
});

describe('hand training as GTG: progression, judged per day [H06]', () => {
  const run = (days: number[][]) => days.reduce<HandLineState>((s, reps) => advanceDay(s, reps), HAND_START);

  it('on the knees: each of the first 3 rounds 15+ on 2 judged days in a row moves to full push-ups', () => {
    expect(level(run([[15, 15, 16]]))).toBe('knees');
    expect(run([[15, 15, 16]]).good).toBe(1);
    expect(level(run([[15, 15, 16], [16, 15, 15]]))).toBe('full');
    // A judged day under the bar starts the count again.
    expect(level(run([[15, 15, 16], [15, 14, 15], [16, 15, 15]]))).toBe('knees');
  });

  it('only the first 3 rounds are judged: extra rounds neither hold back nor push on', () => {
    expect(run([[15, 15, 15, 3, 2]]).good).toBe(1);
    expect(run([[14, 15, 15, 20, 20]]).good).toBe(0);
  });

  it('a day with fewer than 3 rounds counts neither way, and does not break the run', () => {
    expect(run([[20, 20]])).toEqual(HAND_START);
    expect(level(run([[15, 15, 15], [20, 20], [], [15, 16, 15]]))).toBe('full');
  });

  it('on full push-ups: a best round under 2 reps on 2 judged days in a row goes back to the knees', () => {
    const full: HandLineState = { knees: false, good: 0, low: 0 };
    expect(advanceDay(full, [1, 1, 0])).toEqual({ knees: false, good: 0, low: 1 });
    expect(advanceDay(advanceDay(full, [1, 1, 0]), [1, 0, 1])).toEqual({ knees: true, good: 0, low: 0 });
    expect(advanceDay(advanceDay(full, [1, 1, 0]), [2, 1, 1])).toEqual(full);
  });

  it('levels change between days only: today\'s rounds all run at the level the day started with', () => {
    const input = makeInput();
    day(input, START, [[15, 8], [16, 8], [15, 7]]);
    day(input, addDays(START, 1), [[15, 8], [15, 8], [15, 8]]);
    const t = todayAt(input, addDays(START, 1));
    expect(level(t.hands.state.knucklePushup)).toBe('knees');
    expect(level(t.hands.tomorrow.knucklePushup)).toBe('full');
    expect(t.hands.prescription.lines[0]!.name).toBe('Knuckle push-up, on knees');
    const next = todayAt(input, addDays(START, 2)).hands;
    expect(next.prescription.lines.map((l) => l.name)).toEqual(['Knuckle push-up', 'Fingertip push-up, on knees']);
    // Full push-ups have no reps yet: the stepper starts empty, not at the knee number.
    expect(next.prescription.lines[0]!.reps).toBeUndefined();
    expect(next.prescription.lines[1]!.reps).toEqual([8]);
  });

  it('the note says how far along the step is', () => {
    const input = makeInput();
    day(input, START, [[15, 8], [16, 8], [15, 7]]);
    expect(todayAt(input, addDays(START, 1)).hands.prescription.lines.map((l) => l.note)).toEqual([
      'Each of the first 3 rounds 15+ on 2 days in a row: full push-ups (1 of 2 days done)',
      'Each of the first 3 rounds 15+ on 2 days in a row: full push-ups',
    ]);
  });

  it('sessions from the first version (2 sets in one go) stay in the logs and count as one round each', () => {
    const input = makeInput();
    round(input, START, [9, 8], [5, 4]);
    expect(handState(input.sessions)).toEqual({ knucklePushup: HAND_START, fingerPushup: HAND_START });
    expect(todayAt(input, addDays(START, 1)).hands.prescription.lines.map((l) => l.reps)).toEqual([[9], [5]]);
    expect(input.sessions[0]!.lines[0]!.sets).toHaveLength(2);
  });
});

describe('hand training in the player [H03] [H05]', () => {
  const start = (input: EngineInput, date: LocalDate): LiveSession => {
    const h = todayAt(input, date).hands;
    return startSession({ id: 'hands1', key: HANDS_KEY, date, prescription: h.prescription, steps: h.steps, now: noon(date) });
  };

  it('asks the reps after each set and rests 30 s + 4 s per rep between them (40 to 75 s)', () => {
    for (const [k, rest] of [[5, 50_000], [2, 40_000], [15, 75_000]] as const) {
      let s = start(makeInput(), START);
      s = reduce(s, { type: 'count', value: k }, noon(START));
      s = reduce(s, { type: 'confirm' }, noon(START));
      expect(s.phase.k).toBe('rest');
      expect(remainingMs(s, noon(START))).toBe(rest);
      s = tick(s, noon(START) + rest);
      expect(s.phase.k).toBe('count');
      s = reduce(s, { type: 'count', value: 3 }, noon(START) + rest);
      s = reduce(s, { type: 'confirm' }, noon(START) + rest);
      expect(s.finished).toBe(true);
      expect(toSessionLog(s, noon(START) + rest).lines).toEqual([
        { line: 'knucklePushup', status: 'complete', knees: true, sets: [{ set: 0, reps: k, clean: true }] },
        { line: 'fingerPushup', status: 'complete', knees: true, sets: [{ set: 0, reps: 3, clean: true }] },
      ]);
    }
  });

  it('prefills each set with the last round\'s reps', () => {
    const input = makeInput();
    round(input, START, 7, 4);
    const s = start(input, START);
    expect(s.phase).toEqual({ k: 'count', value: 7 });
  });

  it('a pain stop on the knuckles still lets the fingers set run', () => {
    let s = start(makeInput(), START);
    s = reduce(s, { type: 'pain' }, noon(START));
    s = tick(s, noon(START) + 60_000);
    expect(s.steps[s.index]).toMatchObject({ kind: 'amrap', line: 'fingerPushup' });
    s = reduce(s, { type: 'confirm' }, noon(START) + 60_000);
    expect(s.finished).toBe(true);
    expect(s.results.map((r) => r.status)).toEqual(['pain', 'complete']);
  });

  it('a week with 5 rounds every day: the main plan runs exactly as without it', () => {
    const a = makeInput();
    const b = makeInput();
    for (let i = 0; i < 7; i++) day(b, addDays(START, i), [[6, 5], [6, 5], [5, 4], [5, 4], [4, 4]]);
    runDays(a, START, 7);
    runDays(b, START, 7);
    const ta = todayAt(a, addDays(START, 7));
    const tb = todayAt(b, addDays(START, 7));
    expect(tb.walk.current.key).toBe(ta.walk.current.key);
    expect(tb.fold.states).toEqual(ta.fold.states);
    expect(tb.prescription.lines).toEqual(ta.prescription.lines);
  });
});
