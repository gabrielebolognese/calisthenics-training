// Hand training: every day on top of the week, sets to max, rest from the reps, its own progression [H02–H04].
import { describe, expect, it } from 'vitest';
import { currentLine, reduce, remainingMs, startSession, tick, toSessionLog, type LiveSession } from '../../player/machine';
import { addDays, type LocalDate } from '../dates';
import { advanceHand, HAND_START, handState, HANDS_KEY, type HandLineState } from '../hands';
import { computeStats, streak } from '../stats';
import type { EngineInput, SessionLog } from '../types';
import { makeInput, noon, runDays, skipOn, START, todayAt, trainOn } from './helpers';

/** Logs a hand session with these reps per set, at the level the app prescribes that day. */
function hands(input: EngineInput, date: LocalDate, knuckles: number[], fingers: number[]): SessionLog {
  const p = todayAt(input, date).hands.prescription;
  const lines = p.lines.map((l, i) => ({
    line: l.line,
    status: 'complete' as const,
    knees: l.knees,
    sets: (i === 0 ? knuckles : fingers).map((reps, set) => ({ set, reps, clean: true })),
  }));
  const s: SessionLog = { id: `h${input.sessions.length}`, key: HANDS_KEY, date, startedAt: noon(date) - 14_400_000, finishedAt: noon(date) - 14_000_000, plan: 4, title: p.title, lines };
  input.sessions.push(s);
  return s;
}

const level = (s: HandLineState) => `${s.knees ? 'knees' : 'full'} ${s.sets}`;

describe('hand training: what it is [H02]', () => {
  it('starts on the knees, 2 sets each, knuckles and fingers alternating with a rest between sets', () => {
    const t = todayAt(makeInput(), START);
    const p = t.hands.prescription;
    expect(p.title).toBe('Hand training');
    expect(p.lines.map((l) => [l.line, l.name, l.amrapSets, l.knees])).toEqual([
      ['knucklePushup', 'Knuckle push-up, on knees', 2, true],
      ['fingerPushup', 'Fingertip push-up, on knees', 2, true],
    ]);
    expect(t.hands.steps.map((s) => (s.kind === 'amrap' ? `${s.line}#${s.set! + 1}` : s.kind))).toEqual([
      'knucklePushup#1',
      'rest',
      'fingerPushup#1',
      'rest',
      'knucklePushup#2',
      'rest',
      'fingerPushup#2',
    ]);
    expect(t.hands.minutes).toBeGreaterThanOrEqual(3);
    expect(t.hands.minutes).toBeLessThanOrEqual(5);
  });

  it('shows up every day, whatever the main session is doing', () => {
    const input = makeInput();
    expect(todayAt(input, addDays(START, -3)).walk.status).toBe('notStarted');
    expect(todayAt(input, addDays(START, -3)).hands.prescription.lines).toHaveLength(2);
    trainOn(input, START);
    expect(todayAt(input, START).walk.status).toBe('doneToday');
    expect(todayAt(input, START).hands.done).toEqual([]);
    skipOn(input, addDays(START, 1));
    expect(todayAt(input, addDays(START, 1)).hands.prescription.lines).toHaveLength(2);
  });

  it('never replaces, blocks or counts as the cycle day', () => {
    const input = makeInput();
    const before = todayAt(input, START);
    hands(input, START, [6, 5], [4, 4]);
    const after = todayAt(input, START);
    expect(after.walk).toEqual(before.walk);
    expect(after.fold.states).toEqual(before.fold.states);
    expect(after.walk.status).toBe('due');
    expect(streak(after).today).toBe(false);
    expect(after.hands.done.map((s) => s.key)).toEqual([HANDS_KEY]);
    // The main session still runs and logs as Day 1.
    expect(trainOn(input, START)!.key).toBe('c1-w1-d1');
    expect(todayAt(input, addDays(START, 1)).walk.current.pos.day).toBe(2);
  });

  it('adds up in Statistics under its own exercises', () => {
    const input = makeInput();
    hands(input, START, [6, 5], [4, 3]);
    hands(input, addDays(START, 1), [7, 6], [4, 4]);
    const t = todayAt(input, addDays(START, 1));
    const ex = computeStats(input, t).exercises;
    expect(ex.find((e) => e.exercise === 'knucklePushup')).toMatchObject({ name: 'Knuckle push-up', total: 24, best: 7, sessions: 2 });
    expect(ex.find((e) => e.exercise === 'fingerPushup')).toMatchObject({ name: 'Fingertip push-up', total: 15, best: 4, sessions: 2 });
  });
});

describe('hand training: progression from the logged reps [H04]', () => {
  const run = (sessions: number[][]) => sessions.reduce<HandLineState>((s, reps) => advanceHand(s, { line: 'knucklePushup', status: 'complete', knees: s.knees, sets: reps.map((r, set) => ({ set, reps: r, clean: true })) }), HAND_START);

  it('knees: every set 8+ two sessions in a row adds a third set', () => {
    expect(level(run([[9, 8]]))).toBe('knees 2');
    expect(level(run([[9, 8], [9, 8]]))).toBe('knees 3');
    // Not in a row: a session under the bar starts the count again.
    expect(level(run([[9, 8], [9, 7], [9, 8]]))).toBe('knees 2');
  });

  it('knees, 3 sets: every set 12+ two sessions in a row moves to full push-ups, 2 sets', () => {
    const three = [[9, 8], [9, 8]];
    expect(level(run([...three, [13, 12, 12]]))).toBe('knees 3');
    expect(level(run([...three, [13, 12, 12], [14, 12, 12]]))).toBe('full 2');
    expect(run([...three, [13, 12, 12], [14, 12, 12]]).last).toEqual([]);
  });

  it('full: every set 5+ two sessions in a row adds the third set; then it is the top of the ladder', () => {
    const full = [[9, 8], [9, 8], [12, 12, 12], [12, 12, 12]];
    expect(level(run([...full, [5, 5], [6, 5]]))).toBe('full 3');
    expect(level(run([...full, [5, 5], [6, 5], [9, 9, 9], [10, 9, 9]]))).toBe('full 3');
  });

  it('full: a best set under 2 reps two sessions in a row goes back to the knees with 3 sets', () => {
    const full = [[9, 8], [9, 8], [12, 12, 12], [12, 12, 12]];
    expect(level(run([...full, [1, 1]]))).toBe('full 2');
    expect(level(run([...full, [1, 1], [1, 0]]))).toBe('knees 3');
    expect(level(run([...full, [1, 1], [2, 1], [1, 1]]))).toBe('full 2');
  });

  it('a shorter session (stopped early) counts neither way; a day without it changes nothing', () => {
    expect(run([[9, 8], [9]])).toMatchObject({ sets: 2, good: 1, last: [9] });
    expect(advanceHand(HAND_START, undefined)).toBe(HAND_START);
    expect(advanceHand(HAND_START, { line: 'knucklePushup', status: 'skipped', sets: [] })).toBe(HAND_START);
  });

  it('a set logged at another level than the current one is not judged against it', () => {
    const full: HandLineState = { knees: false, sets: 2, good: 0, low: 0, last: [] };
    expect(advanceHand(full, { line: 'knucklePushup', status: 'complete', knees: true, sets: [{ set: 0, reps: 1, clean: true }] })).toBe(full);
  });

  it('the two exercises progress on their own, from the stored sessions', () => {
    const input = makeInput();
    hands(input, START, [9, 8], [5, 4]);
    hands(input, addDays(START, 1), [10, 8], [5, 5]);
    const st = handState(input.sessions);
    expect([level(st.knucklePushup), level(st.fingerPushup)]).toEqual(['knees 3', 'knees 2']);
    const p = todayAt(input, addDays(START, 2)).hands;
    expect(p.prescription.lines.map((l) => l.amrapSets)).toEqual([3, 2]);
    expect(p.steps.filter((s) => s.kind === 'amrap').map((s) => s.line)).toEqual(['knucklePushup', 'fingerPushup', 'knucklePushup', 'fingerPushup', 'knucklePushup']);
    expect(p.prescription.lines[1]!.note).toBe('Every set 8+ on 2 days in a row: a third set');
  });
});

describe('hand training in the player [H02] [H03]', () => {
  const start = (input: EngineInput, date: LocalDate): LiveSession => {
    const h = todayAt(input, date).hands;
    return startSession({ id: 'hands1', key: HANDS_KEY, date, prescription: h.prescription, steps: h.steps, now: noon(date) });
  };

  it('asks the reps after every set, logs them, and rests 30 s + 4 s per rep (40 to 75 s)', () => {
    const input = makeInput();
    let s = start(input, START);
    let now = noon(START);
    const logSet = (reps: number) => {
      expect(s.phase.k).toBe('count');
      s = reduce(s, { type: 'count', value: reps }, now);
      s = reduce(s, { type: 'confirm' }, now);
    };
    logSet(5);
    expect(s.phase.k).toBe('rest');
    expect(remainingMs(s, now)).toBe(50_000);
    s = tick(s, (now += 50_000));
    logSet(2);
    expect(remainingMs(s, now)).toBe(40_000); // the minimum
    s = tick(s, (now += 40_000));
    logSet(15);
    expect(remainingMs(s, now)).toBe(75_000); // the maximum
    s = tick(s, (now += 75_000));
    logSet(1);
    expect(s.finished).toBe(true);
    const log = toSessionLog(s, now);
    expect(log.key).toBe(HANDS_KEY);
    expect(log.lines).toEqual([
      { line: 'knucklePushup', status: 'complete', knees: true, sets: [{ set: 0, reps: 5, clean: true }, { set: 1, reps: 15, clean: true }] },
      { line: 'fingerPushup', status: 'complete', knees: true, sets: [{ set: 0, reps: 2, clean: true }, { set: 1, reps: 1, clean: true }] },
    ]);
  });

  it('prefills each set with last time\'s reps for that set', () => {
    const input = makeInput();
    hands(input, START, [7, 6], [4, 3]);
    let s = start(input, addDays(START, 1));
    expect(s.phase).toEqual({ k: 'count', value: 7 });
    s = reduce(s, { type: 'confirm' }, noon(START));
    s = tick(s, noon(START) + 60_000);
    expect(s.phase).toEqual({ k: 'count', value: 4 });
  });

  it('stopping one exercise for pain passes over its later sets; the other one carries on', () => {
    const input = makeInput();
    let s = start(input, START);
    s = reduce(s, { type: 'pain' }, noon(START)); // knuckles, set 1
    expect(s.phase.k).toBe('rest'); // the rest before the fingers still runs
    s = tick(s, noon(START) + 60_000);
    expect(currentLine(s)).toBe(1);
    s = reduce(s, { type: 'count', value: 4 }, noon(START) + 60_000);
    s = reduce(s, { type: 'confirm' }, noon(START) + 60_000); // fingers set 1
    // Knuckles set 2 and the rest before it are passed over: one rest, then fingers set 2.
    expect(s.phase.k).toBe('rest');
    expect(s.steps[s.index + 1]).toMatchObject({ kind: 'amrap', line: 'fingerPushup', set: 1 });
    s = tick(s, noon(START) + 120_000);
    s = reduce(s, { type: 'confirm' }, noon(START) + 120_000);
    expect(s.finished).toBe(true);
    expect(s.results.map((r) => [r.line, r.status, r.sets.length])).toEqual([
      ['knucklePushup', 'pain', 0],
      ['fingerPushup', 'complete', 2],
    ]);
  });

  it('a full week with hand training every morning: the main plan runs exactly as without it', () => {
    const a = makeInput();
    const b = makeInput();
    for (let i = 0; i < 7; i++) hands(b, addDays(START, i), [6, 5], [3, 3]);
    runDays(a, START, 7);
    runDays(b, START, 7);
    const ta = todayAt(a, addDays(START, 7));
    const tb = todayAt(b, addDays(START, 7));
    expect(tb.walk.current.key).toBe(ta.walk.current.key);
    expect(tb.fold.states).toEqual(ta.fold.states);
    expect(tb.prescription.lines).toEqual(ta.prescription.lines);
  });
});
