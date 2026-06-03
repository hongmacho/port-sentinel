import { getDb } from '../utils/db.js';
import type { PortAlias } from '../types/index.js';

export function getAlias(port: number): string | undefined {
  const db = getDb();
  const row = db
    .prepare('SELECT alias FROM port_aliases WHERE port = ?')
    .get(port) as { alias: string } | undefined;
  return row?.alias;
}

export function getAllAliases(): ReadonlyArray<PortAlias> {
  const db = getDb();
  const rows = db
    .prepare('SELECT port, alias, created_at as createdAt FROM port_aliases ORDER BY port')
    .all() as unknown as PortAlias[];
  return rows;
}

export function setAlias(port: number, alias: string): void {
  const db = getDb();
  db.prepare(
    'INSERT OR REPLACE INTO port_aliases (port, alias) VALUES (?, ?)'
  ).run(port, alias);
}

export function deleteAlias(port: number): boolean {
  const db = getDb();
  const result = db
    .prepare('DELETE FROM port_aliases WHERE port = ?')
    .run(port) as { changes: number };
  return result.changes > 0;
}
