import { Command } from 'commander';
import chalk from 'chalk';
import Table from 'cli-table3';
import { getAllAliases, setAlias, deleteAlias } from '../services/alias-manager.js';

export function createAliasCommand(): Command {
  const alias = new Command('alias').description('Manage port aliases');

  alias
    .command('list')
    .description('List all port aliases')
    .action(() => {
      const aliases = getAllAliases();
      if (aliases.length === 0) {
        console.log(chalk.dim('  No aliases configured'));
        return;
      }
      const table = new Table({
        head: [chalk.bold('PORT'), chalk.bold('ALIAS')],
        style: { head: [], border: [] },
      });
      for (const a of aliases) {
        table.push([chalk.cyan(String(a.port)), chalk.blue(a.alias)]);
      }
      console.log(table.toString());
    });

  alias
    .command('set <port> <name>')
    .description('Set an alias for a port')
    .action((portArg: string, name: string) => {
      const port = parseInt(portArg, 10);
      if (isNaN(port)) {
        console.error(chalk.red(`✗ Invalid port: ${portArg}`));
        process.exit(1);
      }
      setAlias(port, name);
      console.log(chalk.green(`✓ Alias set: ${chalk.cyan(String(port))} → ${chalk.blue(name)}`));
    });

  alias
    .command('delete <port>')
    .description('Remove alias for a port')
    .action((portArg: string) => {
      const port = parseInt(portArg, 10);
      if (isNaN(port)) {
        console.error(chalk.red(`✗ Invalid port: ${portArg}`));
        process.exit(1);
      }
      const removed = deleteAlias(port);
      if (removed) {
        console.log(chalk.green(`✓ Alias removed for port ${port}`));
      } else {
        console.log(chalk.yellow(`  No alias found for port ${port}`));
      }
    });

  return alias;
}
