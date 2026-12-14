import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from 'idb';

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
  /** Photos kept on the phone, as base64, so they show offline. */
  media: { key: string; value: { path: string; base64: string } };
}
export type Db = IDBPDatabase<Schema>;

/** Separate storage for a preview with made-up data. It's deleted whenever a preview ends or the app starts. */
export const PREVIEW_DB = 'hudfit-preview';
export const deleteDb = (name: string): Promise<void> => deleteDB(name);

export function openDb(name = 'hudfit'): Promise<Db> {
  return openDB<Schema>(name, 2, {
    upgrade(db, from) {
      if (from < 1) {
        db.createObjectStore('kv');
        db.createObjectStore('outbox', { keyPath: 'path' });
        db.createObjectStore('logs', { keyPath: 'id' });
        db.createObjectStore('files', { keyPath: 'path' });
      }
      if (from < 2) db.createObjectStore('media', { keyPath: 'path' });
    },
  });
}
