#!/usr/bin/env node
import { Command } from 'commander';
import { createPortsCommand } from './commands/ports.js';
import { createKillCommand } from './commands/kill.js';
import { createCheckCommand } from './commands/check.js';
import { createWatchCommand } from './commands/watch.js';
import { createAliasCommand } from './commands/alias.js';

const program = new Command();

program
  .name('ps')
  .description('Port Sentinel — see and control occupied ports')
  .version('1.0.0');

program.addCommand(createPortsCommand());
program.addCommand(createKillCommand());
program.addCommand(createCheckCommand());
program.addCommand(createWatchCommand());
program.addCommand(createAliasCommand());

program.parse(process.argv);
