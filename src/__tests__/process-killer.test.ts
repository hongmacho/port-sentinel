import { jest } from '@jest/globals';

jest.mock('child_process', () => ({ execSync: jest.fn() }));
jest.mock('../services/port-detector.js', () => ({
  getPortInfo: jest.fn(),
  isPortOccupied: jest.fn(),
}));

import { execSync } from 'child_process';
import { getPortInfo, isPortOccupied } from '../services/port-detector.js';
import { killPort } from '../services/process-killer.js';
import type { PortInfo } from '../types/index.js';

const mockedExecSync = execSync as jest.MockedFunction<typeof execSync>;
const mockedGetPortInfo = getPortInfo as jest.MockedFunction<typeof getPortInfo>;
const mockedIsPortOccupied = isPortOccupied as jest.MockedFunction<typeof isPortOccupied>;

const mockPortInfo: PortInfo = {
  port: 3000, pid: 12345, processName: 'node', protocol: 'TCP', state: 'LISTEN',
};

describe('process-killer', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns success when port is killed', () => {
    mockedGetPortInfo.mockReturnValue(mockPortInfo);
    mockedIsPortOccupied.mockReturnValue(false);
    mockedExecSync.mockReturnValue('');

    const result = killPort(3000);
    expect(result.success).toBe(true);
    expect(result.pid).toBe(12345);
  });

  it('returns error when port is not in use', () => {
    mockedGetPortInfo.mockReturnValue(undefined);
    const result = killPort(9999);
    expect(result.success).toBe(false);
    expect(result.error).toContain('not in use');
  });

  it('returns error when port is still occupied after kill', () => {
    mockedGetPortInfo.mockReturnValue(mockPortInfo);
    mockedIsPortOccupied.mockReturnValue(true);
    mockedExecSync.mockReturnValue('');

    const result = killPort(3000);
    expect(result.success).toBe(false);
    expect(result.error).toContain('still in use');
  });

  it('returns error when kill command throws', () => {
    mockedGetPortInfo.mockReturnValue(mockPortInfo);
    mockedExecSync.mockImplementation(() => { throw new Error('Permission denied'); });

    const result = killPort(3000);
    expect(result.success).toBe(false);
    expect(result.error).toContain('Permission denied');
  });
});
