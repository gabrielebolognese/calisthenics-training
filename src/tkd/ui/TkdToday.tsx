// Taekwondo Today [T01]: the calisthenics Today, on the taekwondo plan. Streak, the week, today's
// session with START, skip and "Do the next session now", the GTG boxes, the month's target.
import { useState, type ReactNode } from 'react';
import { formatLongDate } from '../../app/context';
import { cloud } from '../../cloud';
import { localDate } from '../../engine/dates';
import { describeTarget } from '../../engine/describe';
import { warmupSeconds } from '../../plan/warmup';
import { Header } from '../../ui/Header';
import { Icon } from '../../ui/Icon';
import { Sheet } from '../../ui/Sheet';
import { removeTkdSkip, saveTkdGoals } from '../db';
import { GTG_GAP_MS } from '../engine';
import { getDay, plan, type Pos } from '../plan';
import type { TkdCtx } from './TkdApp';

export const posLabel = (p: Pos) => `Month ${p.month} · Week ${p.week} · Day ${p.day}`;

/** Fits under a dot of the week strip. */
const SHORT: Record<number, string> = { 1: 'Power A', 2: 'Flex', 3: 'Tricks', 4: 'Power B', 5: 'Flex', 6: 'Max', 7: 'GTG' };

const clockTime = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export function TkdToday({ ctx, onStart, onGtg }: { ctx: TkdCtx; onStart: () => void; onGtg: () => void }) {
  const t = ctx.today;
  const w = t.walk;
  const p = t.built.prescription;
  const [early, setEarly] = useState(false);
  const [skipAsk, setSkipAsk] = useState(false);
  const deload = p.kind === 'deload';

  let hero: ReactNode;
  let list: ReactNode = <SessionList ctx={ctx} />;
  if (w.status === 'cycleComplete') {
    hero = (
      <Hero
        ctx={ctx}
        title="Plan complete"
        orb={
          <div className="orb orb-done">
            <Icon name="trophy" size={52} />
          </div>
        }
        foot="All 6 months done. Your logs and statistics stay."
      />
    );
    list = null;
  } else if (w.status === 'doneToday' && !early) {
    hero = (
      <Hero
        ctx={ctx}
        title="Done for today"
        orb={
          <div className="orb orb-done">
            <Icon name="check" size={58} strokeWidth={2.6} />
          </div>
        }
        foot={`Next: Day ${t.pos.day}, ${p.title}. It's up tomorrow, or now if you want another session today.`}
      >
        <div className="stack" style={{ marginTop: 16 }}>
          <button className="btn btn-block" onClick={() => setEarly(true)}>
            Do the next session now
          </button>
          <SkipRow ctx={ctx} onSkip={() => setSkipAsk(true)} />
        </div>
      </Hero>
    );
    list = null;
  } else {
    hero = (
      <Hero
        ctx={ctx}
        title={p.title}
        chips={
          <div className="chips">
            {deload && <span className="chip deload">Deload week</span>}
            <span className="chip">
              <Icon name="clock" size={15} strokeWidth={2.2} />~{t.minutes} min
            </span>
            <span className="chip">{p.lines.length} exercises</span>
          </div>
        }
        orb={
          <button className="orb orb-go" onClick={onStart} aria-label="Start session">
            <Icon name="play" size={30} />
            <span>START</span>
          </button>
        }
        foot={p.warmup.length ? `Starts with the ${Math.round(warmupSeconds(p.warmup) / 60)} min warm-up.` : undefined}
      >
        <SkipRow ctx={ctx} onSkip={() => setSkipAsk(true)} />
      </Hero>
    );
  }

  const gtg = <GtgCard ctx={ctx} onStart={onGtg} />;
  const month = <MonthCard ctx={ctx} />;
  const sheet = skipAsk && (
    <SkipSheet
      ctx={ctx}
      onClose={() => setSkipAsk(false)}
      onSkipped={() => {
        setSkipAsk(false);
        setEarly(false);
      }}
    />
  );

  if (ctx.pc) {
    return (
      <div className="screen">
        <Header eyebrow={formatLongDate(t.date)} title="Today" />
        <div className="pc-grid today-grid">
          <div className="pc-col">
            {hero}
            {gtg}
          </div>
          <div className="pc-col">
            {list}
            {month}
          </div>
        </div>
        {sheet}
      </div>
    );
  }
  return (
    <div className="screen">
      <Header eyebrow={formatLongDate(t.date)} title="Today" onSettings={ctx.openSettings} />
      <StreakCard ctx={ctx} />
      <WeekStrip ctx={ctx} />
      {hero}
      {gtg}
      {list}
      {month}
      {sheet}
    </div>
  );
}

function Hero({ ctx, title, orb, foot, chips, children }: { ctx: TkdCtx; title: string; orb: ReactNode; foot?: string; chips?: ReactNode; children?: ReactNode }) {
  return (
    <section className="hero">
      <div className="eyebrow">{posLabel(ctx.today.pos)}</div>
      <h2 className="hero-title">{title}</h2>
      {chips}
      <div className="orb-wrap">{orb}</div>
      {foot && <p className="hero-foot">{foot}</p>}
      {children}
    </section>
  );
}

function StreakCard({ ctx }: { ctx: TkdCtx }) {
  const s = ctx.streak;
  const w = ctx.today.walk;
  const hint = s.today ? (w.status === 'doneToday' ? 'Today’s session is in.' : 'Today already counts.') : s.current ? `Train today to make it ${s.current + 1}.` : 'Train today to start one.';
  return (
    <div className={`streak ${s.current ? 'lit' : ''}`}>
      <div className="streak-icon">
        <Icon name="flame" size={26} />
      </div>
      <div className="streak-main">
        <div className="streak-num">
          <span className="num">{s.current}</span> day streak
        </div>
        <div className="small muted">{hint}</div>
      </div>
      <div className="streak-best">
        <div className="eyebrow">Best</div>
        <div className="num">{s.best}</div>
      </div>
    </div>
  );
}

function WeekStrip({ ctx }: { ctx: TkdCtx }) {
  return (
    <div className="week" aria-label="This week">
      {ctx.today.strip.map((d) => (
        <div key={d.key} className={`wday is-${d.state}`} aria-label={`Day ${d.day}: ${d.state}`}>
          <span className="wday-name">{SHORT[d.day]}</span>
          <span className="wday-dot num">{d.state === 'done' ? <Icon name="check" size={16} strokeWidth={3} /> : d.day}</span>
        </div>
      ))}
    </div>
  );
}

function SessionList({ ctx }: { ctx: TkdCtx }) {
  const p = ctx.today.built.prescription;
  return (
    <section className="section">
      <div className="section-head">
        <h2>The session</h2>
        <span className="muted small">{p.lines.length} exercises</span>
      </div>
      {p.notes.map((n) => (
        <p key={n} className="small muted note-line">
          {n}
        </p>
      ))}
      <ol className="card ex-list">
        {p.warmup.length > 0 && (
          <li className="ex warm">
            <span className="ex-n">
              <Icon name="bolt" size={15} strokeWidth={2.2} />
            </span>
            <span className="ex-name">
              Warm-up
              <div className="small muted">{Math.round(warmupSeconds(p.warmup) / 60)} min, guided</div>
            </span>
          </li>
        )}
        {p.lines.map((l, i) => (
          <li key={l.line} className="ex">
            <span className="ex-n num">{i + 1}</span>
            <span className="ex-name">
              {l.name}
              {l.note && <div className="small muted">{l.note}</div>}
            </span>
            <span className="ex-what num">{describeTarget(l)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * GTG [T06]: the day's slots from the plan as boxes (time and set letter). Tapping the next one starts
 * that set; it's ticked once logged. 6 is the goal, up to 8 (4 in a deload week). Within 1 h of the
 * last set, or of the main session, the box asks for a second tap.
 */
function GtgCard({ ctx, onStart }: { ctx: TkdCtx; onStart: () => void }) {
  const g = ctx.today.gtg;
  const n = g.rounds.length;
  const [ask, setAsk] = useState(false);
  const wait = g.nextAt !== null && ctx.now < g.nextAt;
  const tap = () => {
    if (!g.next) return;
    if (wait && !ask) return setAsk(true);
    setAsk(false);
    onStart();
  };
  const status = !g.next
    ? `All ${g.slots.length} sets done today.`
    : n < g.goal
      ? `${g.goal - n} more to reach today's goal of ${g.goal}.`
      : `Goal reached. Up to ${g.slots.length - n} more.`;
  return (
    <section className="section">
      <div className="section-head">
        <h2>GTG</h2>
        <span className="small muted">
          {n} of {g.goal} today{g.deload ? ' · deload' : ''}
        </span>
      </div>
      <div className="card stack">
        <div className="hand-boxes tkd-boxes" role="group" aria-label="GTG sets today">
          {g.slots.map((s, i) => {
            const r = g.rounds[i];
            const next = i === n;
            return (
              <button
                key={s.index}
                className={`hand-box ${i < g.goal ? 'is-goal' : 'is-extra'} ${r ? 'is-done' : ''} ${next ? 'is-next' : ''} ${next && wait ? 'is-wait' : ''}`}
                disabled={!next}
                onClick={tap}
                aria-label={r ? `GTG ${s.letter} done` : next ? `Start GTG ${s.letter}` : `GTG ${s.letter}`}
              >
                <span className="hand-box-mark">{r ? <Icon name="check" size={22} strokeWidth={3} /> : s.letter}</span>
                <span className="hand-box-sub">{r ? clockTime(r.finishedAt) : s.time}</span>
              </button>
            );
          })}
        </div>
        <div className="small">
          {status}
          {g.next && wait && ` Next set from ${clockTime(g.nextAt!)}${g.wait === 'session' ? ' (1 h after the session)' : ' (1 h apart)'}.`}
        </div>
        {ask && (
          <div className="note small">
            {g.wait === 'session' ? 'The plan keeps the hour after the main session free of GTG.' : `The plan wants at least ${GTG_GAP_MS / 3_600_000} h between sets.`} Tap the
            box again to start anyway.
          </div>
        )}
        {g.next && (
          <div className="small muted">
            Next: {g.next.letter} ({g.next.label.toLowerCase()}): {g.next.prescription.lines.map((l) => `${l.name} ${describeTarget(l)}`).join(', then ')}. Effort 50 to
            70%, never to failure.
          </div>
        )}
      </div>
    </section>
  );
}

/** The month's target from the plan, its goals with ticks you set yourself. */
function MonthCard({ ctx }: { ctx: TkdCtx }) {
  const month = plan.months[ctx.today.pos.month - 1]!;
  const goals = ctx.data.goals;
  const toggle = async (g: string) => {
    await saveTkdGoals({ ...goals, [`${month.month}:${g}`]: !goals[`${month.month}:${g}`] });
    await ctx.refresh();
    void cloud.auto();
  };
  return (
    <section className="section">
      <div className="section-head">
        <h2>Month {month.month} target</h2>
      </div>
      <div className="card stack">
        {month.goals.map((g) => (
          <label key={g} className="toggle">
            <span>{g}</span>
            <input type="checkbox" checked={!!goals[`${month.month}:${g}`]} onChange={() => void toggle(g)} />
          </label>
        ))}
        {month.targetNote && <div className="small muted">{month.targetNote}</div>}
        <div className="small muted">Today: {getDay(ctx.today.pos).title}. Film every trick set on Wednesday and Saturday.</div>
      </div>
    </section>
  );
}

/** "Skip this session", and Undo for a skip made today [T03]. */
function SkipRow({ ctx, onSkip }: { ctx: TkdCtx; onSkip: () => void }) {
  const last = ctx.today.walk.done.at(-1);
  const undoable = last?.skip && localDate(last.skip.at) === ctx.today.date ? last : null;
  return (
    <div className="skip-row">
      <button className="btn btn-ghost btn-small" onClick={onSkip}>
        Skip this session
      </button>
      {undoable && (
        <div className="small muted">
          Day {undoable.pos.day} {undoable.skip!.trained ? 'marked as trained without the app' : 'skipped'}.{' '}
          <button
            className="link-btn"
            onClick={async () => {
              await removeTkdSkip(undoable.skip!.at);
              await ctx.refresh();
              void cloud.auto();
            }}
          >
            Undo
          </button>
        </div>
      )}
    </div>
  );
}

function SkipSheet({ ctx, onClose, onSkipped }: { ctx: TkdCtx; onClose: () => void; onSkipped: () => void }) {
  const cur = ctx.today.walk.current;
  const [busy, setBusy] = useState(false);
  const skip = async (trained: boolean) => {
    if (busy) return;
    setBusy(true);
    await ctx.addEvent({ type: 'skipDay', at: ctx.now, key: cur.key, date: ctx.today.date, trained });
    onSkipped();
  };
  return (
    <Sheet title={`Skip Day ${cur.pos.day}, ${ctx.today.built.prescription.title}?`} onClose={onClose}>
      <p className="small muted" style={{ margin: 0 }}>
        The app moves on to the next session right away. Nothing is logged for this one and the ball heights stay where they are.
      </p>
      <button className="btn btn-primary btn-block" disabled={busy} onClick={() => void skip(true)}>
        I trained it without the app
      </button>
      <button className="btn btn-block" disabled={busy} onClick={() => void skip(false)}>
        Skip it, I didn't train
      </button>
      <p className="small muted" style={{ margin: 0 }}>
        Trained without the app keeps your streak. You can undo either one today.
      </p>
      <button className="btn btn-ghost btn-block" onClick={onClose}>
        Cancel
      </button>
    </Sheet>
  );
}
