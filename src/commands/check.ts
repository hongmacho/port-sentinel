import { Command } from 'commander';
import chalk from 'chalk';
import { getPortInfo, isPortOccupied } from '../services/port-detector.js';
import { formatPorts } from '../utils/formatter.js';
import type { OutputFormat } from '../types/index.js';

export function createCheckCommand(): Command {
  return new Command('check')
    .description('Check if a specific port is in use')
    .argument('<port>', 'Port number to check')
    .option('-f, --format <format>', 'Output format: table | json', 'table')
    .action((portArg: string, opts: { format: string }) => {
      const port = parseInt(portArg, 10);
      if (isNaN(port) || port < 1 || port > 65535) {
        console.error(chalk.red(`✗ Invalid port: ${portArg}`));
        process.exit(1);
      }

      const format = opts.format as OutputFormat;
      const occupied = isPortOccupied(port);

      if (format === 'json') {
        const info = getPortInfo(port);
        console.log(JSON.stringify({ port, occupied, info: info ?? null }, null, 2));
        process.exit(occupied ? 1 : 0);
        return;
      }

      if (!occupied) {
        console.log(chalk.green(`✓ Port ${chalk.cyan(String(port))} is free`));
        process.exit(0);
      }

      const info = getPortInfo(port);
      if (info) {
        console.log(chalk.yellow(`⚠ Port ${chalk.cyan(String(port))} is in use:`));
        console.log(formatPorts([info]));
      }
      process.exit(1);
    });
}
