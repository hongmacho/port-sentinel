import { formatPorts, formatPortsJson, formatPortsCsv } from '../utils/formatter.js';
import type { PortInfo } from '../types/index.js';

const mockPorts: PortInfo[] = [
  {
    port: 3000,
    pid: 12345,
    processName: 'node',
    protocol: 'TCP',
    state: 'LISTEN',
    alias: 'Next.js / React',
  },
  {
    port: 8080,
    pid: 9876,
    processName: 'java',
    protocol: 'TCP',
    state: 'LISTEN',
  },
];

describe('formatter', () => {
  describe('formatPorts table', () => {
    it('renders table with port data', () => {
      const output = formatPorts(mockPorts, 'table');
      expect(output).toContain('3000');
      expect(output).toContain('node');
      expect(output).toContain('8080');
    });

    it('shows "No ports" message for empty list', () => {
      const output = formatPorts([], 'table');
      expect(output).toContain('No ports');
    });
  });

  describe('formatPortsJson', () => {
    it('returns valid JSON with port data', () => {
      const output = formatPortsJson(mockPorts);
      const parsed = JSON.parse(output) as PortInfo[];
      expect(parsed).toHaveLength(2);
      expect(parsed[0]?.port).toBe(3000);
    });
  });

  describe('formatPortsCsv', () => {
    it('includes header row', () => {
      const output = formatPortsCsv(mockPorts);
      expect(output).toContain('port,pid,process');
    });

    it('includes port data rows', () => {
      const output = formatPortsCsv(mockPorts);
      expect(output).toContain('3000,12345,node');
      expect(output).toContain('8080,9876,java');
    });
  });

  describe('formatPorts routing', () => {
    it('routes json format correctly', () => {
      const output = formatPorts(mockPorts, 'json');
      expect(() => JSON.parse(output)).not.toThrow();
    });

    it('routes csv format correctly', () => {
      const output = formatPorts(mockPorts, 'csv');
      expect(output).toContain('port,pid');
    });
  });
});
