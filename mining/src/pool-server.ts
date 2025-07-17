import { RemoteMiningServer } from './remote-mining-server';
import chalk from 'chalk';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

async function startPoolServer() {
  console.log(chalk.cyan(`
╔════════════════════════════════════════════╗
║      DINARZ MINING POOL SERVER v1.0.0      ║
║        Accessible from Any Device          ║
╚════════════════════════════════════════════╝
  `));

  const stratumPort = parseInt(process.env.STRATUM_PORT || '3333');
  const apiPort = parseInt(process.env.API_PORT || '8337');
  const minerFee = parseFloat(process.env.MINER_FEE || '1.0');
  const rpcEndpoint = process.env.POW_RPC_ENDPOINT || 'http://localhost:8334';

  const server = new RemoteMiningServer({
    stratumPort,
    apiPort,
    minerFee,
    rpcEndpoint
  });

  try {
    await server.start();
    console.log(chalk.green('Mining pool server started successfully.'));
    console.log(chalk.yellow('Press CTRL+C to stop the server.'));

    process.on('SIGINT', async () => {
      console.log(chalk.yellow('\nShutting down mining pool server...'));
      await server.stop();
      process.exit(0);
    });
  } catch (error) {
    console.error(chalk.red(`Failed to start mining pool server: ${error}`));
    process.exit(1);
  }
}

// Start the server if this file is executed directly
if (require.main === module) {
  startPoolServer().catch(console.error);
}

export { startPoolServer };
