// Taekwondo Statistics [T07]: the calisthenics tiles (time, sessions, reps, holds), then what this
// plan cares about: kicks and spins by movement, the Saturday tests, and the ball heights.
import { useMemo } from 'react';
import { formatDate, formatDuration, formatInt, formatSeconds } from '../../app/context';
import { sessionMs } from '../../engine/stats';
import { Header } from '../../ui/Header';
import { Icon } from '../../ui/Icon';
import { Tile } from '../../ui/Tile';
import { ballHeights, isDaySession, TEST_LABEL, type TestKind } from '../engine';
import { builtFor } from '../engine';
import { totals } from '../volume';
import type { TkdCtx } from './TkdApp';

const TESTS: TestKind[] = ['jump', 'kick.L', 'kick.R', '540', '720', '720rot'];

export function TkdStats({ ctx }: { ctx: TkdCtx }) {
  const sessions = ctx.data.sessions;
  const t = useMemo(() => totals(sessions), [sessions]);
  const ball = useMemo(() => ballHeights(sessions), [sessions]);
  const days = sessions.filter(isDaySession);
  const ms = sessions.reduce((a, s) => a + sessionMs(s), 0);
  const reps = t.movements.filter((m) => !m.sec).reduce((a, m) => a + m.n, 0);
  const names = useMemo(() => {
    const out: Record<string, string> = {};
    for (const s of days) for (const l of builtFor(s)?.prescription.lines ?? []) out[l.line] = l.name;
    return out;
  }, [days]);

  const tests = ctx.today.tests;
  const testRow = (k: TestKind) => {
    const pts = tests.filter((p) => p.kind === k);
    if (!pts.length) return null;
    const last = pts.at(-1)!;
    const best = pts.reduce((a, p) => (p.value > a.value ? p : a));
    const fmt = (v: number, of?: number) => (of ? `${v}/${of}` : `${v} cm`);
    return (
      <li key={k}>
        <div className="row-btn static">
          <span className="row-main">
            <span className="row-name">{TEST_LABEL[k]}</span>
            <span className="small muted">
              Last {fmt(last.value, last.of)} on {formatDate(last.date)} · {pts.length} {pts.length === 1 ? 'test' : 'tests'}
            </span>
          </span>
          <span className="num">{fmt(best.value, best.of)}</span>
        </div>
      </li>
    );
  };

  return (
    <div className="screen">
      <Header eyebrow="Taekwondo" title="Statistics" onSettings={ctx.pc ? undefined : ctx.openSettings} />
      <div className="tiles">
        <Tile icon="clock" tone="cyan" label="Time trained" value={formatDuration(ms)} sub={days.length ? `${formatDuration(ms / Math.max(1, sessions.length))} per session` : 'Starts with your first session'} />
        <Tile icon="checkCircle" tone="green" label="Sessions" value={formatInt(days.length)} sub={`Best streak: ${ctx.streak.best} ${ctx.streak.best === 1 ? 'day' : 'days'}`} />
        <Tile icon="bolt" tone="gold" label="Reps" value={formatInt(reps)} sub="Kicks, jumps and everything else" />
        <Tile icon="hourglass" tone="violet" label="Time holding" value={formatSeconds(t.holdSec)} sub="Stretches and holds" />
      </div>

      {sessions.length === 0 ? (
        <div className="card empty" style={{ marginTop: 16 }}>
          <Icon name="stats" size={30} />
          <p>Nothing yet. Your totals, tests and ball heights fill in from your first session.</p>
        </div>
      ) : (
        <div className="stack" style={{ marginTop: 16 }}>
          <section className="section">
            <div className="section-head">
              <h2>Kicks and spins</h2>
            </div>
            <div className="tiles">
              <Tile label="Kicks" value={formatInt(t.kicks)} sub="Every kick, all months" />
              <Tile label="Jumps" value={formatInt(t.jumps)} sub="Jumps, hops, bounds, sprints" />
              {t.spins.map((s) => (
                <Tile key={s.deg} label={`${s.deg}s`} value={formatInt(s.total)} sub={s.parts.map((p) => `${formatInt(p.n)} ${p.label}`).join(', ') || 'None yet'} />
              ))}
            </div>
          </section>

          {tests.length > 0 && (
            <section className="section">
              <div className="section-head">
                <h2>Tests</h2>
                <span className="small muted">Best on the right</span>
              </div>
              <ul className="card rows">{TESTS.map(testRow)}</ul>
            </section>
          )}

          {Object.keys(ball.now).length > 0 && (
            <section className="section">
              <div className="section-head">
                <h2>Ball height</h2>
                <span className="small muted">Next session</span>
              </div>
              <ul className="card rows">
                {Object.entries(ball.now).map(([line, cm]) => {
                  const h = ball.history[line] ?? [];
                  return (
                    <li key={line}>
                      <div className="row-btn static">
                        <span className="row-main">
                          <span className="row-name">{names[line] ?? line}</span>
                          <span className="small muted">
                            Started at {h[0]?.cm} cm · last time {h.at(-1)?.touched}/10 at {h.at(-1)?.cm} cm
                          </span>
                        </span>
                        <span className="num">{cm} cm</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className="section">
            <div className="section-head">
              <h2>Every movement</h2>
            </div>
            <ul className="card rows">
              {t.movements.map((m) => (
                <li key={`${m.sec}${m.name}`}>
                  <div className="row-btn static">
                    <span className="row-main">
                      <span className="row-name">{m.name}</span>
                    </span>
                    <span className="num">{m.sec ? formatSeconds(m.n) : formatInt(m.n)}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
