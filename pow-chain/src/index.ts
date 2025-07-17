import { POWBlockchain } from './blockchain';
import { RPCServer } from './rpc-server';
import { P2PNetwork, CONSTANTS } from '@dinarz/shared';
import * as dotenv from 'dotenv';

dotenv.config();

async function main() {
  console.log('Starting Dinarz POW Chain...');

  const dbPath = process.env.POW_DB_PATH || './pow-chain-data';
  const rpcPort = parseInt(process.env.POW_RPC_PORT || '8334');
  const p2pPort = parseInt(process.env.POW_P2P_PORT || '8333');

  const blockchain = new POWBlockchain(dbPath);
  await blockchain.initialize();

  const rpcServer = new RPCServer(blockchain, rpcPort);
  await rpcServer.start();

  const p2pNetwork = new P2PNetwork(p2pPort, 'pow');
  
  p2pNetwork.on('block:new', async (block) => {
    console.log('Received new block from network');
    await blockchain.addBlock(block);
  });

  p2pNetwork.on('transaction:new', (transaction) => {
    console.log('Received new transaction from network');
    blockchain.addTransaction(transaction);
  });

  blockchain.on('block:added', (block) => {
    p2pNetwork.broadcastBlock(block);
  });

  blockchain.on('transaction:added', (transaction) => {
    p2pNetwork.broadcastTransaction(transaction);
  });

  await p2pNetwork.start();

  const seedNodes = process.env.POW_SEED_NODES?.split(',') || [];
  for (const node of seedNodes) {
    const [address, port] = node.split(':');
    if (address && port) {
      p2pNetwork.connectToPeer(address, parseInt(port));
    }
  }

  console.log(`POW Chain started successfully!`);
  console.log(`RPC Server: http://localhost:${rpcPort}`);
  console.log(`P2P Port: ${p2pPort}`);
  console.log(`Chain Info:`, blockchain.getChainInfo());

  if (process.env.AUTO_MINE === 'true') {
    const minerAddress = process.env.MINER_ADDRESS;
    if (minerAddress) {
      console.log(`Auto-mining enabled for address: ${minerAddress}`);
      startAutoMining(blockchain, minerAddress);
    }
  }

  process.on('SIGINT', async () => {
    console.log('\nShutting down POW Chain...');
    blockchain.cancelMining();
    await p2pNetwork.stop();
    await blockchain.close();
    process.exit(0);
  });
}

async function startAutoMining(blockchain: POWBlockchain, minerAddress: string) {
  while (true) {
    try {
      console.log('Starting new mining round...');
      const block = await blockchain.mineBlock(minerAddress);
      
      if (block) {
        console.log(`Successfully mined block ${block.header.height}`);
      }
      
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (error) {
      console.error('Mining error:', error);
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
}

main().catch(console.error);