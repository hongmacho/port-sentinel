import { execSync } from 'child_process';
import type { PortInfo } from '../types/index.js';
import { getAlias } from './alias-manager.js';

interface LsofEntry {
  pid: number;
  processName: string;
  port: number;
  protocol: 'TCP' | 'UDP';
  state: string;
}

function parseLsofOutput(output: string): ReadonlyArray<LsofEntry> {
  const lines = output.trim().split('\n').slice(1); // skip header
  const entries: LsofEntry[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    const parts = line.trim().split(/\s+/);
    if (parts.length < 9) continue;

    const processName = parts[0] ?? '';
    const pid = parseInt(parts[1] ?? '0', 10);
    const protocol = (parts[7] ?? '').toUpperCase() as 'TCP' | 'UDP';
    const nameField = parts[8] ?? '';
    const state = parts[9] ?? 'LISTEN';

    // Extract port from "host:port" or "*:port"
    const portMatch = nameField.match(/:(\d+)$/);
    if (!portMatch) continue;

    const port = parseInt(portMatch[1] ?? '0', 10);
    if (!port || isNaN(pid)) continue;

    const key = `${pid}:${port}:${protocol}`;
    if (seen.has(key)) continue;
    seen.add(key);

    entries.push({ pid, processName, port, protocol, state });
  }

  return entries;
}

function runLsof(portFilter?: number): string {
  const portArg = portFilter ? `-i :${portFilter}` : '-i -P -n';
  try {
    return execSync(`lsof ${portArg} -sTCP:LISTEN 2>/dev/null`, {
      encoding: 'utf8',
      timeout: 5000,
    });
  } catch {
    return '';
  }
}

export function getOccupiedPorts(): ReadonlyArray<PortInfo> {
  const output = runLsof();
  const entries = parseLsofOutput(output);

  return entries.map((e) => ({
    ...e,
    alias: getAlias(e.port),
  }));
}

export function getPortInfo(port: number): PortInfo | undefined {
  const output = runLsof(port);
  const entries = parseLsofOutput(output);
  const first = entries[0];
  if (!first) return undefined;

  return {
    ...first,
    alias: getAlias(port),
  };
}

export function isPortOccupied(port: number): boolean {
  return getPortInfo(port) !== undefined;
}
