import { execSync } from 'child_process';
import type { KillResult } from '../types/index.js';
import { getPortInfo, isPortOccupied } from './port-detector.js';

export function killPort(port: number): KillResult {
  const portInfo = getPortInfo(port);

  if (!portInfo) {
    return { port, pid: 0, success: false, error: `Port ${port} is not in use` };
  }

  try {
    execSync(`kill -9 ${portInfo.pid} 2>/dev/null`, { timeout: 3000 });

    // Verify the port is now free
    const stillOccupied = isPortOccupied(port);
    if (stillOccupied) {
      return {
        port,
        pid: portInfo.pid,
        success: false,
        error: `Process ${portInfo.pid} killed but port ${port} still in use`,
      };
    }

    return { port, pid: portInfo.pid, success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { port, pid: portInfo.pid, success: false, error: message };
  }
}
