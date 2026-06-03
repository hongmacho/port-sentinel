import { jest } from '@jest/globals';

jest.mock('child_process', () => ({
  execSync: jest.fn(),
}));

jest.mock('../services/alias-manager.js', () => ({
  getAlias: jest.fn().mockReturnValue(undefined),
}));

import { execSync } from 'child_process';
import { getOccupiedPorts, getPortInfo, isPortOccupied } from '../services/port-detector.js';

const mockedExecSync = execSync as jest.MockedFunction<typeof execSync>;

const SAMPLE_LSOF = `COMMAND     PID  USER   FD   TYPE DEVICE SIZE/OFF NODE NAME
node      12345 user  123u  IPv4  12345      0t0  TCP *:3000 (LISTEN)
java       9876 user   56u  IPv4   9876      0t0  TCP *:8080 (LISTEN)`;

describe('port-detector', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getOccupiedPorts', () => {
    it('returns parsed port list', () => {
      mockedExecSync.mockReturnValue(SAMPLE_LSOF);
      const ports = getOccupiedPorts();
      expect(ports.length).toBeGreaterThanOrEqual(1);
      const p3000 = ports.find((p) => p.port === 3000);
      expect(p3000).toBeDefined();
      expect(p3000?.pid).toBe(12345);
      expect(p3000?.processName).toBe('node');
    });

    it('returns empty array when lsof output is empty', () => {
      mockedExecSync.mockReturnValue('');
      const ports = getOccupiedPorts();
      expect(ports).toEqual([]);
    });
  });

  describe('getPortInfo', () => {
    it('returns port info for occupied port', () => {
      mockedExecSync.mockReturnValue(SAMPLE_LSOF);
      const info = getPortInfo(3000);
      expect(info).toBeDefined();
      expect(info?.port).toBe(3000);
    });

    it('returns undefined for free port', () => {
      mockedExecSync.mockReturnValue('');
      const info = getPortInfo(9999);
      expect(info).toBeUndefined();
    });
  });

  describe('isPortOccupied', () => {
    it('returns true when port is in use', () => {
      mockedExecSync.mockReturnValue(SAMPLE_LSOF);
      expect(isPortOccupied(3000)).toBe(true);
    });

    it('returns false when port is free', () => {
      mockedExecSync.mockReturnValue('');
      expect(isPortOccupied(9999)).toBe(false);
    });
  });
});
