import { jest } from '@jest/globals';
import path from 'path';
import os from 'os';

// Use temp dir for DB during tests
const TEST_DB_DIR = path.join(os.tmpdir(), 'port-sentinel-test');

jest.mock('path', () => {
  const actual = jest.requireActual<typeof path>('path');
  return { ...actual };
});

describe('db', () => {
  let getDb: () => import('node:sqlite').DatabaseSync;
  let closeDb: () => void;

  beforeAll(async () => {
    // Override DB_DIR by requiring after setting env
    process.env['PORT_SENTINEL_DB_DIR'] = TEST_DB_DIR;
    const mod = await import('../utils/db.js');
    getDb = mod.getDb;
    closeDb = mod.closeDb;
  });

  afterAll(() => {
    closeDb();
    delete process.env['PORT_SENTINEL_DB_DIR'];
  });

  it('returns a database instance', () => {
    const db = getDb();
    expect(db).toBeDefined();
  });

  it('returns the same instance on subsequent calls', () => {
    const db1 = getDb();
    const db2 = getDb();
    expect(db1).toBe(db2);
  });

  it('has port_aliases table with seeded data', () => {
    const db = getDb();
    const rows = db.prepare('SELECT COUNT(*) as cnt FROM port_aliases').get() as { cnt: number };
    expect(rows.cnt).toBeGreaterThan(0);
  });

  it('closeDb allows re-creation', () => {
    closeDb();
    const db = getDb();
    expect(db).toBeDefined();
  });
});
