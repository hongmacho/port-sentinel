// Uses Node.js built-in sqlite (available since Node 22.5, stable in Node 24)
import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import os from 'os';
import fs from 'fs';

const DB_DIR = path.join(os.homedir(), '.port-sentinel');
const DB_PATH = path.join(DB_DIR, 'aliases.db');

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }

  const db = new DatabaseSync(DB_PATH);

  db.exec(`
    CREATE TABLE IF NOT EXISTS port_aliases (
      port       INTEGER PRIMARY KEY,
      alias      TEXT    NOT NULL,
      created_at TEXT    NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Seed well-known port aliases
  const insert = db.prepare(
    'INSERT OR IGNORE INTO port_aliases (port, alias) VALUES (?, ?)'
  );

  const seeds: Array<[number, string]> = [
    [3000, 'Next.js / React'],
    [3001, 'React (alt)'],
    [4000, 'GraphQL / Nuxt'],
    [5000, 'Flask / Express'],
    [5173, 'Vite'],
    [8080, 'Spring Boot / Java'],
    [8000, 'Django / FastAPI'],
    [4200, 'Angular'],
    [5432, 'PostgreSQL'],
    [3306, 'MySQL'],
    [6379, 'Redis'],
    [27017, 'MongoDB'],
  ];

  for (const [port, alias] of seeds) {
    insert.run(port, alias);
  }

  dbInstance = db;
  return db;
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
