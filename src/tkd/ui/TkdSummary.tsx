// After a taekwondo session or GTG set [T07]: like the calisthenics summary. What it added up to,
// each exercise done or not, and the ball heights for next time.
import { formatDuration, formatInt, formatSeconds } from '../../app/context';
import { sessionMs } from '../../engine/stats';
import { Icon } from '../../ui/Icon';
import { Tile } from '../../ui/Tile';
import { builtFor, isGtgSession, nextBall } from '../engine';
import { sessionVolume } from '../volume';
import type { TkdCtx } from './TkdApp';

export function TkdSummary({ ctx, id, onClose }: { ctx: TkdCtx; id: string; onClose: () => void }) {
  const session = ctx.data.sessions.find((s) => s.id === id);
  if (!session) return null;
  const built = builtFor(session);
  const vol = sessionVolume(session);
  const reps = Object.entries(vol).filter(([k]) => k.startsWith('r:')).reduce((a, [, n]) => a + n, 0);
  const held = Object.entries(vol).filter(([k]) => k.startsWith('s:')).reduce((a, [, n]) => a + n, 0);
  const gtg = isGtgSession(session);
  const g = ctx.today.gtg;

  return (
    <div className="screen no-tabs">
      <section className="hero">
        <div className="orb-wrap">
          <div className="orb orb-done pop">
            <Icon name="check" size={58} strokeWidth={2.6} />
          </div>
        </div>
        <h1 className="hero-title">{gtg ? 'GTG set done' : 'Session saved'}</h1>
        {session.finishedEarly && <p className="hero-foot">Finished early. What you did is saved.</p>}
        {!session.finishedEarly && ctx.streak.current > 0 && !gtg && (
          <div className="chips center">
            <span className="chip flame">
              <Icon name="flame" size={15} strokeWidth={2.2} />
              {ctx.streak.current} day streak
            </span>
          </div>
        )}
      </section>

      <div className="tiles three">
        <Tile icon="clock" tone="cyan" label="Time" value={formatDuration(sessionMs(session))} />
        <Tile icon="bolt" tone="gold" label="Reps" value={formatInt(reps)} />
        <Tile icon="hourglass" tone="violet" label="Held" value={formatSeconds(held)} />
      </div>

      <ul className="card rows" style={{ marginTop: 16 }}>
        {session.lines.map((r) => {
          const p = built?.prescription.lines.find((l) => l.line === r.line);
          const done = r.status !== 'skipped';
          const next = r.ball ? nextBall(r.ball.cm, r.ball.touched) : null;
          return (
            <li key={r.line}>
              <div className="row-btn static">
                <span className="row-main">
                  <span className="row-name">{p?.name ?? r.line}</span>
                  {r.ball && next !== null && (
                    <span className="small muted">
                      {r.ball.touched}/10 at {r.ball.cm} cm. Next time: {next} cm
                    </span>
                  )}
                </span>
                <span className={done ? (next !== null && next > r.ball!.cm ? 'status-progressed' : 'status-done') : 'status-skipped'}>
                  {!done ? '– Not done' : next !== null && next > r.ball!.cm ? '↑ Ball up' : next !== null && next < r.ball!.cm ? '↓ Ball down' : '✓ Done'}
                </span>
              </div>
            </li>
          );
        })}
        {gtg && (
          <li>
            <p className="small muted" style={{ margin: '8px 0' }}>
              {g.rounds.length} of {g.goal} GTG sets today. GTG is on top of the plan: today's session is still there.
            </p>
          </li>
        )}
      </ul>
      <button className="btn btn-primary btn-big btn-block" style={{ marginTop: 20 }} onClick={onClose}>
        Done
      </button>
    </div>
  );
}
