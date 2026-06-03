import { Command } from 'commander';
import chalk from 'chalk';
import { killPort } from '../services/process-killer.js';
import { getPortInfo } from '../services/port-detector.js';

export function createKillCommand(): Command {
  return new Command('kill')
    .description('Kill the process occupying a port')
    .argument('<port>', 'Port number to free')
    .action((portArg: string) => {
      const port = parseInt(portArg, 10);
      if (isNaN(port) || port < 1 || port > 65535) {
        console.error(chalk.red(`✗ Invalid port: ${portArg}`));
        process.exit(1);
      }

      const info = getPortInfo(port);
      if (!info) {
        console.log(chalk.green(`✓ Port ${port} is already free`));
        return;
      }

      console.log(
        chalk.dim(`  Killing ${chalk.white(info.processName)} (PID ${info.pid}) on port ${chalk.cyan(String(port))}...`)
      );

      const result = killPort(port);

      if (result.success) {
        console.log(chalk.green(`✓ Port ${port} freed (killed PID ${result.pid})`));
      } else {
        console.error(chalk.red(`✗ Failed: ${result.error}`));
        process.exit(1);
      }
    });
}
