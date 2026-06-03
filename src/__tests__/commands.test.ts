import { jest } from '@jest/globals';

const mockPortInfo = {
  port: 3000, pid: 12345, processName: 'node',
  protocol: 'TCP' as const, state: 'LISTEN', alias: 'Next.js',
};

jest.mock('../services/port-detector.js', () => ({
  getOccupiedPorts: jest.fn().mockReturnValue([mockPortInfo]),
  getPortInfo: jest.fn().mockReturnValue(mockPortInfo),
  isPortOccupied: jest.fn().mockReturnValue(true),
}));

jest.mock('../services/process-killer.js', () => ({
  killPort: jest.fn().mockReturnValue({ port: 3000, pid: 12345, success: true }),
}));

jest.mock('../services/alias-manager.js', () => ({
  getAllAliases: jest.fn().mockReturnValue([{ port: 3000, alias: 'Next.js', createdAt: '' }]),
  setAlias: jest.fn(),
  deleteAlias: jest.fn().mockReturnValue(true),
  getAlias: jest.fn().mockReturnValue('Next.js'),
}));

import { createPortsCommand } from '../commands/ports.js';
import { createKillCommand } from '../commands/kill.js';
import { createCheckCommand } from '../commands/check.js';
import { createAliasCommand } from '../commands/alias.js';
import { getOccupiedPorts } from '../services/port-detector.js';
import { killPort } from '../services/process-killer.js';
import { Command } from 'commander';

function makeProgram(sub: Command): Command {
  const prog = new Command();
  prog.exitOverride();
  prog.addCommand(sub);
  return prog;
}

describe('commands', () => {
  let consoleSpy: jest.SpiedFunction<typeof console.log>;
  let errorSpy: jest.SpiedFunction<typeof console.error>;

  beforeEach(() => {
    consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleSpy.mockRestore();
    errorSpy.mockRestore();
    jest.clearAllMocks();
  });

  describe('ports command', () => {
    it('lists occupied ports', () => {
      const prog = makeProgram(createPortsCommand());
      prog.parse(['node', 'ps', 'ports']);
      expect(getOccupiedPorts).toHaveBeenCalled();
      expect(consoleSpy).toHaveBeenCalled();
    });

    it('outputs json format', () => {
      const prog = makeProgram(createPortsCommand());
      prog.parse(['node', 'ps', 'ports', '--format', 'json']);
      expect(consoleSpy).toHaveBeenCalled();
    });

    it('filters by port number', () => {
      const prog = makeProgram(createPortsCommand());
      prog.parse(['node', 'ps', 'ports', '--port', '3000']);
      expect(consoleSpy).toHaveBeenCalled();
    });
  });

  describe('kill command', () => {
    it('kills an occupied port', () => {
      const prog = makeProgram(createKillCommand());
      prog.parse(['node', 'ps', 'kill', '3000']);
      expect(killPort).toHaveBeenCalledWith(3000);
    });

    it('exits with error on invalid port', () => {
      const prog = makeProgram(createKillCommand());
      const exitSpy = jest.spyOn(process, 'exit').mockImplementation(() => { throw new Error('exit'); });
      expect(() => prog.parse(['node', 'ps', 'kill', 'abc'])).toThrow();
      exitSpy.mockRestore();
    });
  });

  describe('check command', () => {
    it('reports port as occupied', () => {
      const prog = makeProgram(createCheckCommand());
      const exitSpy = jest.spyOn(process, 'exit').mockImplementation(() => { throw new Error('exit'); });
      expect(() => prog.parse(['node', 'ps', 'check', '3000'])).toThrow();
      exitSpy.mockRestore();
    });

    it('outputs json format', () => {
      const prog = makeProgram(createCheckCommand());
      const exitSpy = jest.spyOn(process, 'exit').mockImplementation(() => { throw new Error('exit'); });
      expect(() => prog.parse(['node', 'ps', 'check', '3000', '--format', 'json'])).toThrow();
      exitSpy.mockRestore();
    });
  });

  describe('alias command', () => {
    it('lists aliases', () => {
      const prog = makeProgram(createAliasCommand());
      prog.parse(['node', 'ps', 'alias', 'list']);
      expect(consoleSpy).toHaveBeenCalled();
    });

    it('sets an alias', () => {
      const { setAlias } = jest.requireMock('../services/alias-manager.js') as { setAlias: jest.Mock };
      const prog = makeProgram(createAliasCommand());
      prog.parse(['node', 'ps', 'alias', 'set', '3000', 'My Server']);
      expect(setAlias).toHaveBeenCalledWith(3000, 'My Server');
    });

    it('deletes an alias', () => {
      const { deleteAlias } = jest.requireMock('../services/alias-manager.js') as { deleteAlias: jest.Mock };
      const prog = makeProgram(createAliasCommand());
      prog.parse(['node', 'ps', 'alias', 'delete', '3000']);
      expect(deleteAlias).toHaveBeenCalledWith(3000);
    });
  });
});
