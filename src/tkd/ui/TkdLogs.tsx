// Taekwondo Logs [T07]: every session and GTG set with its sets; tap a set to fix a mis-tap, or delete
// a session. Like Calisthenics → Logs.
import { useState } from 'react';
import { formatDate, formatDuration, useDrill } from '../../app/context';
import { cloud } from '../../cloud';
import { describeTarget } from '../../engine/describe';
import { sessionMs } from '../../engine/stats';
import type { SessionLog, SetResult } from '../../engine/types';
import { EditSet } from '../../screens/Logs';
import { Header } from '../../ui/Header';
import { Icon } from '../../ui/Icon';
import { deleteTkdSession, saveTkdSession } from '../db';
import { builtFor, dayOfKey, isGtgSession } from '../engine';
import { fromPosition } from '../steps';
import { posLabel } from './TkdToday';
import type { TkdCtx } from './TkdApp';

const STATUS: Record<string, string> = { stoppedEarly: 'finished early', pain: 'stopped: pain', skipped: 'not done' };

const whereOf = (s: SessionLog) => {
  if (isGtgSession(s)) return 'GTG';
  const q = dayOfKey(s.key);
  return q ? posLabel(fromPosition(q)) : '';
};

export function TkdLogs({ ctx }: { ctx: TkdCtx }) {
  const [open, setOpen] = useDrill<string>();
  const session = ctx.data.sessions.find((s) => s.id === open);
  if (session) return <Detail ctx={ctx} session={session} onBack={() => setOpen(null)} />;
  const sessions = [...ctx.data.sessions].sort((a, b) => b.startedAt - a.startedAt);
  return (
    <div className="screen">
      <Header eyebrow="Taekwondo" title="Logs" onSettings={ctx.pc ? undefined : ctx.openSettings} />
      {sessions.length === 0 ? (
        <div className="card empty">
          <Icon name="logs" size={30} />
          <p>No sessions yet. They appear here as soon as you finish one, with every set.</p>
        </div>
      ) : (
        <ul className="card rows">
          {sessions.map((s) => {
            const [, m, day] = s.date.split('-').map(Number) as [number, number, number];
            const month = new Date(2000, m - 1, 1).toLocaleDateString(undefined, { month: 'short' });
            return (
              <li key={s.id}>
                <button className="row-btn" onClick={() => setOpen(s.id)}>
                  <span className="date-badge">
                    <span className="num">{day}</span>
                    <span>{month}</span>
                  </span>
                  <span className="row-main">
                    <span className="row-name">{s.title ?? 'Session'}</span>
                    <span className="small muted">{[whereOf(s), formatDuration(sessionMs(s)), s.finishedEarly && 'finished early'].filter(Boolean).join(' · ')}</span>
                  </span>
                  <Icon name="chevron" size={18} className="chev" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Detail({ ctx, session, onBack }: { ctx: TkdCtx; session: SessionLog; onBack: () => void }) {
  const built = builtFor(session);
  const [edit, setEdit] = useState<{ line: number; set: number } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const saveSet = async (li: number, si: number, set: SetResult) => {
    const lines = session.lines.map((r, i) => (i === li ? { ...r, sets: r.sets.map((x, j) => (j === si ? set : x)) } : r));
    await saveTkdSession({ ...session, lines });
    await ctx.refresh();
    void cloud.auto();
    setEdit(null);
  };
  return (
    <div className="screen view">
      <Header onBack={onBack} backLabel="Logs" eyebrow={`${formatDate(session.date)} · ${formatDuration(sessionMs(session))}${session.finishedEarly ? ' · finished early' : ''}`} title={session.title ?? 'Session'} />
      <p className="small muted intro">{whereOf(session)}. Tap a set to fix a mis-tap.</p>
      <div className="stack detail-grid">
        {session.lines.map((r, li) => {
          const p = built?.prescription.lines.find((l) => l.line === r.line);
          return (
            <div className="card" key={r.line}>
              <strong>{p?.name ?? r.line}</strong>
              <div className="small muted" style={{ marginTop: 2 }}>
                Planned: {p ? describeTarget(p) : '–'}
                {r.ball ? ` · ball ${r.ball.cm} cm, ${r.ball.touched}/10 touched` : ''}
                {STATUS[r.status] ? ` · ${STATUS[r.status]}` : ''}
              </div>
              {r.sets.length > 0 && (
                <table className="sets" style={{ marginTop: 8 }}>
                  <tbody>
                    {r.sets.map((s, si) => (
                      <tr key={si} onClick={() => setEdit({ line: li, set: si })} style={{ cursor: 'pointer' }}>
                        <td className="muted">
                          Set {s.set + 1}
                          {s.side ? ` ${s.side}` : ''}
                        </td>
                        <td className="num">{s.seconds !== undefined ? `${s.seconds} s` : r.line.startsWith('tkd.test-') ? `${s.reps ?? 0} cm` : `${s.reps ?? 0} reps`}</td>
                        <td style={{ textAlign: 'right' }}>{s.clean ? <span className="tone-green">✓</span> : <span className="status-repeat">not clean</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {r.attempts && <div className="small">Attempts: {r.attempts.map((a) => (a ? '✓' : '✗')).join(' ')}</div>}
            </div>
          );
        })}
      </div>
      <button
        className="btn btn-danger btn-block"
        style={{ marginTop: 24 }}
        onClick={async () => {
          if (!confirmDelete) return setConfirmDelete(true);
          await deleteTkdSession(session.id);
          await ctx.refresh();
          void cloud.auto();
          onBack();
        }}
      >
        {confirmDelete ? 'Tap again to delete this session' : 'Delete session'}
      </button>
      {edit && <EditSet set={session.lines[edit.line]!.sets[edit.set]!} onClose={() => setEdit(null)} onSave={(s) => void saveSet(edit.line, edit.set, s)} />}
    </div>
  );
}
