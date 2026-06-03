import chalk from 'chalk';
import Table from 'cli-table3';
import type { PortInfo, OutputFormat } from '../types/index.js';

const STATE_COLOR: Record<string, (s: string) => string> = {
  LISTEN: (s) => chalk.green(s),
  ESTABLISHED: (s) => chalk.yellow(s),
  CLOSE_WAIT: (s) => chalk.red(s),
};

function colorState(state: string): string {
  const fn = STATE_COLOR[state.toUpperCase()];
  return fn ? fn(state) : chalk.gray(state);
}

export function formatPortsTable(ports: ReadonlyArray<PortInfo>): string {
  if (ports.length === 0) {
    return chalk.green('✓ No ports currently in use');
  }

  const table = new Table({
    head: [
      chalk.bold('PORT'),
      chalk.bold('PID'),
      chalk.bold('PROCESS'),
      chalk.bold('PROTO'),
      chalk.bold('STATE'),
      chalk.bold('ALIAS'),
    ],
    style: { head: [], border: [] },
  });

  for (const p of ports) {
    table.push([
      chalk.cyan(String(p.port)),
      chalk.gray(String(p.pid)),
      chalk.white(p.processName),
      chalk.dim(p.protocol),
      colorState(p.state),
      p.alias ? chalk.blue(p.alias) : chalk.dim('—'),
    ]);
  }

  return table.toString();
}

export function formatPortsJson(ports: ReadonlyArray<PortInfo>): string {
  return JSON.stringify(ports, null, 2);
}

export function formatPortsCsv(ports: ReadonlyArray<PortInfo>): string {
  const header = 'port,pid,process,protocol,state,alias';
  const rows = ports.map(
    (p) =>
      `${p.port},${p.pid},${p.processName},${p.protocol},${p.state},${p.alias ?? ''}`
  );
  return [header, ...rows].join('\n');
}

export function formatPorts(
  ports: ReadonlyArray<PortInfo>,
  format: OutputFormat = 'table'
): string {
  if (format === 'json') return formatPortsJson(ports);
  if (format === 'csv') return formatPortsCsv(ports);
  return formatPortsTable(ports);
}
