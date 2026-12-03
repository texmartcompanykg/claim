// Хранилище сервера: SQLite в папке DATA_DIR (по умолчанию ./data). Спецификации с планшетов и решения проверяющих.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import type { Intake } from '../app/src/data.ts';

export type Status = 'review' | 'queued' | 'sent' | 'error' | 'redo' | 'rejected';
export type Note = { time: string; who: string; text: string };
export type Decision = { kind: 'accept' | 'redo' | 'reject'; who: string; time: string; comment: string };
export type Rec = { guid: string; number: string; login: string; intake: Intake; level: string; status: Status; error: string; notes: Note[]; decision?: Decision; attempts: number; nextTry: number; createdAt: string; sentAt?: string };

const dir = process.env.DATA_DIR ?? './data';
mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(`${dir}/specifikator.db`);
db.exec(`CREATE TABLE IF NOT EXISTS intakes (guid TEXT PRIMARY KEY, number TEXT, status TEXT, data TEXT NOT NULL, created_at TEXT)`);

export function save(r: Rec) {
  db.prepare('INSERT INTO intakes (guid, number, status, data, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(guid) DO UPDATE SET number = excluded.number, status = excluded.status, data = excluded.data')
    .run(r.guid, r.number, r.status, JSON.stringify(r), r.createdAt);
}
export const get = (guid: string): Rec | undefined => {
  const row = db.prepare('SELECT data FROM intakes WHERE guid = ?').get(guid) as { data: string } | undefined;
  return row ? JSON.parse(row.data) : undefined;
};
export const list = (statuses?: Status[]): Rec[] => {
  const rows = (statuses
    ? db.prepare(`SELECT data FROM intakes WHERE status IN (${statuses.map(() => '?').join(',')}) ORDER BY created_at DESC LIMIT 500`).all(...statuses)
    : db.prepare('SELECT data FROM intakes ORDER BY created_at DESC LIMIT 500').all()) as { data: string }[];
  return rows.map((x) => JSON.parse(x.data));
};
