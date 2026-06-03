import { DatabaseSync } from 'node:sqlite';
import { jest } from '@jest/globals';

// Use in-memory DB for testing
const mockDb = new DatabaseSync(':memory:');
mockDb.exec(`
  CREATE TABLE IF NOT EXISTS port_aliases (
    port INTEGER PRIMARY KEY,
    alias TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

jest.mock('../utils/db.js', () => ({
  getDb: jest.fn().mockReturnValue(mockDb),
  closeDb: jest.fn(),
}));

import { getAlias, getAllAliases, setAlias, deleteAlias } from '../services/alias-manager.js';

describe('alias-manager', () => {
  beforeEach(() => {
    mockDb.exec('DELETE FROM port_aliases');
  });

  describe('setAlias / getAlias', () => {
    it('sets and retrieves an alias', () => {
      setAlias(3000, 'My Dev Server');
      expect(getAlias(3000)).toBe('My Dev Server');
    });

    it('updates existing alias', () => {
      setAlias(3000, 'First');
      setAlias(3000, 'Second');
      expect(getAlias(3000)).toBe('Second');
    });

    it('returns undefined for unknown port', () => {
      expect(getAlias(9999)).toBeUndefined();
    });
  });

  describe('getAllAliases', () => {
    it('returns all aliases sorted by port', () => {
      setAlias(8080, 'Spring');
      setAlias(3000, 'Next.js');
      const aliases = getAllAliases();
      expect(aliases).toHaveLength(2);
      expect(aliases[0]?.port).toBe(3000);
      expect(aliases[1]?.port).toBe(8080);
    });

    it('returns empty array when no aliases', () => {
      expect(getAllAliases()).toHaveLength(0);
    });
  });

  describe('deleteAlias', () => {
    it('deletes existing alias and returns true', () => {
      setAlias(5000, 'Flask');
      expect(deleteAlias(5000)).toBe(true);
      expect(getAlias(5000)).toBeUndefined();
    });

    it('returns false for non-existent alias', () => {
      expect(deleteAlias(9999)).toBe(false);
    });
  });
});
