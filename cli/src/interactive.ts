import inquirer from 'inquirer';
import chalk from 'chalk';
import { walletCommand } from './commands/wallet';
import { chainCommand } from './commands/chain';
import { miningCommand } from './commands/mining';
import { stakingCommand } from './commands/staking';
import { bridgeCommand } from './commands/bridge';

export async function interactiveMode(): Promise<void> {
  console.log(chalk.yellow('\n🚀 Welcome to Dinarz CLI Interactive Mode\n'));
  
  while (true) {
    const { category } = await inquirer.prompt([
      {
        type: 'list',
        name: 'category',
        message: 'What would you like to do?',
        choices: [
          { name: '💰 Wallet Management', value: 'wallet' },
          { name: '⛓️  Blockchain Info', value: 'chain' },
          { name: '⛏️  Mining Operations', value: 'mining' },
          { name: '🏦 Staking & Validators', value: 'staking' },
          { name: '🌉 Bridge Transfers', value: 'bridge' },
          { name: '❌ Exit', value: 'exit' },
        ],
      },
    ]);
    
    if (category === 'exit') {
      console.log(chalk.yellow('\nGoodbye! 👋\n'));
      process.exit(0);
    }
    
    await handleCategory(category);
  }
}

async function handleCategory(category: string): Promise<void> {
  switch (category) {
    case 'wallet':
      await handleWalletOperations();
      break;
    case 'chain':
      await handleChainOperations();
      break;
    case 'mining':
      await handleMiningOperations();
      break;
    case 'staking':
      await handleStakingOperations();
      break;
    case 'bridge':
      await handleBridgeOperations();
      break;
  }
}

async function handleWalletOperations(): Promise<void> {
  const { operation } = await inquirer.prompt([
    {
      type: 'list',
      name: 'operation',
      message: 'Select wallet operation:',
      choices: [
        { name: 'Create new wallet', value: 'create' },
        { name: 'Check balance', value: 'balance' },
        { name: 'Send DNZ', value: 'send' },
        { name: 'Import wallet', value: 'import' },
        { name: 'Back', value: 'back' },
      ],
    },
  ]);
  
  if (operation === 'back') return;
  
  switch (operation) {
    case 'create':
      walletCommand.parse(['node', 'dinarz', 'create']);
      break;
    case 'balance':
      const { address } = await inquirer.prompt([
        {
          type: 'input',
          name: 'address',
          message: 'Enter wallet address:',
        },
      ]);
      walletCommand.parse(['node', 'dinarz', 'balance', address]);
      break;
    // Add other operations...
  }
}

async function handleChainOperations(): Promise<void> {
  const { operation } = await inquirer.prompt([
    {
      type: 'list',
      name: 'operation',
      message: 'Select blockchain operation:',
      choices: [
        { name: 'View chain info', value: 'info' },
        { name: 'Get block details', value: 'block' },
        { name: 'View mempool', value: 'mempool' },
        { name: 'Back', value: 'back' },
      ],
    },
  ]);
  
  if (operation === 'back') return;
  
  switch (operation) {
    case 'info':
      chainCommand.parse(['node', 'dinarz', 'info']);
      break;
    // Add other operations...
  }
}

async function handleMiningOperations(): Promise<void> {
  const { operation } = await inquirer.prompt([
    {
      type: 'list',
      name: 'operation',
      message: 'Select mining operation:',
      choices: [
        { name: 'Start mining', value: 'start' },
        { name: 'View mining stats', value: 'stats' },
        { name: 'List mining pools', value: 'pools' },
        { name: 'Profitability calculator', value: 'calculator' },
        { name: 'Back', value: 'back' },
      ],
    },
  ]);
  
  if (operation === 'back') return;
  
  switch (operation) {
    case 'stats':
      miningCommand.parse(['node', 'dinarz', 'stats']);
      break;
    case 'pools':
      miningCommand.parse(['node', 'dinarz', 'pools']);
      break;
    // Add other operations...
  }
}

async function handleStakingOperations(): Promise<void> {
  const { operation } = await inquirer.prompt([
    {
      type: 'list',
      name: 'operation',
      message: 'Select staking operation:',
      choices: [
        { name: 'List validators', value: 'validators' },
        { name: 'Stake DNZ', value: 'stake' },
        { name: 'Check rewards', value: 'rewards' },
        { name: 'Register as validator', value: 'register' },
        { name: 'Back', value: 'back' },
      ],
    },
  ]);
  
  if (operation === 'back') return;
  
  switch (operation) {
    case 'validators':
      stakingCommand.parse(['node', 'dinarz', 'validators']);
      break;
    // Add other operations...
  }
}

async function handleBridgeOperations(): Promise<void> {
  const { operation } = await inquirer.prompt([
    {
      type: 'list',
      name: 'operation',
      message: 'Select bridge operation:',
      choices: [
        { name: 'Transfer between chains', value: 'transfer' },
        { name: 'Check transfer status', value: 'status' },
        { name: 'View transfer history', value: 'history' },
        { name: 'View bridge fees', value: 'fees' },
        { name: 'Back', value: 'back' },
      ],
    },
  ]);
  
  if (operation === 'back') return;
  
  switch (operation) {
    case 'fees':
      bridgeCommand.parse(['node', 'dinarz', 'fees']);
      break;
    // Add other operations...
  }
}