import { positionShort, type AppCtx } from '../app/context';
import { planDay } from '../plan/plans';
import { LEVEL_LABEL } from '../plan/slots';
import { Icon, type IconName } from './Icon';
import type { Tab } from './TabBar';

const NAV: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'today' },
  { id: 'stats', label: 'Statistics', icon: 'stats' },
  { id: 'logs', label: 'Logs', icon: 'logs' },
];

/** PC view navigation [P12]: the tab bar's places, Settings, where you are in the plan, and the streak. */
export function Sidebar({
  ctx,
  tab,
  settingsOpen,
  onTab,
  onSettings,
}: {
  ctx: AppCtx;
  tab: Tab;
  settingsOpen: boolean;
  onTab: (t: Tab) => void;
  onSettings: () => void;
}) {
  const w = ctx.today.walk;
  const cur = w.current;
  const t = planDay(cur.plan, cur.pos.day);
  const streak = ctx.stats.streak;
  const what =
    w.status === 'cycleComplete'
      ? 'Cycle complete'
      : w.status === 'doneToday'
        ? 'Done for today'
        : cur.kind === 'off'
          ? 'Rest day'
          : ctx.today.prescription.title;

  return (
    <aside className="sidebar" aria-label="Main">
      <div className="brand">
        <span className="brand-mark">
          <Icon name="bolt" size={20} strokeWidth={2.2} />
        </span>
        <span>
          <strong>Calisthenics</strong>
          <span className="small muted">Planche and balance</span>
        </span>
      </div>

      <nav className="side-nav">
        {NAV.map((n) => (
          <button key={n.id} aria-current={!settingsOpen && tab === n.id ? 'page' : undefined} onClick={() => onTab(n.id)}>
            <Icon name={n.icon} size={21} />
            {n.label}
          </button>
        ))}
        <button aria-current={settingsOpen ? 'page' : undefined} onClick={onSettings}>
          <Icon name="gear" size={21} />
          Settings
        </button>
      </nav>

      <div className="side-card">
        <div className="eyebrow">Now</div>
        <div className="side-pos">{positionShort(cur)}</div>
        <div className="side-what">{what}</div>
        {w.status === 'due' && cur.kind !== 'off' && (
          <span className={`chip small-chip level-${cur.kind === 'training' ? t.level : cur.kind === 'deload' ? 'easy' : 'hard'}`}>
            {cur.kind === 'training' ? LEVEL_LABEL[t.level] : cur.kind === 'deload' ? 'Deload' : 'Test'}
          </span>
        )}
      </div>

      <div className={`side-card side-streak ${streak.current ? 'lit' : ''}`}>
        <Icon name="flame" size={22} />
        <span>
          <span>
            <strong className="num">{streak.current}</strong> day streak
          </span>
          <span className="small muted">Best {streak.best}</span>
        </span>
      </div>
    </aside>
  );
}
