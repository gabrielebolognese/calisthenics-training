// The taekwondo plan on this app's engine and player [T01–T07].
import { describe, expect, it } from 'vitest';
import { checkSnapshot } from '../../db/exportImport';
import { addDays, type LocalDate } from '../../engine/dates';
import { describeTarget } from '../../engine/describe';
import { streak } from '../../engine/stats';
import type { Step } from '../../engine/steps';
import type { SessionLog } from '../../engine/types';
import { reduce, startSession, tick, toSessionLog, type Action, type LiveSession } from '../../player/machine';
import { ballHeights, computeTkdToday, extractTests, GTG_GAP_MS, nextBall, tkdWalk, type TkdInput } from '../engine';
import { LIMITS, nextPos, START, type Pos } from '../plan';
import { buildDay, keyOf } from '../steps';
import { sessionVolume, totals } from '../volume';

const DAY0: LocalDate = '2027-03-01';
const noon = (d: LocalDate) => {
  const [y, m, day] = d.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, day, 12).getTime();
};
const empty = (): TkdInput => ({ sessions: [], events: [] });
const fixedRng = () => 0.42;

function phaseEnd(s: LiveSession): number | null {
  const p = s.phase;
  const st = s.steps[s.index];
  if ('endsAt' in p) return p.endsAt;
  if (p.k === 'emom' && st?.kind === 'emom') return p.startedAt + st.rounds * st.intervalSec * 1000;
  return null;
}

/** Plays a session as planned: timers run out, every rep set Done, every attempt Yes, ball 100 cm 8/10. */
function play(s0: LiveSession, now0: number, ball = { cm: 100, touched: 8 }): { s: LiveSession; now: number } {
  let s = s0;
  let now = now0;
  for (let guard = 0; guard < 20_000 && !s.finished; guard++) {
    const end = phaseEnd(s);
    if (end !== null) {
      now = Math.max(now, end);
      s = tick(s, now);
      continue;
    }
    const p = s.phase;
    const a: Action | null =
      p.k === 'reps' ? { type: 'done' }
      : p.k === 'count' ? (s = reduce(s, { type: 'count', value: 60 }, now), { type: 'confirm' })
      : p.k === 'attempt' ? { type: 'attempt', ok: true }
      : p.k === 'ask' && p.queue[0] === 'ball' ? { type: 'answer', q: 'ball', value: ball }
      : p.k === 'stopwatch' ? { type: 'stop' }
      : null;
    if (!a) throw new Error(`Stuck in ${p.k} at ${s.steps[s.index]?.kind}`);
    s = reduce(s, a, now);
  }
  return { s, now };
}

/** Trains the current day on `date` through the player. */
function train(input: TkdInput, date: LocalDate, ball?: { cm: number; touched: number }): SessionLog {
  const t = computeTkdToday(input, noon(date), date);
  const { prescription, steps } = buildDay(t.pos, { ball: t.ball, rng: fixedRng });
  const live = startSession({ id: `t${input.sessions.length}`, key: prescription.key, date, prescription, steps, now: noon(date) });
  const { s, now } = play(live, noon(date), ball);
  const log = toSessionLog(s, now);
  input.sessions.push(log);
  return log;
}

const allDays = (): Pos[] => {
  const out: Pos[] = [];
  for (let p: Pos | null = START; p; p = nextPos(p)) out.push(p);
  return out;
};

const kinds = (steps: Step[]) => steps.map((s) => (s.kind === 'rest' ? `rest:${s.reason}` : s.kind));

describe('the taekwondo plan as data [T02]', () => {
  it('6 months, 4 weeks each, 7 days a week; every day builds and every rest says what comes next', () => {
    const days = allDays();
    expect(days).toHaveLength(LIMITS.month * 4 * 7);
    for (const p of days) {
      const { prescription, steps } = buildDay(p, { ball: {}, rng: fixedRng });
      expect(prescription.lines.length).toBeGreaterThan(0);
      expect(prescription.lines.at(-1)!.restAfterSec).toBe(0);
      for (const s of steps) {
        if (s.kind === 'rest') expect(s.next).not.toBe('');
        if (s.kind !== 'rest' && s.kind !== 'warmup') expect(prescription.lines[s.lineIndex]!.line).toBe(s.line);
      }
    }
  });

  it('every one of the 168 days runs to the end in the player, every exercise complete', () => {
    for (const p of allDays()) {
      const { prescription, steps } = buildDay(p, { ball: {}, rng: fixedRng });
      const live = startSession({ id: keyOf(p), key: keyOf(p), date: DAY0, prescription, steps, now: noon(DAY0) });
      const { s } = play(live, noon(DAY0));
      expect(s.finished).toBe(true);
      expect(s.results.filter((r) => r.status !== 'complete').map((r) => `${keyOf(p)} ${r.line}`)).toEqual([]);
    }
  });

  it('Day 1, Power A: warm-up, then the plan\'s exercises as rep sets, per-side work as "per side", rests from the plan', () => {
    const { prescription: p, steps } = buildDay(START, { ball: {} });
    expect(p.title).toBe('Power A');
    expect(p.lines.slice(0, 5).map((l) => [l.line, l.name, describeTarget(l), l.restSec])).toEqual([
      ['tkd.snap-down-to-max-jump', 'Snap-down to max jump', '4×4', 120],
      ['tkd.pause-jump', 'Pause jump', '3×3', 120],
      ['tkd.weighted-pistol', 'Weighted pistol', '3×5 per leg', 120],
      ['tkd.single-leg-hip-thrust', 'Single-leg hip thrust', '3×8 per leg', 120],
      ['tkd.sliding-leg-curl', 'Sliding leg curl, both legs', '3×6', 120],
    ]);
    expect(p.lines[0]!.cue).toBe('Rise on your toes, drop fast into a quarter squat, jump at once');
    expect(steps[0]!.kind).toBe('warmup');
    expect(steps[0]!.kind === 'warmup' && steps[0].items.map((i) => [i.name, i.seconds])).toEqual([
      ['Jog', 180],
      ['Pogos 3×20', 120],
      ['Leg swings 15 per direction per side', 120],
      ['Arm swing jumps 4×3', 30],
    ]);
    const pistol = steps.find((s) => s.kind === 'reps' && s.line === 'tkd.weighted-pistol');
    expect(pistol).toMatchObject({ reps: 5, perSide: true, unit: 'per side', stopRule: true, set: 0, sets: 3 });
    expect(p.notes).toContain('Stop rule: 3 reps in a row under 90% of your session best and that exercise is done for the day (menu ⋯ → Finish this exercise).');
  });

  it('the hip block runs item by item, set by set, with a short switch between items', () => {
    const { prescription: p, steps } = buildDay(START, { ball: {} });
    const hip = p.lines.filter((l) => l.line.startsWith('tkd.hip-block-'));
    expect(hip.map((l) => [l.name, describeTarget(l)])).toEqual([
      ['Hanging knee raise to tight tuck', '3×8'],
      ['Lying straight-leg raise above 90° (2 s hold)', '3×8 per side'],
      ['Side-lying abduction', '3×10 per side'],
      ['Copenhagen plank', '3×15 s per side'],
      ['Disc woodchop', '3×6 per side'],
    ]);
    const first = steps.findIndex((s) => s.kind !== 'rest' && s.kind !== 'warmup' && s.line.startsWith('tkd.hip-block-'));
    expect(kinds(steps.slice(first, first + 11))).toEqual(['reps', 'rest:switch', 'reps', 'rest:switch', 'reps', 'rest:switch', 'hold', 'rest:switch', 'hold', 'rest:switch', 'reps']);
  });

  it('Day 2: PNF phases back to back, the superset alternates, the pancake ends with its hold, ball kicks ask about the ball', () => {
    const { prescription: p, steps } = buildDay({ month: 1, week: 1, day: 2 }, { ball: {} });
    const side = steps.filter((s) => s.kind === 'hold' && s.line === 'tkd.side-split-pnf');
    expect(side.slice(0, 3).map((s) => s.kind === 'hold' && [s.seconds, s.phase, !!s.chain])).toEqual([
      [30, 'Hold', false],
      [6, 'Push into floor', true],
      [20, 'Deeper', true],
    ]);
    expect(side).toHaveLength(9);
    const front = steps.filter((s) => s.kind === 'hold' && s.line === 'tkd.front-split-pnf');
    expect(front.slice(0, 6).map((s) => s.kind === 'hold' && s.side)).toEqual(['L', 'L', 'L', 'R', 'R', 'R']);
    const lifts = steps.filter((s) => s.kind === 'reps' && (s.line === 'tkd.pike-lift' || s.line === 'tkd.straddle-lift')).map((s) => s.kind !== 'rest' && s.kind !== 'warmup' && s.line);
    expect(lifts).toEqual(['tkd.pike-lift', 'tkd.straddle-lift', 'tkd.pike-lift', 'tkd.straddle-lift', 'tkd.pike-lift', 'tkd.straddle-lift']);
    const pancake = steps.filter((s) => s.kind !== 'rest' && s.kind !== 'warmup' && s.line === 'tkd.pancake-good-morning');
    expect(pancake.at(-1)).toMatchObject({ kind: 'hold', seconds: 60, phase: 'Final hold' });
    const slow = steps.filter((s) => s.kind === 'reps' && s.line === 'tkd.slow-chambered-kicks-to-ball');
    expect(slow.map((s) => s.kind === 'reps' && [s.unit, !!s.askBall])).toEqual([
      ['per kick, per side', false],
      ['per kick, per side', false],
      ['per kick, per side', true],
    ]);
    expect(p.lines.find((l) => l.line === 'tkd.slow-chambered-kicks-to-ball')!.note).toMatch(/Set the ball where you touch it 8 times out of 10/);
  });

  it('Day 6: moving ball rounds in a shuffled order, the EMOM with its kick, the tests in cm and landed', () => {
    const { steps } = buildDay({ month: 1, week: 1, day: 6 }, { ball: {}, rng: fixedRng });
    const ball = steps.find((s) => s.kind === 'attempts' && s.line === 'tkd.moving-ball');
    expect(ball).toMatchObject({ count: 5, question: 'Touched the ball?', askBall: {} });
    expect(ball!.kind === 'attempts' && ball!.labels!.every((l) => l.split(' → ').sort().join() === '540,Roundhouse,Spinning hook')).toBe(true);
    expect(steps.find((s) => s.kind === 'emom')).toMatchObject({ rounds: 12, reps: 1, intervalSec: 60, cues: ['540'] });
    expect(steps.filter((s) => s.kind === 'amrap').map((s) => s.kind === 'amrap' && [s.line, s.side, s.unit])).toEqual([
      ['tkd.test-jump', undefined, 'cm'],
      ['tkd.test-kick', 'L', 'cm'],
      ['tkd.test-kick', 'R', 'cm'],
    ]);
    expect(steps.find((s) => s.kind === 'attempts' && s.line === 'tkd.test-540')).toMatchObject({ count: 10, question: 'Landed?' });
  });

  it('Day 7 is the 10 minute block; week 4 is a deload with half the sets', () => {
    expect(buildDay({ month: 1, week: 1, day: 7 }, { ball: {} }).steps.map((s) => s.kind)).toEqual(['practice']);
    const w1 = buildDay({ month: 1, week: 1, day: 1 }, { ball: {} }).prescription;
    const w4 = buildDay({ month: 1, week: 4, day: 1 }, { ball: {} }).prescription;
    expect([w1.kind, w4.kind]).toEqual(['training', 'deload']);
    expect(w4.notes).toContain('Deload week: half the sets, same effort.');
    expect([describeTarget(w1.lines[0]!), describeTarget(w4.lines[0]!)]).toEqual(['4×4', '2×4']);
  });
});

describe('which day is today [T03]', () => {
  it('starts fresh at month 1, week 1, day 1, due at once', () => {
    const t = computeTkdToday(empty(), noon(DAY0), DAY0);
    expect(t.walk.status).toBe('due');
    expect(t.pos).toEqual({ month: 1, week: 1, day: 1 });
    expect(t.built.prescription.title).toBe('Power A');
    expect(t.walk.done).toEqual([]);
  });

  it('after a session the next day is up tomorrow, or now; skips and position shifts work like calisthenics', () => {
    const input = empty();
    train(input, DAY0);
    let t = computeTkdToday(input, noon(DAY0), DAY0);
    expect([t.walk.status, t.pos.day]).toEqual(['doneToday', 2]);
    train(input, DAY0); // "Do the next session now"
    t = computeTkdToday(input, noon(DAY0), DAY0);
    expect(t.pos.day).toBe(3);
    input.events.push({ type: 'skipDay', at: noon(DAY0), key: t.walk.current.key, date: DAY0, trained: true });
    t = computeTkdToday(input, noon(DAY0), DAY0);
    expect(t.pos.day).toBe(4);
    expect(t.walk.done.map((d) => [d.pos.day, !!d.session, d.skip?.trained])).toEqual([
      [1, true, undefined],
      [2, true, undefined],
      [3, false, true],
    ]);
    expect(streak(t).today).toBe(true);
    input.events.push({ type: 'jump', at: noon(DAY0) + 1, fromKey: t.walk.current.key, to: { month: 2, week: 1, day: 1 } });
    expect(computeTkdToday(input, noon(DAY0), DAY0).pos).toEqual({ month: 2, week: 1, day: 1 });
  });

  it('rolls weeks after Day 7 and months after week 4, and ends after month 6', () => {
    const input = empty();
    let date = DAY0;
    for (let i = 0; i < 28; i++) {
      input.events.push({ type: 'skipDay', at: i, key: tkdWalk(input, date).current.key, date, trained: false });
      date = addDays(date, 1);
    }
    expect(computeTkdToday(input, noon(date), date).pos).toEqual({ month: 2, week: 1, day: 1 });
    for (let i = 28; i < 168; i++) input.events.push({ type: 'skipDay', at: i, key: tkdWalk(input, date).current.key, date, trained: false });
    expect(tkdWalk(input, date).status).toBe('cycleComplete');
  });
});

describe('the ball height moves by the plan\'s rule [T04]', () => {
  it('8 or more of 10 raises it 5 cm, under 5 lowers it 5 cm, otherwise it stays', () => {
    expect([nextBall(100, 10), nextBall(100, 8), nextBall(100, 7), nextBall(100, 5), nextBall(100, 4), nextBall(100, 0)]).toEqual([105, 105, 100, 100, 95, 95]);
  });

  it('the height you enter is remembered per exercise and the next session starts there', () => {
    const input = empty();
    train(input, DAY0); // Day 1: no ball
    train(input, addDays(DAY0, 1), { cm: 120, touched: 8 }); // Day 2: slow and fast kicks to the ball
    const now = ballHeights(input.sessions).now;
    expect(now['tkd.slow-chambered-kicks-to-ball']).toBe(125);
    expect(now['tkd.fast-kicks-to-ball']).toBe(125);
    // Day 5 is the next flexibility day with the same exercises.
    let date = addDays(DAY0, 2);
    for (let i = 0; i < 2; i++, date = addDays(date, 1)) train(input, date, { cm: 125, touched: 4 });
    const t = computeTkdToday(input, noon(date), date);
    expect(t.pos.day).toBe(5);
    const slow = t.built.steps.filter((s) => s.kind === 'reps' && s.line === 'tkd.slow-chambered-kicks-to-ball').at(-1);
    expect(slow).toMatchObject({ askBall: { cm: 125 } });
    expect(t.built.prescription.lines.find((l) => l.line === 'tkd.slow-chambered-kicks-to-ball')!.note).toBe('Ball at 125 cm');
  });
});

describe('tests, GTG and totals [T06] [T07]', () => {
  it('Saturday tests are logged in the session and prefill next time', () => {
    const input = empty();
    for (let i = 0; i < 6; i++) train(input, addDays(DAY0, i));
    const tests = extractTests(input.sessions);
    expect(tests.map((x) => [x.kind, x.value, x.of])).toEqual([
      ['jump', 60, undefined],
      ['kick.L', 60, undefined],
      ['kick.R', 60, undefined],
      ['540', 10, 10],
    ]);
  });

  it('GTG: the day\'s slots from the plan (Mon and Thu without D), 6 of 8 the goal, 4 in a deload week', () => {
    const t1 = computeTkdToday(empty(), noon(DAY0), DAY0).gtg;
    expect(t1.slots.map((s) => s.letter).join('')).toBe('ABCABCAB');
    expect(t1.slots[0]).toMatchObject({ time: '06:15', label: 'Front' });
    expect(t1.goal).toBe(6);
    expect(t1.next!.prescription.title).toBe('GTG A: Front · 06:15');
    expect(kinds(t1.next!.steps)).toEqual(['hold', 'rest:switch', 'hold', 'rest:switch', 'reps']);
    const input = empty();
    train(input, DAY0);
    const t2 = computeTkdToday(input, noon(addDays(DAY0, 1)), addDays(DAY0, 1)).gtg;
    expect(t2.slots.map((s) => s.letter).join('')).toBe('ABCDABCA');
    input.events.push({ type: 'jump', at: 1, fromKey: 'c1-w1-d2', to: { month: 1, week: 4, day: 2 } });
    const t3 = computeTkdToday(input, noon(addDays(DAY0, 1)), addDays(DAY0, 1)).gtg;
    expect([t3.slots.length, t3.goal, t3.deload]).toEqual([4, 4, true]);
  });

  it('GTG: a set ticks a box; the next is due 1 h later, and not within 1 h after the main session', () => {
    const input = empty();
    const t = computeTkdToday(input, noon(DAY0), DAY0);
    const g = t.gtg.next!;
    const live = startSession({ id: 'g1', key: g.prescription.key, date: DAY0, prescription: g.prescription, steps: g.steps, now: noon(DAY0) - 6 * 3_600_000 });
    const { s, now } = play(live, noon(DAY0) - 6 * 3_600_000);
    input.sessions.push(toSessionLog(s, now));
    let gt = computeTkdToday(input, now + 60_000, DAY0).gtg;
    expect(gt.rounds).toHaveLength(1);
    expect(gt.nextAt).toBe(now + GTG_GAP_MS);
    expect(gt.wait).toBe('gap');
    expect(gt.next!.letter).toBe('B');
    const day = train(input, DAY0);
    gt = computeTkdToday(input, day.finishedAt + 60_000, DAY0).gtg;
    expect(gt.wait).toBe('session');
  });

  it('totals add the same movement across names: 540 kicks from the 540 sets, the EMOM, the test and the moving ball', () => {
    const input = empty();
    for (let i = 0; i < 6; i++) train(input, addDays(DAY0, i));
    const day3 = sessionVolume(input.sessions[2]!);
    expect(day3['r:540 kick']).toBe(15);
    const t = totals(input.sessions);
    const kicks540 = t.spins.find((s) => s.deg === '540')!;
    // Day 3: 5×3; Day 6: EMOM 12, test 10, moving ball 5 rounds.
    expect(kicks540.parts.find((p) => p.label === 'kicks')!.n).toBe(15 + 12 + 10 + 5);
    // Slow and fast kicks: 3 sets × 5 per kick per side × 2 sides = 30 each, on Days 2 and 5; plus 5 moving-ball rounds.
    expect(t.movements.find((m) => m.name === 'Roundhouse kick')!.n).toBe(30 * 4 + 5);
    expect(t.holdSec).toBeGreaterThan(0);
  });

  it('backups carry the taekwondo part as it is; older backups without one still read', () => {
    const base = { format: 'calisthenics-backup', schemaVersion: 5, exportedAt: '', kv: [], sessions: [], checkins: [], events: [], gtg: [] };
    expect(checkSnapshot(base).tkd).toBeUndefined();
    const tkd = { sessions: [{ id: 'x' }], events: [], kv: [] };
    expect(checkSnapshot({ ...base, schemaVersion: 6, tkd }).tkd).toEqual(tkd);
  });
});
