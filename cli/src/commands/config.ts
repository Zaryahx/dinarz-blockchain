import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const CONFIG_PATH = path.join(os.homedir(), '.dinarz', 'config.json');

export const configCommand = new Command('config')
  .description('Configuration management');

configCommand
  .command('set <key> <value>')
  .description('Set configuration value')
  .action((key, value) => {
    try {
      ensureConfigDir();
      const config = loadConfig();
      config[key] = value;
      saveConfig(config);
      
      console.log(chalk.green(`✓ Configuration updated: ${key} = ${value}`));
    } catch (error) {
      console.error(chalk.red('Failed to set configuration:'), error);
    }
  });

configCommand
  .command('get [key]')
  .description('Get configuration value(s)')
  .action((key) => {
    try {
      const config = loadConfig();
      
      if (key) {
        const value = config[key];
        if (value !== undefined) {
          console.log(chalk.cyan(`${key}:`), value);
        } else {
          console.log(chalk.yellow(`Configuration key '${key}' not found`));
        }
      } else {
        console.log(chalk.green('\n✓ Current Configuration\n'));
        Object.entries(config).forEach(([k, v]) => {
          console.log(chalk.cyan(`${k}:`), v);
        });
      }
    } catch (error) {
      console.error(chalk.red('Failed to get configuration:'), error);
    }
  });

configCommand
  .command('init')
  .description('Initialize configuration with defaults')
  .action(() => {
    try {
      ensureConfigDir();
      
      const defaultConfig = {
        powEndpoint: 'http://localhost:8334',
        posEndpoint: 'http://localhost:9334',
        bridgeEndpoint: 'http://localhost:8335',
        defaultChain: 'pow',
        minerThreads: '4',
        minerIntensity: '20',
      };
      
      saveConfig(defaultConfig);
      
      console.log(chalk.green('✓ Configuration initialized with defaults'));
      console.log(chalk.cyan('Config file:'), CONFIG_PATH);
    } catch (error) {
      console.error(chalk.red('Failed to initialize configuration:'), error);
    }
  });

configCommand
  .command('reset')
  .description('Reset configuration to defaults')
  .action(async () => {
    const inquirer = await import('inquirer');
    const { confirm } = await inquirer.default.prompt([
      {
        type: 'confirm',
        name: 'confirm',
        message: 'Are you sure you want to reset all configuration?',
        default: false,
      },
    ]);
    
    if (confirm) {
      configCommand.parse(['node', 'dinarz', 'init']);
    }
  });

function ensureConfigDir(): void {
  const configDir = path.dirname(CONFIG_PATH);
  if (!fs.existsSync(configDir)) {
    fs.mkdirSync(configDir, { recursive: true });
  }
}

function loadConfig(): any {
  if (!fs.existsSync(CONFIG_PATH)) {
    return {};
  }
  
  const configData = fs.readFileSync(CONFIG_PATH, 'utf8');
  return JSON.parse(configData);
}

function saveConfig(config: any): void {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
}