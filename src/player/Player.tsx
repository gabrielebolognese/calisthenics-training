import { useEffect, useRef, useState, type ReactNode } from 'react';
import { saveLive } from '../db/repo';
import type { AppSettings } from '../db/schema';
import { describeTarget } from '../engine/describe';
import { attemptSide, stepLabel, type Step } from '../engine/steps';
import type { SessionLog } from '../engine/types';
import { EFFORT_RULES, STANDARDS } from '../plan/exercises';
import { Icon } from '../ui/Icon';
import { Sheet } from '../ui/Sheet';
import { Stepper } from '../ui/Stepper';
import { beep, unlockAudio } from './audio';
import { countdownCue, transitionCue, type Cue } from './cues';
import {
  currentLine,
  elapsedMs,
  emomRound,
  hasData,
  previousExercise,
  reduce,
  remainingMs,
  tick,
  toSessionLog,
  type Action,
  type LiveSession,
} from './machine';
import { clock, useNow } from './timer';
import { primeVoice, say } from './voice';
import { screenAwake, type AwakeStatus } from './wakeLock';

function play(c: Cue | null) {
  if (!c) return;
  if (c.beep) beep(c.beep);
  if (c.say) say(c.say);
}

function useAwake(): AwakeStatus {
  const [s, setS] = useState<AwakeStatus>(screenAwake.status);
  useEffect(() => {
    const off = screenAwake.subscribe(setS);
    return () => void off();
  }, []);
  return s;
}

/** Everything a tap from the START button has to do: audio, voice, screen lock (brief §7). */
export function startGesture(settings: AppSettings): void {
  unlockAudio(settings.audioMode);
  primeVoice();
  void screenAwake.start();
}

export function Player({
  initial,
  settings,
  needsGesture,
  onFinish,
  pc = false,
  save = saveLive,
}: {
  initial: LiveSession;
  settings: AppSettings;
  /** Resumed after a reload: audio and the screen lock need one tap to come back. */
  needsGesture: boolean;
  onFinish: (log: SessionLog) => void;
  /** PC view: session outline beside the timer, keyboard hints on the buttons [P12]. */
  pc?: boolean;
  /** Where the session in progress is saved: calisthenics by default, taekwondo has its own [T03]. */
  save?: (s: LiveSession) => Promise<unknown>;
}) {
  const [s, setS] = useState(initial);
  const [menu, setMenu] = useState(false);
  const [how, setHow] = useState(false);
  // A paused session reopens on its Paused screen: RESUME is the tap that brings sound back [R02].
  const [gate, setGate] = useState(needsGesture && initial.pausedAt === undefined);
  const paused = s.pausedAt !== undefined;
  const now = useNow(!s.finished && !paused);
  const awake = useAwake();
  const prev = useRef<LiveSession | null>(needsGesture ? initial : null);
  const countdown = useRef({ key: '', ms: null as number | null, round: 0 });
  const finished = useRef(false);

  const dispatch = (a: Action) => setS((cur) => reduce(cur, a, Date.now()));
  const live = useRef(s);
  live.current = s;
  // The screen may lock while paused; Resume is a tap, so it can turn sound and the lock back on.
  const pause = () => {
    dispatch({ type: 'pause' });
    screenAwake.stop();
    setMenu(false);
  };
  const resume = () => {
    startGesture(settings);
    dispatch({ type: 'resume' });
    setMenu(false);
  };

  // Keyboard: Space or Enter does the main action of every step; see keyAction [P12].
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const main = e.key === ' ' || e.key === 'Enter';
      if (gate) {
        if (main) {
          e.preventDefault();
          startGesture(settings);
          setGate(false);
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setMenu((m) => !m);
        return;
      }
      if (menu) return;
      if (live.current.pausedAt !== undefined) {
        if (main) {
          e.preventDefault();
          resume();
        }
        return;
      }
      if ((e.key === '?' || e.key === 'h') && live.current.phase.k !== 'ask') {
        setHow((x) => !x);
        return;
      }
      const a = keyAction(live.current, e.key);
      if (!a) return;
      e.preventDefault();
      (document.activeElement as HTMLElement | null)?.blur?.();
      dispatch(a);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gate, menu, settings]); // eslint-disable-line react-hooks/exhaustive-deps

  // Timers: compare timestamps on every frame.
  useEffect(() => {
    setS((cur) => tick(cur, now));
  }, [now]);

  // Persist every change, cue every transition, hand over when finished.
  useEffect(() => {
    if (!s.finished && (s !== initial || !needsGesture)) void save(s);
    play(transitionCue(prev.current, s));
    prev.current = s;
    if (s.finished && !finished.current) {
      finished.current = true;
      screenAwake.stop();
      onFinish(toSessionLog(s, Date.now()));
    }
  }, [s]); // eslint-disable-line react-hooks/exhaustive-deps

  // While paused every display reads the moment of the pause, so the clocks stand still [R02].
  const at = s.pausedAt ?? now;

  // Countdown beeps, "10 seconds", EMOM rounds.
  useEffect(() => {
    const key = `${s.index}:${s.phase.k}`;
    const cur = { ms: remainingMs(s, at), round: emomRound(s, at) };
    if (countdown.current.key === key) play(countdownCue(s, countdown.current, cur));
    countdown.current = { key, ...cur };
  }, [at, s]);

  // Release the screen lock when leaving the player.
  useEffect(() => () => screenAwake.stop(), []);

  const st = s.steps[s.index];
  const p = s.phase;
  if (!st || s.finished) return <div className="player" />;

  const left = remainingMs(s, at);
  const work = st.kind !== 'rest' && st.kind !== 'warmup' ? st : null;
  const li = currentLine(s);
  const lineName = li !== undefined ? s.prescription.lines[li]?.name : undefined;
  // Taekwondo's stop rule: any exercise can be ended for the day from the menu [T05].
  const stopRule = li !== undefined && s.steps.some((x) => (x.kind === 'reps' || x.kind === 'attempts') && x.lineIndex === li && x.stopRule);

  const title = st.kind === 'warmup' ? 'Warm-up' : st.kind === 'rest' ? (st.reason === 'switch' ? 'Switch' : 'Rest') : st.name;
  const sub = subtitle(st, p, s, at);
  const progress = (s.index / s.steps.length) * 100;

  return (
    <div className={`player phase-${phaseClass(p.k)} ${pc ? 'player-pc' : ''}`}>
      {pc && <Outline s={s} />}
      <div className="player-stage">
      {!paused && (p.k === 'hold' || p.k === 'stopwatch') && (
        <button className="tap-anywhere" aria-label="Stop" onPointerDown={() => dispatch({ type: 'stop' })} />
      )}

      <div className="player-top">
        <div>
          <div className="player-title">{title}</div>
          {sub && <div className="player-sub">{sub}</div>}
        </div>
        <div className="player-icons" style={{ position: 'relative', zIndex: 2 }}>
          <span className={`awake ${awake === 'native' || awake === 'video' ? 'on' : awake === 'failed' ? 'fail' : ''}`}>
            <i /> {awake === 'native' || awake === 'video' ? 'Screen on' : awake === 'failed' ? 'May lock' : 'Screen'}
          </span>
          {!paused && (
            <button className="icon-btn" aria-label="Pause" onClick={pause}>
              <Icon name="pause" size={22} strokeWidth={3} />
            </button>
          )}
          <button className="icon-btn" aria-label="Menu" onClick={() => setMenu(true)}>
            ⋯
          </button>
        </div>
      </div>
      <div className="progress">
        <div style={{ width: `${progress}%` }} />
      </div>
      {awake === 'failed' && <div className="warnline">Screen may lock. Set Auto-Lock to Never while training.</div>}

      {paused ? (
        <Paused s={s} title={title} left={left} onResume={resume} dispatch={dispatch} />
      ) : (
      <>
      <div className="player-main">
        <Main s={s} st={st} now={at} left={left} dispatch={dispatch} />
        {work && p.k !== 'ask' && (
          <>
            <div className="cue">{work.cue}</div>
            {work.note && <div className="note">{work.note}</div>}
            <button className="btn btn-ghost" style={{ position: 'relative', zIndex: 2 }} onClick={() => setHow((h) => !h)}>
              {how ? 'Hide' : 'How?'}
            </button>
            {how && (
              <div className="how">
                <p style={{ marginTop: 0 }}>{STANDARDS[work.standard]}</p>
                {EFFORT_RULES.map((r) => (
                  <div key={r}>· {r}</div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <div className="player-bottom" style={{ position: 'relative', zIndex: 2 }}>
        <Bottom s={s} st={st} dispatch={dispatch} pc={pc} />
        {pc && <div className="keys-help">{keysHelp(s)}</div>}
      </div>
      </>
      )}
      </div>

      {menu && (
        <Sheet title="Session" onClose={() => setMenu(false)}>
          {paused ? (
            <button className="btn btn-primary" onClick={resume}>
              Resume
            </button>
          ) : (
            <button className="btn" onClick={pause}>
              Pause
            </button>
          )}
          {!paused && st.kind === 'warmup' && (
            <button className="btn" onClick={() => (dispatch({ type: 'skipWarmup' }), setMenu(false))}>
              Skip warm-up
            </button>
          )}
          {!paused && lineName && (stopRule || p.k === 'total' || p.k === 'totalRest' || p.k === 'attempt' || p.k === 'attemptRest' || p.k === 'practice') && (
            <button className="btn" onClick={() => (dispatch({ type: 'endLine' }), setMenu(false))}>
              {stopRule ? 'Finish this exercise (stop rule)' : 'Finish this exercise'}
            </button>
          )}
          <RedoButtons s={s} dispatch={dispatch} onDone={() => setMenu(false)} />
          {!paused && lineName && (
            <button className="btn" onClick={() => (dispatch({ type: 'pain' }), setMenu(false))}>
              Stop {lineName} (pain)
            </button>
          )}
          <button className="btn btn-danger" onClick={() => (dispatch({ type: 'finishEarly' }), setMenu(false))}>
            Finish early and save
          </button>
          <button className="btn btn-ghost" onClick={() => setMenu(false)}>
            Close
          </button>
        </Sheet>
      )}

      {gate && (
        <Sheet title="Resume session" onClose={() => undefined}>
          <p className="muted" style={{ margin: 0 }}>
            The session continues where you left it. One tap turns sound and the screen lock back on.
          </p>
          <button
            className="btn btn-primary btn-big"
            onClick={() => {
              startGesture(settings);
              setGate(false);
            }}
          >
            CONTINUE
          </button>
        </Sheet>
      )}
    </div>
  );
}

/** The paused screen [R02]: everything stands still until Resume. */
function Paused({
  s,
  title,
  left,
  onResume,
  dispatch,
}: {
  s: LiveSession;
  title: string;
  left: number | null;
  onResume: () => void;
  dispatch: (a: Action) => void;
}) {
  const elapsed = s.phase.k === 'stopwatch' ? Math.floor(elapsedMs(s, s.pausedAt!) / 1000) : null;
  return (
    <>
      <div className="player-main">
        <div className="kicker">Paused</div>
        <div className="big">{title}</div>
        {left !== null && <div className="huge">{clock(left)}</div>}
        {elapsed !== null && <div className="huge">{elapsed}</div>}
        <div className="next">Every timer is stopped. You can close the app: the session waits here.</div>
      </div>
      <div className="player-bottom stack" style={{ position: 'relative', zIndex: 2 }}>
        <button className="btn btn-primary btn-block btn-big" onClick={onResume}>
          RESUME
        </button>
        <RedoButtons s={s} dispatch={dispatch} onDone={() => undefined} />
        <button className="btn btn-danger btn-block" onClick={() => dispatch({ type: 'finishEarly' })}>
          Finish early and save
        </button>
      </div>
    </>
  );
}

/** "Back to the previous exercise" and "Start the session over", each with a second tap to confirm [R01] [R03]. */
function RedoButtons({ s, dispatch, onDone }: { s: LiveSession; dispatch: (a: Action) => void; onDone: () => void }) {
  const [ask, setAsk] = useState<'back' | 'restart' | null>(null);
  const prev = previousExercise(s);
  const logged = s.results.some(hasData);
  const go = (a: Action) => {
    dispatch(a);
    setAsk(null);
    onDone();
  };
  return (
    <>
      {prev && (
        <button className="btn btn-block" onClick={() => (ask === 'back' ? go({ type: 'prevLine' }) : setAsk('back'))}>
          {ask === 'back' ? `Tap again: back to ${prev.name}` : `Back to ${prev.name}`}
        </button>
      )}
      <button className="btn btn-block" onClick={() => (ask === 'restart' ? go({ type: 'restart' }) : setAsk('restart'))}>
        {ask === 'restart' ? 'Tap again: start over from the warm-up' : 'Start the session over'}
      </button>
      {ask && (
        <div className="small muted">
          {ask === 'back' ? `${prev?.name === 'the warm-up' ? 'The warm-up' : 'That exercise'} starts again from the beginning. ` : 'The session starts again from the warm-up. '}
          {logged
            ? 'Sets you already logged stay saved until you log that exercise again: then the new sets replace them. Stop before that and the old ones are kept.'
            : 'Nothing is logged yet, so nothing changes in your log.'}
        </div>
      )}
    </>
  );
}

function phaseClass(k: LiveSession['phase']['k']): string {
  if (k === 'hold' || k === 'stopwatch' || k === 'emom') return 'hold';
  if (k === 'rest' || k === 'totalRest' || k === 'attemptRest' || k === 'warmup') return 'rest';
  if (k === 'ready') return 'ready';
  return 'work';
}

function subtitle(st: Step, p: LiveSession['phase'], s: LiveSession, now: number): string | null {
  if (st.kind === 'warmup' && p.k === 'warmup') return `${p.item + 1} of ${st.items.length}`;
  if (st.kind === 'rest') return null;
  if (st.kind === 'hold' || st.kind === 'reps') return st.sets > 1 ? `Set ${st.set + 1} of ${st.sets}` : null;
  if (st.kind === 'emom' && p.k === 'emom') return `Round ${emomRound(s, now) + 1} of ${st.rounds}`;
  if (st.kind === 'emom') return `${st.rounds} rounds`;
  if (st.kind === 'totalReps' && (p.k === 'total' || p.k === 'totalRest')) return `Set ${p.sets.length + (p.k === 'total' ? 1 : 0)}`;
  if (st.kind === 'attempts' && (p.k === 'attempt' || p.k === 'attemptRest')) {
    return `Attempt ${p.i + 1} of ${st.count}${st.alternate ? ` · ${attemptSide(p.i) === 'L' ? 'left' : 'right'} arm` : ''}`;
  }
  if (st.kind === 'maxHold' && st.sets > 1) return `Try ${st.set + 1} of ${st.sets}`;
  if (st.kind === 'amrap' && (st.label || (st.sets && st.sets > 1))) {
    return [st.label, st.sets && st.sets > 1 ? `Set ${st.set! + 1} of ${st.sets}` : null].filter(Boolean).join(' · ');
  }
  return null;
}

type MainProps = { s: LiveSession; st: Step; now: number; left: number | null; dispatch: (a: Action) => void };

function Main({ s, st, now, left, dispatch }: MainProps): ReactNode {
  const p = s.phase;
  const secs = left !== null ? Math.ceil(left / 1000) : 0;

  switch (p.k) {
    case 'warmup': {
      if (st.kind !== 'warmup') return null;
      const next = st.items[p.item + 1];
      return (
        <>
          <div className="kicker">Warm-up</div>
          <div className="big">{st.items[p.item]!.name}</div>
          <div className="huge">{clock(left ?? 0)}</div>
          {next && <div className="next">Then: {next.name}</div>}
        </>
      );
    }
    case 'rest':
      return (
        <>
          <div className="kicker">{st.kind === 'rest' && st.reason === 'switch' ? 'Switch' : 'Rest'}</div>
          <div className="huge">{clock(left ?? 0)}</div>
          {st.kind === 'rest' && st.next && <div className="cue">Next: {st.next}</div>}
        </>
      );
    case 'ready':
      return (
        <>
          <div className="kicker">Get in position</div>
          {st.kind === 'hold' && st.sideLabel && <div className="side">{st.sideLabel}</div>}
          <div className="big">
            {st.kind === 'hold' ? `HOLD ${st.seconds} s` : st.kind === 'emom' ? `${st.rounds} × ${st.reps}` : 'MAX HOLD'}
          </div>
          {st.kind === 'maxHold' && st.sideLabel && <div className="side">{st.sideLabel}</div>}
          <div className="huge">{secs}</div>
        </>
      );
    case 'hold':
      return (
        <>
          <div className="kicker">{st.kind === 'hold' && st.phase ? st.phase : 'Hold'}</div>
          {st.kind === 'hold' && st.sideLabel && <div className="side">{st.sideLabel}</div>}
          <div className="huge">{secs}</div>
          <div className="next">Tap anywhere if you break early</div>
        </>
      );
    case 'stopwatch':
      return (
        <>
          <div className="kicker">Max hold</div>
          {st.kind === 'maxHold' && st.sideLabel && <div className="side">{st.sideLabel}</div>}
          <div className="huge">{Math.floor(elapsedMs(s, now) / 1000)}</div>
          <div className="next">Tap anywhere to stop</div>
        </>
      );
    case 'reps': {
      if (st.kind !== 'reps') return null;
      return (
        <>
          {st.load ? <div className="big">+{st.load} kg</div> : null}
          <div className="huge">{st.reps}</div>
          <div className="kicker">{st.unit ?? (st.perSide ? 'per side' : st.reps === 1 ? 'rep' : 'reps')}</div>
          {st.rir && <div className="muted">RIR {st.rir}</div>}
        </>
      );
    }
    case 'adjust': {
      if (st.kind !== 'reps') return null;
      return (
        <div style={{ width: '100%', maxWidth: 360, position: 'relative', zIndex: 2 }} className="stack">
          <div className="kicker">Reps done{st.perSide ? ' per side' : ''}</div>
          <Stepper value={p.reps} max={st.reps} onChange={(v) => dispatch({ type: 'adjust', reps: v })} />
          <label className="toggle card">
            <span>{st.notCleanLabel ?? 'Not clean'}</span>
            <input type="checkbox" checked={!p.clean} onChange={(e) => dispatch({ type: 'adjust', clean: !e.target.checked })} />
          </label>
          {st.endOnNotClean && !p.clean && <div className="note">This ends the exercise for today.</div>}
        </div>
      );
    }
    case 'emom': {
      if (st.kind !== 'emom') return null;
      return (
        <>
          <div className="kicker">Round {emomRound(s, now) + 1} of {st.rounds}</div>
          {st.cues?.length ? <div className="big">{st.cues[emomRound(s, now) % st.cues.length]}</div> : null}
          <div className="huge">{st.reps}</div>
          <div className="kicker">{st.reps === 1 ? 'rep' : 'reps'}</div>
          <div className="big num">{clock(left ?? 0)}</div>
        </>
      );
    }
    case 'total':
    case 'totalRest': {
      if (st.kind !== 'totalReps') return null;
      const done = p.sets.reduce((a, x) => a + (x.reps ?? 0), 0);
      const top = st.topSet && p.sets.length === 0;
      return (
        <>
          <div className="kicker">{top ? 'Top set · RIR 1' : `Total ${st.total} · RIR ${st.rir ?? '2'}`}</div>
          <div className="huge">{st.total - done}</div>
          <div className="kicker">to go</div>
          {p.k === 'totalRest' && <div className="big num" style={{ color: 'var(--rest)' }}>{clock(left ?? 0)}</div>}
          {st.lastSetsUsed && <div className="next">Last time: {st.lastSetsUsed} sets</div>}
          {p.k === 'total' && (
            <div style={{ width: '100%', maxWidth: 360 }}>
              <Stepper value={p.value} min={0} max={st.total} onChange={(v) => dispatch({ type: 'count', value: v })} />
            </div>
          )}
        </>
      );
    }
    case 'count':
      return (
        <>
          <div className="kicker">
            {st.kind === 'amrap' && st.unit ? 'Your best' : 'Max reps'}
            {st.kind === 'amrap' && st.sideLabel ? ` · ${st.sideLabel}` : ''}
          </div>
          <div className="next">
            {st.kind === 'amrap' && st.unit ? `In ${st.unit}` : st.kind === 'amrap' && st.sets ? 'Do the set to max, then enter how many' : 'Clean reps only'}
          </div>
          <div style={{ width: '100%', maxWidth: 360, position: 'relative', zIndex: 2 }} className="stack">
            <Stepper value={p.value} unit={st.kind === 'amrap' ? st.unit : undefined} onChange={(v) => dispatch({ type: 'count', value: v })} />
            {st.kind === 'amrap' && st.unit && (
              <input
                className="num-input"
                inputMode="numeric"
                aria-label={`Type it in ${st.unit}`}
                placeholder={`or type it (${st.unit})`}
                onChange={(e) => {
                  const v = Number(e.target.value.replace(',', '.'));
                  if (Number.isFinite(v)) dispatch({ type: 'count', value: v });
                }}
              />
            )}
          </div>
        </>
      );
    case 'practice':
      return (
        <>
          <div className="kicker">Practice</div>
          <div className="huge">{clock(left ?? 0)}</div>
        </>
      );
    case 'attempt':
    case 'attemptRest':
      if (st.kind !== 'attempts') return null;
      return (
        <>
          <div className="kicker">
            Attempt {p.i + 1} of {st.count}
          </div>
          {st.alternate && <div className="side">{attemptSide(p.i) === 'L' ? 'LEFT ARM' : 'RIGHT ARM'}</div>}
          {st.labels?.[p.i] && <div className="side">{st.labels[p.i]!.toUpperCase()}</div>}
          {p.k === 'attemptRest' ? <div className="huge">{clock(left ?? 0)}</div> : <div className="big">{st.question}</div>}
        </>
      );
    case 'ask':
      return p.queue[0] === 'ball' ? <BallAsk s={s} st={st} dispatch={dispatch} /> : <Ask q={p.queue[0]!} dispatch={dispatch} />;
    default:
      return null;
  }
}

/**
 * Taekwondo ball exercises [T04]: the ball height used today (prefilled with the plan's height) and how
 * many of 10 touched it. 8 or more raises the ball 5 cm next time, under 5 lowers it 5 cm.
 */
function BallAsk({ s, st, dispatch }: { s: LiveSession; st: Step; dispatch: (a: Action) => void }) {
  const ask = st.kind === 'reps' || st.kind === 'attempts' ? st.askBall : undefined;
  const r = st.kind !== 'rest' && st.kind !== 'warmup' ? s.results[st.lineIndex] : undefined;
  const tries = r?.attempts ?? [];
  const [cm, setCm] = useState(ask?.cm ?? 100);
  const [touched, setTouched] = useState(tries.length ? Math.round((tries.filter(Boolean).length / tries.length) * 10) : 8);
  return (
    <div className="stack" style={{ width: '100%', maxWidth: 420, position: 'relative', zIndex: 2 }}>
      <div className="big">The ball</div>
      <div className="kicker">Height today</div>
      <Stepper value={cm} min={0} max={300} step={5} unit="cm" onChange={setCm} />
      <div className="kicker">Touched it, out of 10</div>
      <Stepper value={touched} min={0} max={10} onChange={setTouched} />
      <div className="next">8 or more: up 5 cm next time. Under 5: down 5 cm.</div>
      <button className="btn btn-primary btn-block btn-big" onClick={() => dispatch({ type: 'answer', q: 'ball', value: { cm, touched } })}>
        SAVE
      </button>
    </div>
  );
}

function Ask({ q, dispatch }: { q: 'effort' | 'barHeight' | 'endedBy'; dispatch: (a: Action) => void }) {
  if (q === 'effort') {
    return (
      <div className="stack" style={{ width: '100%', maxWidth: 420 }}>
        <div className="big">How was it?</div>
        <button className="btn btn-block btn-big" onClick={() => dispatch({ type: 'answer', q: 'effort', value: 'easy' })}>
          Easy <kbd className="pc-only">1</kbd>
        </button>
        <button className="btn btn-block btn-big btn-primary" onClick={() => dispatch({ type: 'answer', q: 'effort', value: 'right' })}>
          Right <kbd className="pc-only">2</kbd>
        </button>
        <button className="btn btn-block btn-big" onClick={() => dispatch({ type: 'answer', q: 'effort', value: 'hard' })}>
          Hard <kbd className="pc-only">3</kbd>
        </button>
        <div className="next">Easy: more left than the RIR. Hard: past it, or grinding. Hard repeats next time.</div>
      </div>
    );
  }
  if (q === 'barHeight') {
    return (
      <div className="stack" style={{ width: '100%', maxWidth: 420 }}>
        <div className="big">Bar height?</div>
        {(
          [
            ['chest', 'Chest'],
            ['lowerChest', 'Lower chest'],
            ['waist', 'Waist'],
          ] as const
        ).map(([v, label]) => (
          <button key={v} className="btn btn-block btn-big" onClick={() => dispatch({ type: 'answer', q: 'barHeight', value: v })}>
            {label}
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className="stack" style={{ width: '100%', maxWidth: 420 }}>
      <div className="big">What ended it?</div>
      <button className="btn btn-block btn-big" onClick={() => dispatch({ type: 'answer', q: 'endedBy', value: 'balance' })}>
        Balance <kbd className="pc-only">1</kbd>
      </button>
      <button className="btn btn-block btn-big" onClick={() => dispatch({ type: 'answer', q: 'endedBy', value: 'shoulders' })}>
        Shoulders <kbd className="pc-only">2</kbd>
      </button>
    </div>
  );
}

function Bottom({ s, st, dispatch, pc }: { s: LiveSession; st: Step; dispatch: (a: Action) => void; pc: boolean }): ReactNode {
  const p = s.phase;
  const k = (key: string) => (pc ? <kbd>{key}</kbd> : null);
  switch (p.k) {
    case 'warmup':
      return (
        <div className="secondary-row">
          <button className="btn btn-small" onClick={() => dispatch({ type: 'skip' })}>
            Next item {k('Space')}
          </button>
          <button className="btn btn-small" onClick={() => dispatch({ type: 'skipWarmup' })}>
            Skip warm-up
          </button>
        </div>
      );
    case 'rest':
    case 'totalRest':
    case 'attemptRest':
      return (
        <>
          <div className="secondary-row">
            <button className="btn btn-small" onClick={() => dispatch({ type: 'addRest' })}>
              +15 s {k('+')}
            </button>
            <button className="btn btn-small" onClick={() => dispatch({ type: 'skip' })}>
              Skip {k('Space')}
            </button>
          </div>
        </>
      );
    case 'ready':
      return (
        <div className="secondary-row">
          <button className="btn btn-small" onClick={() => dispatch({ type: 'skip' })}>
            Start now {k('Space')}
          </button>
        </div>
      );
    case 'reps':
      return (
        <>
          <button className="btn btn-primary btn-block btn-big" onClick={() => dispatch({ type: 'done' })}>
            DONE {k('Space')}
          </button>
          <div className="secondary-row">
            <button className="btn btn-ghost" onClick={() => dispatch({ type: 'less' })}>
              Less / not clean {k('L')}
            </button>
          </div>
        </>
      );
    case 'adjust':
      return (
        <>
          <button className="btn btn-primary btn-block btn-big" onClick={() => dispatch({ type: 'confirm' })}>
            SAVE {k('Space')}
          </button>
          <button className="btn btn-ghost" onClick={() => dispatch({ type: 'back' })}>
            Back {k('B')}
          </button>
        </>
      );
    case 'emom':
      return (
        <div className="secondary-row">
          <button className="btn btn-small" onClick={() => dispatch({ type: 'missed' })}>
            Missed {k('M')}
          </button>
          {st.kind === 'emom' && st.endOnNotClean && (
            <button className="btn btn-small btn-danger" onClick={() => dispatch({ type: 'partial' })}>
              {st.notCleanLabel ?? 'Not clean'} {k('P')}
            </button>
          )}
        </div>
      );
    case 'total':
      return (
        <button className="btn btn-primary btn-block btn-big" onClick={() => dispatch({ type: 'confirm' })}>
          SAVE SET {k('Space')}
        </button>
      );
    case 'count':
      return (
        <button className="btn btn-primary btn-block btn-big" onClick={() => dispatch({ type: 'confirm' })}>
          SAVE {k('Space')}
        </button>
      );
    case 'practice':
      return (
        <div className="secondary-row">
          <button className="btn btn-small" onClick={() => dispatch({ type: 'endLine' })}>
            End practice
          </button>
        </div>
      );
    case 'attempt':
      return (
        <div className="two-col">
          <button className="btn btn-big" onClick={() => dispatch({ type: 'attempt', ok: false })}>
            No {k('N')}
          </button>
          <button className="btn btn-big btn-primary" onClick={() => dispatch({ type: 'attempt', ok: true })}>
            Yes {k('Y')}
          </button>
        </div>
      );
    default:
      return st.kind === 'rest' ? <div className="next">{stepLabel(st)}</div> : null;
  }
}

/** Keyboard shortcuts for every step [P12]. Space or Enter is always the main action. */
export function keyAction(s: LiveSession, key: string): Action | null {
  const p = s.phase;
  const st = s.steps[s.index];
  const main = key === ' ' || key === 'Enter';
  const k = key.toLowerCase();
  switch (p.k) {
    case 'warmup':
      return main ? { type: 'skip' } : null;
    case 'rest':
    case 'totalRest':
    case 'attemptRest':
      if (main || k === 's') return { type: 'skip' };
      if (key === '+' || key === '=') return { type: 'addRest' };
      return null;
    case 'ready':
      return main ? { type: 'skip' } : null;
    case 'hold':
    case 'stopwatch':
      return main ? { type: 'stop' } : null;
    case 'reps':
      if (main) return { type: 'done' };
      if (k === 'l') return { type: 'less' };
      return null;
    case 'adjust': {
      if (main) return { type: 'confirm' };
      if (k === 'b' || key === 'Backspace') return { type: 'back' };
      if (k === 'c') return { type: 'adjust', clean: !p.clean };
      const max = st?.kind === 'reps' ? st.reps : p.reps;
      if (key === 'ArrowUp' || key === 'ArrowRight') return { type: 'adjust', reps: Math.min(max, p.reps + 1) };
      if (key === 'ArrowDown' || key === 'ArrowLeft') return { type: 'adjust', reps: Math.max(0, p.reps - 1) };
      return null;
    }
    case 'emom':
      if (k === 'm') return { type: 'missed' };
      if (k === 'p' && st?.kind === 'emom' && st.endOnNotClean) return { type: 'partial' };
      return null;
    case 'total':
    case 'count': {
      if (main) return { type: 'confirm' };
      const max = p.k === 'total' && st?.kind === 'totalReps' ? st.total : Infinity;
      if (key === 'ArrowUp' || key === 'ArrowRight') return { type: 'count', value: Math.min(max, p.value + 1) };
      if (key === 'ArrowDown' || key === 'ArrowLeft') return { type: 'count', value: Math.max(0, p.value - 1) };
      return null;
    }
    case 'attempt':
      if (k === 'y') return { type: 'attempt', ok: true };
      if (k === 'n') return { type: 'attempt', ok: false };
      return null;
    case 'ask': {
      const q = p.queue[0];
      if (q === 'effort') {
        if (key === '1' || k === 'e') return { type: 'answer', q: 'effort', value: 'easy' };
        if (key === '2' || k === 'r') return { type: 'answer', q: 'effort', value: 'right' };
        if (key === '3' || k === 'h') return { type: 'answer', q: 'effort', value: 'hard' };
      }
      if (q === 'endedBy') {
        if (key === '1' || k === 'b') return { type: 'answer', q: 'endedBy', value: 'balance' };
        if (key === '2' || k === 's') return { type: 'answer', q: 'endedBy', value: 'shoulders' };
      }
      return null;
    }
    default:
      return null;
  }
}

function keysHelp(s: LiveSession): string {
  switch (s.phase.k) {
    case 'rest':
    case 'totalRest':
    case 'attemptRest':
      return 'Space: skip rest · +: 15 s more · Esc: menu';
    case 'reps':
      return 'Space: done · L: fewer reps or not clean · Esc: menu';
    case 'adjust':
      return '↑ ↓: reps · C: clean · Space: save · B: back';
    case 'total':
    case 'count':
      return '↑ ↓: reps · Space: save · Esc: menu';
    case 'hold':
    case 'stopwatch':
      return 'Space: stop the hold early · Esc: menu';
    case 'emom':
      return 'M: missed round · Esc: menu';
    case 'ask':
      return 'Number keys answer';
    default:
      return 'Space: next · H: how to do it · Esc: menu (pause, back, start over)';
  }
}

/** PC view: the whole session beside the timer, current exercise highlighted [P12]. */
function Outline({ s }: { s: LiveSession }) {
  const cur = currentLine(s);
  return (
    <aside className="player-outline" aria-label="Session">
      <div className="eyebrow">Session</div>
      <div className="outline-title">{s.prescription.title}</div>
      <ol>
        {s.prescription.lines.map((l, i) => {
          const r = s.results[i];
          // A line being redone shows as not done yet, even though its old sets are still kept [R01].
          const state = i === cur ? 'now' : r && hasData(r) && !s.redo?.includes(i) ? 'done' : cur !== undefined && i < cur ? 'missed' : 'next';
          return (
            <li key={l.line} className={`outline-${state}`}>
              <span className="outline-n num">{state === 'done' ? '✓' : i + 1}</span>
              <span className="outline-main">
                <span className="outline-name">{l.name}</span>
                <span className="small muted num">{describeTarget(l)}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
