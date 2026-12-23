export interface Session {
  id: string;
  name: string;
  createdAt: string;
}

export interface Snapshot {
  url: string;
  title: string;
  capturedAt: string;
  html: string;
  text: string;
  truncated: boolean;
}

export interface Capture extends Snapshot {
  id: string;
  sessionId: string;
}

export const SCHEMA_VERSION = 1;

export function createSession(name: string, now = new Date()): Session {
  return {
    id: crypto.randomUUID(),
    name: name.trim().slice(0, 120) || 'Session ' + now.toLocaleString(),
    createdAt: now.toISOString(),
  };
}
