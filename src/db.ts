import Dexie, { type Table } from 'dexie';
import type { Capture, Session } from './model';

export class BrumaDatabase extends Dexie {
  sessions!: Table<Session, string>;
  captures!: Table<Capture, string>;
  constructor() {
    super('bruma');
    this.version(1).stores({
      sessions: 'id, createdAt',
      captures: 'id, sessionId, capturedAt',
    });
  }
}

export const db = new BrumaDatabase();

export async function removeSession(id: string) {
  await db.transaction('rw', db.sessions, db.captures, async () => {
    await db.captures.where('sessionId').equals(id).delete();
    await db.sessions.delete(id);
  });
}
