import { POSBlockchain } from './blockchain';
import { RPCServer } from './rpc-server';
import { P2PNetwork, CONSTANTS } from '@dinarz/shared';
import * as dotenv from 'dotenv';

dotenv.config();

async function main() {
  console.log('Starting Dinarz POS Chain...');

  const dbPath = process.env.POS_DB_PATH || './pos-chain-data';
  const rpcPort = parseInt(process.env.POS_RPC_PORT || '9334');
  const p2pPort = parseInt(process.env.POS_P2P_PORT || '9333');

  const blockchain = new POSBlockchain(dbPath);
  await blockchain.initialize();

  const rpcServer = new RPCServer(blockchain, rpcPort);
  await rpcServer.start();

  const p2pNetwork = new P2PNetwork(p2pPort, 'pos');
  
  p2pNetwork.on('block:new', async (block) => {
    console.log('Received new block from network');
    await blockchain.addBlock(block);
  });

  p2pNetwork.on('transaction:new', (transaction) => {
    console.log('Received new transaction from network');
    blockchain.addTransaction(transaction);
  });

  p2pNetwork.on('validator:update', (update) => {
    console.log('Received validator update from network');
  });

  blockchain.on('block:added', (block) => {
    p2pNetwork.broadcastBlock(block);
  });

  blockchain.on('transaction:added', (transaction) => {
    p2pNetwork.broadcastTransaction(transaction);
  });

  await p2pNetwork.start();

  const seedNodes = process.env.POS_SEED_NODES?.split(',') || [];
  for (const node of seedNodes) {
    const [address, port] = node.split(':');
    if (address && port) {
      p2pNetwork.connectToPeer(address, parseInt(port));
    }
  }

  console.log(`POS Chain started successfully!`);
  console.log(`RPC Server: http://localhost:${rpcPort}`);
  console.log(`P2P Port: ${p2pPort}`);
  console.log(`Chain Info:`, blockchain.getChainInfo());

  process.on('SIGINT', async () => {
    console.log('\nShutting down POS Chain...');
    await p2pNetwork.stop();
    await blockchain.close();
    process.exit(0);
  });
}

main().catch(console.error);