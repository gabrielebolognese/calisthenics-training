// The Taekwondo tab [T01]: the same shell as Calisthenics (Today, Statistics, Logs, Settings, the
// shared player), on the taekwondo plan and its own database.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DAY_MS, newId, useClock, type Dev } from '../../app/context';
import type { useView } from '../../app/view';
import { cloud, startAutoBackup } from '../../cloud';
import { requestPersistence } from '../../db/repo';
import type { AppSettings } from '../../db/schema';
import { localDate } from '../../engine/dates';
import { streak, type Streak } from '../../engine/stats';
import type { SessionLog } from '../../engine/types';
import { startSession, type LiveSession } from '../../player/machine';
import { Player, startGesture } from '../../player/Player';
import { setTraining } from '../../pwa';
import { Icon } from '../../ui/Icon';
import { TabBar, type Tab } from '../../ui/TabBar';
import { addTkdEvent, finishTkdLive, loadTkd, saveTkdLive, type TkdData } from '../db';
import { computeTkdToday, type TkdEvent, type TkdInput, type TkdToday as Today } from '../engine';
import { TkdLogs } from './TkdLogs';
import { TkdSettings } from './TkdSettings';
import { TkdStats } from './TkdStats';
import { TkdSummary } from './TkdSummary';
import { TkdToday, posLabel } from './TkdToday';

export interface TkdCtx {
  data: TkdData;
  input: TkdInput;
  today: Today;
  streak: Streak;
  /** App time in ms (includes the dev date offset). */
  now: number;
  refresh: () => Promise<void>;
  addEvent: (e: TkdEvent) => Promise<void>;
  openSettings: () => void;
  pc: boolean;
}

export function TkdShell({ settings, dev, view, top }: { settings: AppSettings; dev: Dev; view: ReturnType<typeof useView>; top: ReactNode }) {
  const [data, setData] = useState<TkdData | null>(null);
  const refresh = useCallback(async () => setData(await loadTkd()), []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  if (!data) return null;
  return <Inner data={data} refresh={refresh} settings={settings} dev={dev} view={view} top={top} />;
}

function Inner({
  data,
  refresh,
  settings,
  dev,
  view,
  top,
}: {
  data: TkdData;
  refresh: () => Promise<void>;
  settings: AppSettings;
  dev: Dev;
  view: ReturnType<typeof useView>;
  top: ReactNode;
}) {
  const [tab, setTab] = useState<Tab>('today');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [playing, setPlaying] = useState<{ live: LiveSession; resumed: boolean } | null>(() => (data.live ? { live: data.live, resumed: true } : null));
  const [summaryId, setSummaryId] = useState<string | null>(null);
  const clock = useClock();
  const offsetMs = dev.offsetDays * DAY_MS;
  const now = clock + offsetMs;
  const minute = Math.floor(now / 60_000);

  useEffect(() => {
    void requestPersistence();
  }, []);
  // One backup holds both tabs: it runs from whichever tab is open [T03].
  useEffect(() => startAutoBackup(), []);
  useEffect(() => setTraining(playing !== null), [playing]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, settingsOpen]);

  const input: TkdInput = useMemo(() => ({ sessions: data.sessions, events: data.events }), [data]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const today = useMemo(() => computeTkdToday(input, now, localDate(now)), [input, minute]);
  const ctx: TkdCtx = {
    data,
    input,
    today,
    streak: useMemo(() => streak(today), [today]),
    now,
    refresh,
    addEvent: async (e) => {
      await addTkdEvent(e);
      await refresh();
      void cloud.auto();
    },
    openSettings: () => setSettingsOpen(true),
    pc: view.view === 'pc',
  };

  const speed = dev.on ? 10 : 1;
  const begin = (b: { prescription: Today['built']['prescription']; steps: Today['built']['steps'] }) => {
    startGesture(settings);
    setPlaying({
      live: startSession({ id: newId(), key: b.prescription.key, date: today.date, prescription: b.prescription, steps: b.steps, now: Date.now(), speed }),
      resumed: false,
    });
  };

  const finish = async (log: SessionLog) => {
    const shifted = offsetMs ? { ...log, startedAt: log.startedAt + offsetMs, finishedAt: log.finishedAt + offsetMs } : log;
    await finishTkdLive(shifted);
    await refresh();
    void cloud.auto();
    setPlaying(null);
    setSummaryId(log.id);
  };

  if (playing) {
    return (
      <Player
        key={playing.live.id}
        initial={playing.live}
        settings={settings}
        needsGesture={playing.resumed}
        onFinish={finish}
        pc={view.view === 'pc'}
        save={saveTkdLive}
      />
    );
  }
  if (summaryId) {
    const summary = <TkdSummary ctx={ctx} id={summaryId} onClose={() => setSummaryId(null)} />;
    return view.view === 'pc' ? <div className="pc-solo">{summary}</div> : summary;
  }

  const content = (
    <div className="view" key={settingsOpen ? 'settings' : tab}>
      {settingsOpen ? (
        <TkdSettings ctx={ctx} onBack={() => setSettingsOpen(false)} />
      ) : (
        <>
          {tab === 'today' && <TkdToday ctx={ctx} onStart={() => begin(today.built)} onGtg={() => today.gtg.next && begin(today.gtg.next)} />}
          {tab === 'stats' && <TkdStats ctx={ctx} />}
          {tab === 'logs' && <TkdLogs ctx={ctx} />}
        </>
      )}
    </div>
  );

  const go = (t: Tab) => {
    setSettingsOpen(false);
    setTab(t);
  };

  if (view.view === 'pc') {
    const w = today.walk;
    const nav: [Tab, string, 'today' | 'stats' | 'logs'][] = [
      ['today', 'Today', 'today'],
      ['stats', 'Statistics', 'stats'],
      ['logs', 'Logs', 'logs'],
    ];
    return (
      <div className="pc-shell">
        <aside className="sidebar" aria-label="Main">
          <div className="brand">
            <span className="brand-mark">
              <Icon name="bolt" size={20} strokeWidth={2.2} />
            </span>
            <span>
              <strong>Taekwondo</strong>
              <span className="small muted">6-month plan</span>
            </span>
          </div>
          <nav className="side-nav">
            {nav.map(([id, label, icon]) => (
              <button key={id} aria-current={!settingsOpen && tab === id ? 'page' : undefined} onClick={() => go(id)}>
                <Icon name={icon} size={21} />
                {label}
              </button>
            ))}
            <button aria-current={settingsOpen ? 'page' : undefined} onClick={() => setSettingsOpen(true)}>
              <Icon name="gear" size={21} />
              Settings
            </button>
          </nav>
          <div className="side-card">
            <div className="eyebrow">Now</div>
            <div className="side-pos">{posLabel(today.pos)}</div>
            <div className="side-what">
              {w.status === 'cycleComplete' ? 'Plan complete' : w.status === 'doneToday' ? 'Done for today' : today.built.prescription.title}
            </div>
          </div>
          <div className={`side-card side-streak ${ctx.streak.current ? 'lit' : ''}`}>
            <Icon name="flame" size={22} />
            <span>
              <span>
                <strong className="num">{ctx.streak.current}</strong> day streak
              </span>
              <span className="small muted">Best {ctx.streak.best}</span>
            </span>
          </div>
        </aside>
        <main className="pc-main">
          {top}
          {content}
        </main>
      </div>
    );
  }

  return (
    <>
      {top}
      {content}
      <TabBar tab={settingsOpen ? null : tab} onChange={go} />
    </>
  );
}
