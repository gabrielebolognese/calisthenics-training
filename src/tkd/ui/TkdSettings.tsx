// Taekwondo Settings [T03]: where you are in the plan. Sound, voice, the screen lock, the layout and
// backups are shared with Calisthenics, so they stay in Calisthenics → Settings.
import { useState } from 'react';
import { Header } from '../../ui/Header';
import { LIMITS, plan } from '../plan';
import { posLabel } from './TkdToday';
import type { TkdCtx } from './TkdApp';

export function TkdSettings({ ctx, onBack }: { ctx: TkdCtx; onBack: () => void }) {
  const cur = ctx.today.pos;
  const [month, setMonth] = useState(cur.month);
  const [week, setWeek] = useState(cur.week);
  const [day, setDay] = useState(cur.day);
  const [ok, setOk] = useState(false);
  const select = (id: string, label: string, value: number, n: number, set: (v: number) => void) => (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => set(Number(e.target.value))}>
        {Array.from({ length: n }, (_, i) => (
          <option key={i} value={i + 1}>
            {i + 1}
          </option>
        ))}
      </select>
    </div>
  );
  return (
    <div className="screen">
      <Header onBack={onBack} eyebrow="Taekwondo" title="Settings" />
      <section>
        <h2>Plan position</h2>
        <div className="card stack">
          <div>
            <strong>{posLabel(cur)}</strong>
            <div className="small muted">{plan.months[cur.month - 1]!.weeks[cur.week - 1]!.days[cur.day - 1]!.title}</div>
          </div>
          <div className="two-col">
            {select('tm', 'Month', month, LIMITS.month, setMonth)}
            {select('tw', 'Week', week, LIMITS.week, setWeek)}
          </div>
          {select('td', 'Day', day, LIMITS.day, setDay)}
          <button
            className="btn btn-block"
            onClick={async () => {
              if (!ok) return setOk(true);
              await ctx.addEvent({ type: 'jump', at: ctx.now, fromKey: ctx.today.walk.current.key, to: { month, week, day } });
              setOk(false);
            }}
          >
            {ok ? `Tap again: move to month ${month}, week ${week}, day ${day}` : 'Shift position'}
          </button>
          <div className="small muted">For corrections only. Days you already logged stay logged.</div>
        </div>
      </section>
      <section>
        <h2>Shared with Calisthenics</h2>
        <div className="card stack">
          <div className="small muted">
            Sound, voice, the screen lock, the PC or phone layout and backups are set once for both tabs, in Calisthenics → Settings. A backup (file or
            cloud) holds Calisthenics and Taekwondo together.
          </div>
        </div>
      </section>
    </div>
  );
}
