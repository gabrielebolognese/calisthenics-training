import { useState, type ReactNode } from 'react';
import { formatDate, formatLongDate, plural, positionShort, type AppCtx } from '../app/context';
import { removeSkip, saveCheckin, saveGtg } from '../db/repo';
import { cloud, useCloud } from '../cloud';
import { backupFileName, exportJson, shareFile } from '../db/exportImport';
import { localDate } from '../engine/dates';
import { HAND_GAP_MS, HAND_GOAL, HAND_LINES, HAND_MAX_ROUNDS, handName } from '../engine/hands';
import { describeTarget } from '../engine/describe';
import type { Gtg } from '../engine/index';
import { latestTest, week0Points } from '../engine/results';
import type { SessionOptions } from '../engine/rules';
import { weekPreview, type WeekDayPreview } from '../engine/week';
import { isTestKind } from '../plan/blocks';
import { CURRENT_PLAN, planDay } from '../plan/plans';
import { LEVEL_LABEL, type DayLevel } from '../plan/slots';
import { GOALS } from '../plan/targets';
import { warmupSeconds } from '../plan/warmup';
import { Header } from '../ui/Header';
import { Icon } from '../ui/Icon';
import { Sheet } from '../ui/Sheet';
import { Stepper } from '../ui/Stepper';
import { useExportText } from './Backup';

export function Today({
  ctx,
  onStart,
  onExtra,
  onHands,
  options,
  setOptions,
}: {
  ctx: AppCtx;
  onStart: () => void;
  onExtra: () => void;
  onHands: () => void;
  options: SessionOptions;
  setOptions: (o: SessionOptions) => void;
}) {
  const { today } = ctx;
  const w = today.walk;
  const cur = w.current;
  const [checkIn, setCheckIn] = useState<number | null>(null);
  // "Do the next session now" after today's is done: no one-session-a-day limit [Q17].
  const [early, setEarly] = useState(false);
  const [skipAsk, setSkipAsk] = useState(false);
  const cv = useCloud();
  const cloudAlert = cv.hasToken && !cv.busy && (cv.status === 'fewer' || cv.status === 'auth' || cv.status === 'setup');
  const training = w.status === 'due' && cur.kind !== 'off' && today.prescription.lines.length > 0;
  const tomorrow = `Day ${cur.pos.day}, ${cur.kind === 'off' ? 'rest day' : planDay(cur.plan, cur.pos.day).name}`;
  const pc = ctx.view === 'pc';

  const alerts = (today.alerts.length > 0 || cloudAlert) && (
    <div className={pc ? 'pc-alerts stack' : 'stack'} style={pc ? undefined : { marginTop: 16 }}>
      {cloudAlert && <CloudBanner ctx={ctx} />}
      <Alerts ctx={ctx} onCheckIn={setCheckIn} />
    </div>
  );

  // The big card: what today is, and the START button when there is a session.
  let hero: ReactNode;
  let list: ReactNode = null;
  let gtg: ReactNode = today.gtg ? <GtgChecklist ctx={ctx} gtg={today.gtg} /> : null;
  if (w.status === 'cycleComplete') {
    hero = <CycleDone ctx={ctx} />;
    gtg = null;
  } else if (w.status === 'notStarted') {
    hero = (
      <Hero
        ctx={ctx}
        orb={
          <div className="orb orb-quiet">
            <Icon name="calendar" size={46} />
          </div>
        }
        title={`Starts ${formatDate(w.availableFrom)}`}
        foot={`Day 1 is ${planDay(cur.plan, 1).name}. Here is what it looks like.`}
      />
    );
    list = <SessionList ctx={ctx} options={options} setOptions={setOptions} />;
  } else if (w.status === 'doneToday' && !early) {
    hero = (
      <Hero
        ctx={ctx}
        orb={
          <div className="orb orb-done">
            <Icon name="check" size={58} strokeWidth={2.6} />
          </div>
        }
        title="Done for today"
        foot={
          cur.kind === 'off'
            ? `Next: ${tomorrow}. Tomorrow you rest.`
            : `Next: ${tomorrow}. It's up tomorrow, or now if you want another session today.`
        }
      >
        {/* A rest day comes next: nothing to start now; it can be skipped tomorrow [K01]. */}
        {cur.kind !== 'off' && (
          <div className="stack" style={{ marginTop: 16 }}>
            <button className="btn btn-block" onClick={() => setEarly(true)}>
              Do the next session now
            </button>
            <SkipRow ctx={ctx} onSkip={() => setSkipAsk(true)} />
          </div>
        )}
      </Hero>
    );
  } else if (cur.kind === 'off') {
    hero = (
      <Hero
        ctx={ctx}
        orb={
          <div className="orb orb-quiet">
            <Icon name="moon" size={48} />
          </div>
        }
        title="Rest day"
        foot={cur.pos.day === 3 ? 'Off or tricking. Max-effort tricking fits best today or on Day 7.' : 'Full rest. It still counts for your streak.'}
      >
        {cur.pos.day === 3 && cur.plan === 2 && (
          <button className="btn btn-block" style={{ marginTop: 16 }} onClick={onExtra}>
            Optional: 5 min easy handstand practice
          </button>
        )}
        <SkipRest ctx={ctx} />
      </Hero>
    );
  } else {
    const warm = Math.round(warmupSeconds(today.prescription.warmup) / 60);
    hero = (
      <Hero
        ctx={ctx}
        title={today.prescription.title}
        orb={
          <button className="orb orb-go" onClick={onStart} aria-label="Start session">
            <Icon name="play" size={30} />
            <span>START</span>
          </button>
        }
        foot={warm ? `Starts with the ${warm} min warm-up.` : undefined}
        chips
      >
        <SkipRow ctx={ctx} onSkip={() => setSkipAsk(true)} />
      </Hero>
    );
    list = <SessionList ctx={ctx} options={options} setOptions={setOptions} />;
  }

  const hands = <HandCard ctx={ctx} onStart={onHands} />;

  const sheet = (
    <>
      {checkIn !== null && <CheckInSheet ctx={ctx} weekSeq={checkIn} onClose={() => setCheckIn(null)} />}
      {skipAsk && (
        <SkipSheet
          ctx={ctx}
          onClose={() => setSkipAsk(false)}
          onSkipped={() => {
            setSkipAsk(false);
            setEarly(false);
          }}
        />
      )}
    </>
  );

  if (pc) {
    return (
      <div className="screen">
        <Header eyebrow={formatLongDate(today.date)} title="Today" />
        {alerts}
        <div className="pc-grid today-grid">
          <div className="pc-col">
            {hero}
            {hands}
            {gtg}
          </div>
          <div className="pc-col">{list ?? <NextUp ctx={ctx} />}</div>
        </div>
        <WeekPlan ctx={ctx} />
        {sheet}
      </div>
    );
  }

  return (
    <div className="screen">
      <Header eyebrow={formatLongDate(today.date)} title="Today" onSettings={ctx.openSettings} />
      <StreakCard ctx={ctx} training={training} />
      <WeekStrip ctx={ctx} />
      {alerts}
      {hero}
      {hands}
      {list}
      {gtg}
      {sheet}
    </div>
  );
}

/** Hard, easy or abs, for today's chip [P03]. Deload and test days carry their own label. */
function levelOfToday(ctx: AppCtx): { level: DayLevel; label: string } | null {
  const cur = ctx.today.walk.current;
  if (cur.kind !== 'training') return null;
  const level = planDay(cur.plan, cur.pos.day).level;
  return { level, label: LEVEL_LABEL[level] };
}

/** PC view: the whole week, every day with its numbers [P12]. */
function WeekPlan({ ctx }: { ctx: AppCtx }) {
  const days = weekPreview(ctx.today, ctx.input);
  return (
    <section className="section">
      <div className="section-head">
        <h2>This week</h2>
        <span className="small muted">Later days show their numbers as of today</span>
      </div>
      <div className="week-plan">
        {days.map((d) => (
          <WeekCard key={d.key} d={d} />
        ))}
      </div>
    </section>
  );
}

const STATE_LABEL: Record<WeekDayPreview['state'], string> = {
  done: 'Done',
  today: 'Today',
  next: 'Next',
  upcoming: '',
  skipped: 'Skipped',
};

const shortTitle = (t: string) => t.replace(/ \(.*\)$/, '');

function WeekCard({ d }: { d: WeekDayPreview }) {
  const chip = d.legacy
    ? 'Old plan'
    : d.kind === 'deload'
      ? 'Deload'
      : isTestKind(d.kind)
        ? 'Test'
        : LEVEL_LABEL[d.level];
  return (
    <div className={`week-card is-${d.state} level-${d.level}`}>
      <div className="week-card-head">
        <span className="eyebrow">Day {d.day}</span>
        {STATE_LABEL[d.state] && (
          <span className={`week-state is-${d.state}`}>
            {d.state === 'done' && <Icon name="check" size={13} strokeWidth={3} />}
            {STATE_LABEL[d.state]}
          </span>
        )}
      </div>
      <div className="week-card-name">{d.kind === 'off' ? 'Rest' : shortTitle(d.title)}</div>
      <span className={`chip small-chip level-${d.level}`}>{chip}</span>
      {d.lines.length > 0 ? (
        <ul className="week-lines">
          {d.lines.map((l, i) => (
            <li key={i}>
              <span>{l.name}</span>
              {l.what && <span className="num muted">{l.what}</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="small muted week-rest">
          {d.skip && d.kind === 'off'
            ? 'Rest day skipped'
            : d.skip === 'trained'
            ? 'Trained without the app'
            : d.skip
              ? 'Skipped: numbers unchanged'
              : d.day === 3
                ? 'Off or tricking'
                : 'Full rest'}
        </p>
      )}
      {d.minutes > 0 && (
        <div className="week-min small muted">
          <Icon name="clock" size={13} strokeWidth={2.2} /> ~{d.minutes} min
        </div>
      )}
    </div>
  );
}

/** PC view, when today has no session: what the next training day holds. */
function NextUp({ ctx }: { ctx: AppCtx }) {
  const next = weekPreview(ctx.today, ctx.input).find((d) => d.state !== 'done' && d.state !== 'skipped' && d.lines.length > 0);
  if (!next) {
    return (
      <div className="card empty">
        <Icon name="moon" size={30} />
        <p>Nothing left to train this week. The next week starts after Day 7.</p>
      </div>
    );
  }
  return (
    <section className="section next-up">
      <div className="section-head">
        <h2>
          Next: Day {next.day}, {shortTitle(next.title)}
        </h2>
        <span className="small muted">~{next.minutes} min</span>
      </div>
      <ol className="card ex-list">
        {next.lines.map((l, i) => (
          <li key={i} className="ex">
            <span className="ex-n num">{i + 1}</span>
            <span className="ex-name">{l.name}</span>
            <span className="ex-what num">{l.what}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function StreakCard({ ctx, training }: { ctx: AppCtx; training: boolean }) {
  const s = ctx.stats.streak;
  const w = ctx.today.walk;
  const hint = s.today
    ? w.status === 'doneToday'
      ? 'Today’s session is in.'
      : w.current.kind === 'off'
        ? 'Rest day, kept as planned.'
        : 'Today already counts.'
    : s.current
      ? training
        ? `Train today to make it ${s.current + 1}.`
        : 'Rest days count too.'
      : training
        ? 'Train today to start one.'
        : 'Every plan day you keep adds one.';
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

function WeekStrip({ ctx }: { ctx: AppCtx }) {
  return (
    <div className="week" aria-label="This week">
      {ctx.today.strip.map((d) => {
        const t = planDay(ctx.today.walk.done.find((x) => x.key === d.key)?.plan ?? CURRENT_PLAN, d.day);
        return (
        <div key={d.key} className={`wday is-${d.state}`} aria-label={`Day ${d.day}: ${d.state}`}>
          <span className="wday-name">{t.short ?? t.name}</span>
          <span className="wday-dot num">{d.state === 'done' ? <Icon name="check" size={16} strokeWidth={3} /> : d.day}</span>
        </div>
        );
      })}
    </div>
  );
}

function Hero({
  ctx,
  orb,
  title,
  foot,
  chips,
  children,
}: {
  ctx: AppCtx;
  orb: ReactNode;
  title: string;
  foot?: string;
  chips?: boolean;
  children?: ReactNode;
}) {
  const { today } = ctx;
  const cur = today.walk.current;
  const isTest = cur.kind.startsWith('test');
  const label =
    cur.weekKind === 'insertedDeload' ? 'Extra deload week' : isTest ? 'Test week' : cur.weekKind === 'deloadTest' ? 'Deload week' : null;
  const level = levelOfToday(ctx);
  return (
    <section className="hero">
      <div className="eyebrow">{positionShort(cur)}</div>
      <h2 className="hero-title">{title}</h2>
      {chips && (
        <div className="chips">
          {label && <span className={`chip ${isTest ? 'test' : 'deload'}`}>{label}</span>}
          {level && <span className={`chip level-${level.level}`}>{level.label}</span>}
          <span className="chip">
            <Icon name="clock" size={15} strokeWidth={2.2} />~{today.estimatedMinutes} min
          </span>
          <span className="chip">{today.prescription.lines.length} exercises</span>
        </div>
      )}
      <div className="orb-wrap">{orb}</div>
      {foot && <p className="hero-foot">{foot}</p>}
      {children}
    </section>
  );
}

function SessionList({ ctx, options, setOptions }: { ctx: AppCtx; options: SessionOptions; setOptions: (o: SessionOptions) => void }) {
  const p = ctx.today.prescription;
  const hasLight = p.lines.some((l) => l.line === 'plancheLight');
  const light = options.plancheLight ?? 'oneLeg';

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
      {hasLight && (
        <div className="segmented" role="group" aria-label="Light planche">
          {(['oneLeg', 'advTuck'] as const).map((v) => (
            <button key={v} aria-pressed={light === v} onClick={() => setOptions({ ...options, plancheLight: v })}>
              Light planche: {v === 'oneLeg' ? 'one-leg' : 'adv tuck'}
            </button>
          ))}
        </div>
      )}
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
            <span className="ex-what num">
              {describeTarget(l)}
              {l.rir && <div className="small muted">RIR {l.rir}</div>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Banner({ title, text, tone, actions }: { title: string; text?: string; tone?: 'warn' | 'good'; actions: [string, () => void][] }) {
  return (
    <div className={`banner ${tone ?? ''}`}>
      <strong>{title}</strong>
      {text && <div className="small muted">{text}</div>}
      <div className="actions">
        {actions.map(([label, fn], i) => (
          <button key={label} className={`btn btn-small ${i === 0 ? 'btn-primary' : ''}`} style={i === 0 ? { fontSize: 17 } : undefined} onClick={fn}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Only the cloud states that need you; offline and retries stay quiet [A17]. */
function CloudBanner({ ctx }: { ctx: AppCtx }) {
  const v = useCloud();
  const open: [string, () => void][] = [['Open settings', ctx.openSettings]];
  if (v.status === 'fewer') {
    return (
      <Banner
        tone="warn"
        title="Cloud backup paused"
        text={`This phone has ${plural(v.localSessions ?? 0, 'session')}, the backup has ${plural(v.cloudSessions ?? 0, 'session')}, so it wasn’t replaced. Choose which to keep.`}
        actions={open}
      />
    );
  }
  if (v.status === 'auth') return <Banner tone="warn" title="Cloud backup token rejected" text="Paste the token again in Settings." actions={open} />;
  return <Banner tone="warn" title="Cloud backup isn’t working" text={v.message} actions={open} />;
}

function Alerts({ ctx, onCheckIn }: { ctx: AppCtx; onCheckIn: (weekSeq: number) => void }) {
  const { now, today } = ctx;
  const exportText = useExportText(today.alerts.some((a) => a.kind === 'backup'), ctx.data);
  const dismiss = (what: 'deload' | 'longBreak' | 'backup' | 'checkIn') => ctx.addEvent({ type: 'dismiss', at: now, what });
  return (
    <>
      {today.alerts.map((a) => {
        switch (a.kind) {
          case 'checkIn':
            return (
              <Banner key={a.kind} title="Weekly check-in" text="Four quick inputs about last week." actions={[['Fill in', () => onCheckIn(a.weekSeq)], ['Skip', () => void dismiss('checkIn')]]} />
            );
          case 'deload':
            return (
              <Banner
                key={a.kind}
                tone="warn"
                title="Deload recommended"
                text={`${a.reason}. Take the deload week now, then resume where you were.`}
                actions={[
                  ['Start deload week', () => void ctx.addEvent({ type: 'earlyDeload', at: now, beforeKey: today.walk.current.key })],
                  ['Ignore', () => void dismiss('deload')],
                ]}
              />
            );
          case 'longBreak':
            return (
              <Banner
                key={a.kind}
                tone="warn"
                title="Back after a break"
                text={`${a.days} days since your last session. Restart at 80% of your last numbers?`}
                actions={[
                  ['Restart at 80%', () => void ctx.addEvent({ type: 'restart80', at: now })],
                  ['No', () => void dismiss('longBreak')],
                ]}
              />
            );
          case 'backup':
            return (
              <Banner
                key={a.kind}
                title="Test week done"
                text="Export a backup of your data."
                actions={[
                  [
                    'Export',
                    async () => {
                      const r = await shareFile(backupFileName(today.date), exportText ?? (await exportJson()));
                      if (r !== 'cancelled') await dismiss('backup');
                    },
                  ],
                  ['Not now', () => void dismiss('backup')],
                ]}
              />
            );
          case 'gtgAsk':
            return (
              <Banner
                key={a.kind}
                title="4 weeks of GTG"
                text="Keep GTG for another 4 weeks? Drop it the moment it feels like a chore."
                actions={[
                  ['Keep', () => void ctx.addEvent({ type: 'gtgDecision', at: now, keep: true })],
                  [
                    'Stop',
                    () =>
                      void ctx
                        .addEvent({ type: 'gtgDecision', at: now, keep: false })
                        .then(() => ctx.updateSettings({ gtg: false })),
                  ],
                ]}
              />
            );
          default:
            return null;
        }
      })}
    </>
  );
}

function GtgChecklist({ ctx, gtg }: { ctx: AppCtx; gtg: Gtg }) {
  const date = ctx.today.date;
  const stored = ctx.data.gtg.find((g) => g.date === date)?.ticks;
  const ticks = stored ?? Array.from({ length: gtg.rows }, () => [false, false]);
  const toggle = async (i: number, j: number) => {
    const next = ticks.map((r) => [...r]);
    next[i]![j] = !next[i]![j];
    await saveGtg(date, next);
    await ctx.refresh();
  };
  return (
    <div className="card stack" style={{ marginTop: 24 }}>
      <div>
        <strong>GTG: wall HSPU</strong>
        <div className="small muted">No timers, no alarms. Attach each set to something you already do. A missed set doesn't matter.</div>
      </div>
      {ticks.map((r, i) => (
        <div key={i} className="gtg-row" style={{ gridTemplateColumns: '40px 1fr' }}>
          <span className="muted num">{i + 1}</span>
          <button className={`btn ${r[1] ? 'on' : ''}`} onClick={() => void toggle(i, 1)}>
            HSPU × {gtg.hspuReps} {r[1] ? '✓' : ''}
          </button>
        </div>
      ))}
    </div>
  );
}

function CycleDone({ ctx }: { ctx: AppCtx }) {
  const { today } = ctx;
  const w0 = week0Points(ctx.data.baselines);
  const rows = GOALS.filter((g) => w0.some((p) => p.goal === g.id));
  const unit = (u: string) => (u === 's' ? ' s' : '');
  return (
    <>
      <section className="hero">
        <div className="orb-wrap">
          <div className="orb orb-done">
            <Icon name="trophy" size={54} strokeWidth={2.2} />
          </div>
        </div>
        <h2 className="hero-title">Cycle {today.walk.current.pos.cycle - 1} complete</h2>
        <p className="hero-foot">Week 0 against your latest tests. The next cycle uses these tests as its new baselines.</p>
      </section>
      <div className="card">
        <table className="sets">
          <thead>
            <tr>
              <th>Goal</th>
              <th>Week 0</th>
              <th>Now</th>
              <th>Target</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((g) => (
              <tr key={g.id}>
                <td>{g.skill}</td>
                <td className="num">
                  {w0.find((p) => p.goal === g.id)!.value}
                  {unit(g.unit)}
                </td>
                <td className="num">
                  <strong>
                    {latestTest(today.tests, g.id)}
                    {unit(g.unit)}
                  </strong>
                </td>
                <td className="muted">{g.target}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        className="btn btn-primary btn-big btn-block"
        style={{ marginTop: 16 }}
        onClick={() => void ctx.addEvent({ type: 'newCycle', at: ctx.now, cycle: today.walk.current.pos.cycle })}
      >
        Start next cycle
      </button>
    </>
  );
}

/** "08:40", 24 h: fits inside a round box. */
const clockTime = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/**
 * Hand training as grease-the-groove [H05–H08]: 5 boxes, the first 3 the goal. Tapping the next empty
 * box starts a round; it is ticked once the round is logged. Every day, rest days too, next to the
 * day's session and never instead of it. Too soon after the last round (2 h) or after a pain stop,
 * the box asks for a second tap.
 */
function HandCard({ ctx, onStart }: { ctx: AppCtx; onStart: () => void }) {
  const h = ctx.today.hands;
  const n = h.rounds.length;
  const [ask, setAsk] = useState(false);
  const all = n >= HAND_MAX_ROUNDS;
  const early = h.nextAt !== null && ctx.now < h.nextAt;
  const warn = early || h.painToday;
  const tap = () => {
    if (all) return;
    if (warn && !ask) return setAsk(true);
    setAsk(false);
    onStart();
  };
  const reps = (s: (typeof h.rounds)[number], line: string) => {
    const r = s.lines.find((l) => l.line === line);
    return r?.sets.length ? Math.max(...r.sets.map((x) => x.reps ?? 0)) : '–';
  };
  const status = all
    ? 'All 5 rounds done. Rest the hands until tomorrow.'
    : n === 0
      ? `Tap the first box to start round 1. Goal: ${HAND_GOAL} rounds, up to ${HAND_MAX_ROUNDS}.`
      : n < HAND_GOAL
        ? `${HAND_GOAL - n} more to reach today's goal.`
        : `Goal reached. Up to ${HAND_MAX_ROUNDS - n} extra ${HAND_MAX_ROUNDS - n === 1 ? 'round' : 'rounds'} if the hands feel fresh.`;
  const changes = HAND_LINES.filter((id) => h.tomorrow[id].knees !== h.state[id].knees);

  return (
    <section className="section">
      <div className="section-head">
        <h2>Hand training</h2>
        <span className="small muted">
          GTG · {n} of {HAND_GOAL} today
        </span>
      </div>
      <div className="card stack">
        <div className="hand-boxes" role="group" aria-label="Hand training rounds today">
          {Array.from({ length: HAND_MAX_ROUNDS }, (_, i) => {
            const r = h.rounds[i];
            const next = i === n;
            return (
              <button
                key={i}
                className={`hand-box ${i < HAND_GOAL ? 'is-goal' : 'is-extra'} ${r ? 'is-done' : ''} ${next ? 'is-next' : ''} ${next && warn ? 'is-wait' : ''}`}
                disabled={!next}
                onClick={tap}
                aria-label={r ? `Round ${i + 1} done` : next ? `Start round ${i + 1}` : `Round ${i + 1}`}
              >
                <span className="hand-box-mark">
                  {r ? <Icon name="check" size={22} strokeWidth={3} /> : next ? <Icon name={warn ? 'clock' : 'play'} size={18} /> : i + 1}
                </span>
                <span className="hand-box-sub">{r ? clockTime(r.finishedAt) : i < HAND_GOAL ? 'goal' : 'extra'}</span>
              </button>
            );
          })}
        </div>
        <div className="small">
          {status}
          {!all && early && ` Next round from ${clockTime(h.nextAt!)} (${HAND_GAP_MS / 3_600_000} h apart).`}
        </div>
        {ask && (
          <div className="note small">
            {h.painToday
              ? 'A round today was stopped for pain: better to rest the hands until tomorrow.'
              : `Only ${Math.max(1, Math.round((ctx.now - (h.nextAt! - HAND_GAP_MS)) / 60_000))} min since the last round: fingers and knuckles need about ${HAND_GAP_MS / 3_600_000} h.`}{' '}
            Tap the box again to start anyway.
          </div>
        )}
        <ul className="hand-lines">
          {h.prescription.lines.map((l) => (
            <li key={l.line}>
              <div className="row spread">
                <strong>{l.name}</strong>
                <span className="num small">
                  {n ? `Today: ${h.rounds.map((s) => reps(s, l.line)).join(', ')}` : '1 set to max'}
                </span>
              </div>
              <div className="small muted">{l.note}.</div>
            </li>
          ))}
        </ul>
        {changes.length > 0 && (
          <div className="note small">
            From tomorrow: {changes.map((id) => handName(id, h.tomorrow[id])).join(' and ')}.
          </div>
        )}
        <div className="small muted">
          One round (~{h.minutes} min): knuckles to a clean max, a timed rest, fingers to a clean max. The app asks the reps after
          each set. It doesn't replace or count as the day's session.
        </div>
      </div>
    </section>
  );
}

/** "Skip this session", and Undo right after a skip made today [Q16]. */
/**
 * A rest day [K01]: it passes by itself when the date ends. "Train today instead" passes it now, kept
 * like a rest day for the streak, so the next push session is up at once. Undo is on the next hero.
 */
function SkipRest({ ctx }: { ctx: AppCtx }) {
  const cur = ctx.today.walk.current;
  const [ask, setAsk] = useState(false);
  return (
    <div className="skip-row">
      <button
        className="btn btn-ghost btn-small"
        onClick={async () => {
          if (!ask) return setAsk(true);
          await ctx.addEvent({ type: 'skipDay', at: ctx.now, key: cur.key, date: ctx.today.date, trained: true });
          void cloud.auto();
        }}
      >
        {ask ? 'Tap again: skip the rest day and train' : 'Train today instead'}
      </button>
    </div>
  );
}

function SkipRow({ ctx, onSkip }: { ctx: AppCtx; onSkip: () => void }) {
  const last = ctx.today.walk.done.at(-1);
  const undoable = last?.skip && localDate(last.skip.at) === ctx.today.date ? last : null;
  const undo = async () => {
    if (!undoable?.skip) return;
    await removeSkip(undoable.skip.at);
    await ctx.refresh();
    void cloud.auto();
  };
  return (
    <div className="skip-row">
      <button className="btn btn-ghost btn-small" onClick={onSkip}>
        Skip this session
      </button>
      {undoable && (
        <div className="small muted">
          {undoable.kind === 'off'
            ? `Rest day (Day ${undoable.pos.day}) skipped.`
            : `Day ${undoable.pos.day} ${undoable.skip!.trained ? 'marked as trained without the app' : 'skipped'}.`}{' '}
          <button className="link-btn" onClick={() => void undo()}>
            Undo
          </button>
        </div>
      )}
    </div>
  );
}

function SkipSheet({ ctx, onClose, onSkipped }: { ctx: AppCtx; onClose: () => void; onSkipped: () => void }) {
  const cur = ctx.today.walk.current;
  const [busy, setBusy] = useState(false);
  const skip = async (trained: boolean) => {
    if (busy) return;
    setBusy(true);
    await ctx.addEvent({ type: 'skipDay', at: ctx.now, key: cur.key, date: ctx.today.date, trained });
    void cloud.auto();
    onSkipped();
  };
  return (
    <Sheet title={`Skip Day ${cur.pos.day}, ${planDay(cur.plan, cur.pos.day).name}?`} onClose={onClose}>
      <p className="small muted" style={{ margin: 0 }}>
        The app moves on to the next session right away. Nothing is logged for this one, and it never counts as failed: every
        exercise keeps the numbers it has now.
        {isTestKind(cur.kind) && ' No test result is saved, so your goals keep the last test.'}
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

function CheckInSheet({ ctx, weekSeq, onClose }: { ctx: AppCtx; weekSeq: number; onClose: () => void }) {
  const [bodyweight, setBodyweight] = useState('');
  const [sleep, setSleep] = useState('');
  const [nights, setNights] = useState(0);
  const [pain, setPain] = useState(0);
  const [over24, setOver24] = useState(false);
  const [planche, setPlanche] = useState(false);
  const [notes, setNotes] = useState('');
  const num = (s: string) => (s.trim() === '' ? undefined : Number(s.replace(',', '.')));

  const save = async () => {
    await saveCheckin({
      weekSeq,
      at: ctx.now,
      bodyweight: num(bodyweight),
      sleepAvg: num(sleep),
      nightsUnder6: nights,
      painMax: pain,
      painOver24h: pain > 0 && over24,
      planchePain: planche,
      notes: notes.trim() || undefined,
    });
    await ctx.refresh();
    void cloud.auto();
    onClose();
  };

  return (
    <Sheet title="Weekly check-in" onClose={onClose}>
      <div className="two-col">
        <div className="field">
          <label htmlFor="bw">Avg bodyweight (kg)</label>
          <input id="bw" inputMode="decimal" placeholder="optional" value={bodyweight} onChange={(e) => setBodyweight(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="sl">Avg sleep (h)</label>
          <input id="sl" inputMode="decimal" placeholder="optional" value={sleep} onChange={(e) => setSleep(e.target.value)} />
        </div>
      </div>
      <div className="field">
        <label>Nights under 6 h</label>
        <Stepper value={nights} max={7} onChange={setNights} />
      </div>
      <div className="field">
        <label>Worst joint pain (0 to 10)</label>
        <Stepper value={pain} max={10} onChange={setPain} />
      </div>
      {pain > 0 && (
        <label className="toggle">
          <span>Did it last more than 24 h?</span>
          <input type="checkbox" checked={over24} onChange={(e) => setOver24(e.target.checked)} />
        </label>
      )}
      <label className="toggle">
        <span>Planche pain at elbow or shoulder</span>
        <input type="checkbox" checked={planche} onChange={(e) => setPlanche(e.target.checked)} />
      </label>
      <div className="field">
        <label htmlFor="nt">Notes</label>
        <input id="nt" placeholder="optional" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <button className="btn btn-primary btn-block" onClick={() => void save()}>
        Save
      </button>
    </Sheet>
  );
}
