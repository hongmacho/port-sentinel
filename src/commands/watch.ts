import { Command } from 'commander';
import chalk from 'chalk';
import { getOccupiedPorts } from '../services/port-detector.js';
import { formatPortsTable } from '../utils/formatter.js';

export function createWatchCommand(): Command {
  return new Command('watch')
    .description('Real-time port monitoring (refreshes every 2s)')
    .option('-i, --interval <ms>', 'Refresh interval in milliseconds', '2000')
    .action((opts: { interval: string }) => {
      const interval = Math.max(500, parseInt(opts.interval, 10) || 2000);

      const refresh = (): void => {
        // Clear screen
        process.stdout.write('\x1Bc');
        const ports = getOccupiedPorts();
        const ts = new Date().toLocaleTimeString();

        console.log(chalk.bold(`  Port Sentinel — Live Monitor`) + chalk.dim(`  (${ts})  Ctrl+C to exit\n`));
        console.log(formatPortsTable(ports));
        console.log(chalk.dim(`\n  Refreshing every ${interval}ms  •  ${ports.length} port(s) active`));
      };

      refresh();
      const timer = setInterval(refresh, interval);

      process.on('SIGINT', () => {
        clearInterval(timer);
        console.log(chalk.dim('\n\n  Stopped.\n'));
        process.exit(0);
      });
    });
}
