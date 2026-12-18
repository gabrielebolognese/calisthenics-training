// IndexedDB through Dexie (brief §13). Position, tests and progression state are not stored:
// the engine derives them from sessions, check-ins and events every time.
import Dexie, { type Table } from 'dexie';
import type { LocalDate } from '../engine/dates';
import type { Baselines, CheckIn, EngineEvent, SessionLog, Settings } from '../engine/types';
import type { AudioMode } from '../player/audio';
import type { LiveSession } from '../player/machine';

export interface AppSettings extends Settings {
  sound: boolean;
  voice: boolean;
  audioMode: AudioMode;
}

export interface KvRow {
  key: 'settings' | 'baselines';
  value: unknown;
}

export interface EventRow {
  id?: number;
  event: EngineEvent;
}

export interface LiveRow {
  id: 'live';
  state: LiveSession;
}

/** Cloud backup token and status. Never exported or restored, so a backup can't carry its own key. */
export interface SyncRow {
  key: 'token' | 'state';
  value: unknown;
}

/** GTG ticks for one date: rows × [muscle-up (plan v1, unused), HSPU]. */
export interface GtgRow {
  date: LocalDate;
  ticks: boolean[][];
}

/**
 * Also the schemaVersion written into every snapshot [A15]. 3: sessions carry the plan they were
 * done under [Q12]. 4: skipped days are events [Q16]. 5: plan 4 sessions and hand training [H01] [H02]. 6: backups carry
 * the Taekwondo tab's data too [T03]. 7: plan 5 sessions (planche on Day 1) [K01]. An older app refuses
 * newer backups instead of misreading them (it would replay a plan 5 Day 1 as Push strength).
 */
export const DB_VERSION = 7;

export class CaliDB extends Dexie {
  kv!: Table<KvRow, string>;
  sessions!: Table<SessionLog, string>;
  checkins!: Table<CheckIn, number>;
  events!: Table<EventRow, number>;
  live!: Table<LiveRow, string>;
  gtg!: Table<GtgRow, string>;
  sync!: Table<SyncRow, string>;

  constructor() {
    super('calisthenics');
    this.version(1).stores({
      kv: 'key',
      sessions: 'id, date, startedAt',
      checkins: 'weekSeq',
      events: '++id',
      live: 'id',
      gtg: 'date',
    });
    this.version(2).stores({ sync: 'key' });
    // No table change: versions 3 to 5 only mark the snapshot format (SessionLog.plan, skipDay events, plan 4).
    this.version(3).stores({});
    this.version(4).stores({});
    this.version(5).stores({});
    this.version(6).stores({});
    this.version(DB_VERSION).stores({});
  }
}

export const db = new CaliDB();

export type { Baselines };
