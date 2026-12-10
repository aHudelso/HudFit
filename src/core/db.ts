import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

/** A file waiting to be uploaded. `rev` changes each time the same path is saved again. Photos are stored as `base64`. */
export interface OutboxItem { path: string; text: string; rev: string; base64?: boolean }
/** A copy of a file from the data repo. */
export interface DataFile { path: string; sha: string; text: string }
export interface LogEntry { schemaVersion: 1; id: string; type: string; loggedAt: string; date: string; [key: string]: unknown }

interface Schema extends DBSchema {
  kv: { key: string; value: unknown };
  outbox: { key: string; value: OutboxItem };
  logs: { key: string; value: LogEntry };
  files: { key: string; value: DataFile };
}
export type Db = IDBPDatabase<Schema>;

export function openDb(name = 'hudfit'): Promise<Db> {
  return openDB<Schema>(name, 1, {
    upgrade(db) {
      db.createObjectStore('kv');
      db.createObjectStore('outbox', { keyPath: 'path' });
      db.createObjectStore('logs', { keyPath: 'id' });
      db.createObjectStore('files', { keyPath: 'path' });
    },
  });
}
