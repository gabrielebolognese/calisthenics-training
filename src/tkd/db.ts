// Taekwondo data: its own IndexedDB database next to the calisthenics one, so the calisthenics tables
// are never touched [T03]. Backups (file and cloud) carry both (db/exportImport.ts).
import Dexie, { type Table } from 'dexie';
import type { SessionLog } from '../engine/types';
import type { LiveSession } from '../player/machine';
import type { TkdEvent } from './engine';

export interface TkdEventRow {
  id?: number;
  event: TkdEvent;
}

export interface TkdKvRow {
  key: 'goals';
  value: unknown;
}

export class TkdDB extends Dexie {
  sessions!: Table<SessionLog, string>;
  events!: Table<TkdEventRow, number>;
  live!: Table<{ id: 'live'; state: LiveSession }, string>;
  kv!: Table<TkdKvRow, string>;

  constructor() {
    super('taekwondo');
    this.version(1).stores({ sessions: 'id, date, startedAt', events: '++id', live: 'id', kv: 'key' });
  }
}

export const tkdDb = new TkdDB();

export interface TkdData {
  sessions: SessionLog[];
  events: TkdEvent[];
  live: LiveSession | null;
  /** Month goals ticked, keyed "month:goal". */
  goals: Record<string, boolean>;
}

export async function loadTkd(): Promise<TkdData> {
  const [sessions, events, live, goals] = await Promise.all([
    tkdDb.sessions.orderBy('startedAt').toArray(),
    tkdDb.events.orderBy('id').toArray(),
    tkdDb.live.get('live'),
    tkdDb.kv.get('goals'),
  ]);
  return {
    sessions,
    events: events.map((e) => e.event),
    live: live?.state ?? null,
    goals: (goals?.value as Record<string, boolean> | undefined) ?? {},
  };
}

export const saveTkdLive = (state: LiveSession) => tkdDb.live.put({ id: 'live', state });
export const saveTkdSession = (s: SessionLog) => tkdDb.sessions.put(s);
export const deleteTkdSession = (id: string) => tkdDb.sessions.delete(id);
export const addTkdEvent = (e: TkdEvent) => tkdDb.events.add({ event: e });
export const removeTkdSkip = (at: number) => tkdDb.events.filter((r) => r.event.type === 'skipDay' && r.event.at === at).delete();
export const saveTkdGoals = (goals: Record<string, boolean>) => tkdDb.kv.put({ key: 'goals', value: goals });

export async function finishTkdLive(log: SessionLog): Promise<void> {
  await tkdDb.transaction('rw', tkdDb.sessions, tkdDb.live, async () => {
    await tkdDb.sessions.put(log);
    await tkdDb.live.delete('live');
  });
}

/** Everything but the session in progress: what a backup holds. */
export async function tkdSnapshot(): Promise<{ sessions: SessionLog[]; events: TkdEventRow[]; kv: TkdKvRow[] }> {
  const [sessions, events, kv] = await tkdDb.transaction('r', [tkdDb.sessions, tkdDb.events, tkdDb.kv], () =>
    Promise.all([tkdDb.sessions.toArray(), tkdDb.events.toArray(), tkdDb.kv.toArray()]),
  );
  return { sessions, events, kv };
}

export async function importTkd(t: { sessions: SessionLog[]; events: TkdEventRow[]; kv: TkdKvRow[] }): Promise<void> {
  await tkdDb.transaction('rw', [tkdDb.sessions, tkdDb.events, tkdDb.kv, tkdDb.live], async () => {
    await Promise.all([tkdDb.sessions.clear(), tkdDb.events.clear(), tkdDb.kv.clear(), tkdDb.live.clear()]);
    await tkdDb.sessions.bulkPut(t.sessions);
    await tkdDb.events.bulkPut(t.events);
    await tkdDb.kv.bulkPut(t.kv);
  });
}
