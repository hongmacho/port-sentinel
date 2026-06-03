import { Command } from 'commander';
import chalk from 'chalk';
import { getOccupiedPorts } from '../services/port-detector.js';
import { formatPorts } from '../utils/formatter.js';
import type { OutputFormat } from '../types/index.js';

export function createPortsCommand(): Command {
  return new Command('ports')
    .description('List all occupied ports with process information')
    .option('-f, --format <format>', 'Output format: table | json | csv', 'table')
    .option('-p, --port <port>', 'Filter by specific port number')
    .action((opts: { format: string; port?: string }) => {
      const format = (opts.format as OutputFormat) ?? 'table';
      const ports = getOccupiedPorts();

      const filtered = opts.port
        ? ports.filter((p) => p.port === parseInt(opts.port!, 10))
        : ports;

      if (format === 'table' && filtered.length > 0) {
        console.log(chalk.bold(`\n  Occupied Ports (${filtered.length})\n`));
      }

      console.log(formatPorts(filtered, format));

      if (format === 'table') {
        console.log(
          chalk.dim(`\n  Tip: use ${chalk.cyan('ps kill <port>')} to free a port\n`)
        );
      }
    });
}
