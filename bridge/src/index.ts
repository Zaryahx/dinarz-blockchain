import { CrossChainBridge } from './bridge';
import { BridgeRPCServer } from './rpc-server';
import * as dotenv from 'dotenv';

dotenv.config();

async function main() {
  console.log('Starting Dinarz Cross-Chain Bridge...');

  const powEndpoint = process.env.POW_RPC_ENDPOINT || 'http://localhost:8334';
  const posEndpoint = process.env.POS_RPC_ENDPOINT || 'http://localhost:9334';
  const rpcPort = parseInt(process.env.BRIDGE_RPC_PORT || '8335');

  const bridge = new CrossChainBridge(powEndpoint, posEndpoint);
  await bridge.initialize();

  const rpcServer = new BridgeRPCServer(bridge, rpcPort);
  await rpcServer.start();

  bridge.on('transfer:initiated', (transfer) => {
    console.log(`Transfer initiated: ${transfer.id}`);
    console.log(`From: ${transfer.from} (${transfer.fromChain})`);
    console.log(`To: ${transfer.to} (${transfer.toChain})`);
    console.log(`Amount: ${transfer.amount} DNZ`);
  });

  bridge.on('transfer:completed', (transfer) => {
    console.log(`Transfer completed: ${transfer.id}`);
  });

  bridge.on('transfer:failed', (transfer) => {
    console.error(`Transfer failed: ${transfer.id}`);
  });

  bridge.on('swap:created', (swap) => {
    console.log(`Atomic swap created: ${swap.id}`);
  });

  bridge.on('swap:redeemed', ({ swapId, secret }) => {
    console.log(`Atomic swap redeemed: ${swapId}`);
  });

  console.log(`Bridge started successfully!`);
  console.log(`RPC Server: http://localhost:${rpcPort}`);
  console.log(`Connected to POW Chain: ${powEndpoint}`);
  console.log(`Connected to POS Chain: ${posEndpoint}`);

  process.on('SIGINT', async () => {
    console.log('\nShutting down Bridge...');
    await bridge.close();
    process.exit(0);
  });
}

main().catch(console.error);