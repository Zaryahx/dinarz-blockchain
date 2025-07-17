#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import figlet from 'figlet';
import * as dotenv from 'dotenv';
import { walletCommand } from './commands/wallet';
import { chainCommand } from './commands/chain';
import { miningCommand } from './commands/mining';
import { stakingCommand } from './commands/staking';
import { bridgeCommand } from './commands/bridge';
import { configCommand } from './commands/config';
import { governanceCommand } from './commands/governance';

dotenv.config();

const program = new Command();

console.log(
  chalk.yellow(
    figlet.textSync('DINARZ', {
      font: 'Big',
      horizontalLayout: 'full',
    })
  )
);

program
  .name('dinarz')
  .description('Dinarz Blockchain CLI - Manage your blockchain operations')
  .version('1.0.0');

program.addCommand(walletCommand);
program.addCommand(chainCommand);
program.addCommand(miningCommand);
program.addCommand(stakingCommand);
program.addCommand(bridgeCommand);
program.addCommand(configCommand);
program.addCommand(governanceCommand);

program
  .command('interactive')
  .description('Start interactive mode')
  .action(async () => {
    const { interactiveMode } = await import('./interactive');
    await interactiveMode();
  });

program.parse(process.argv);

if (!process.argv.slice(2).length) {
  program.outputHelp();
}