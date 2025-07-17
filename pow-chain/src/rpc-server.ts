import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import { POWBlockchain } from './blockchain';
import { Transaction } from '@dinarz/shared';

export class RPCServer {
  private app: express.Application;
  private blockchain: POWBlockchain;
  private port: number;

  constructor(blockchain: POWBlockchain, port: number = 8334) {
    this.blockchain = blockchain;
    this.port = port;
    this.app = express();
    this.setupMiddleware();
    this.setupRoutes();
  }

  private setupMiddleware(): void {
    this.app.use(cors());
    this.app.use(bodyParser.json());
    this.app.use(bodyParser.urlencoded({ extended: true }));
  }

  private setupRoutes(): void {
    this.app.get('/info', (req, res) => {
      res.json(this.blockchain.getChainInfo());
    });

    this.app.get('/block/:identifier', (req, res) => {
      const { identifier } = req.params;
      let block;

      if (/^\d+$/.test(identifier)) {
        block = this.blockchain.getBlockByHeight(parseInt(identifier));
      } else {
        block = this.blockchain.getBlockByHash(identifier);
      }

      if (block) {
        res.json(block);
      } else {
        res.status(404).json({ error: 'Block not found' });
      }
    });

    this.app.get('/balance/:address', (req, res) => {
      const { address } = req.params;
      const balance = this.blockchain.getBalance(address);
      res.json({ address, balance: balance.toString() });
    });

    this.app.post('/transaction', (req, res) => {
      try {
        const transaction: Transaction = {
          ...req.body,
          amount: BigInt(req.body.amount),
          fee: BigInt(req.body.fee),
        };

        const success = this.blockchain.addTransaction(transaction);
        
        if (success) {
          res.json({ success: true, txId: transaction.id });
        } else {
          res.status(400).json({ error: 'Invalid transaction' });
        }
      } catch (error) {
        res.status(400).json({ error: (error as Error).message });
      }
    });

    this.app.get('/mempool', (req, res) => {
      const mempool = this.blockchain.getMempool();
      res.json({
        count: mempool.length,
        transactions: mempool.map(tx => ({
          ...tx,
          amount: tx.amount.toString(),
          fee: tx.fee.toString(),
        })),
      });
    });

    this.app.post('/mine', async (req, res) => {
      const { minerAddress } = req.body;
      
      if (!minerAddress) {
        return res.status(400).json({ error: 'Miner address required' });
      }

      try {
        const block = await this.blockchain.mineBlock(minerAddress);
        
        if (block) {
          res.json({ success: true, block });
        } else {
          res.status(500).json({ error: 'Mining failed or cancelled' });
        }
      } catch (error) {
        res.status(500).json({ error: (error as Error).message });
      }
    });

    this.app.post('/mine/cancel', (req, res) => {
      this.blockchain.cancelMining();
      res.json({ success: true });
    });

    this.app.get('/difficulty', (req, res) => {
      const info = this.blockchain.getChainInfo();
      res.json({
        current: info.difficulty,
        hashrate: info.hashrate.toString(),
        blockHeight: info.height,
      });
    });

    this.app.get('/peers', (req, res) => {
      res.json({ peers: [] });
    });

    this.app.get('/health', (req, res) => {
      res.json({ status: 'healthy', chain: 'pow' });
    });

    // Governance endpoints
    this.app.post('/mint', async (req, res) => {
      try {
        const { amount, recipient, reason, signerAddress } = req.body;
        
        if (!amount || !recipient || !reason || !signerAddress) {
          return res.status(400).json({ error: 'Missing required parameters' });
        }

        const mintTx = await this.blockchain.mintTokens(
          BigInt(amount),
          recipient,
          reason,
          signerAddress
        );

        res.json({
          success: true,
          transaction: mintTx ? {
            ...mintTx,
            amount: mintTx.amount.toString(),
            fee: mintTx.fee.toString()
          } : null,
          newTotalSupply: this.blockchain.getChainInfo().totalSupply.toString()
        });
      } catch (error) {
        res.status(403).json({ error: (error as Error).message });
      }
    });

    this.app.post('/burn', async (req, res) => {
      try {
        const { amount, reason, signerAddress } = req.body;
        
        if (!amount || !reason || !signerAddress) {
          return res.status(400).json({ error: 'Missing required parameters' });
        }

        const burnTx = await this.blockchain.burnTokens(
          BigInt(amount),
          reason,
          signerAddress
        );

        res.json({
          success: true,
          transaction: burnTx ? {
            ...burnTx,
            amount: burnTx.amount.toString(),
            fee: burnTx.fee.toString()
          } : null,
          newTotalSupply: this.blockchain.getChainInfo().totalSupply.toString()
        });
      } catch (error) {
        res.status(403).json({ error: (error as Error).message });
      }
    });

    this.app.get('/owner', (req, res) => {
      res.json({ owner: this.blockchain.getOwner() });
    });

    this.app.post('/owner/transfer', (req, res) => {
      try {
        const { newOwner, currentOwner } = req.body;
        
        if (!newOwner || !currentOwner) {
          return res.status(400).json({ error: 'Missing required parameters' });
        }

        this.blockchain.setOwner(newOwner, currentOwner);
        res.json({ success: true, newOwner });
      } catch (error) {
        res.status(403).json({ error: (error as Error).message });
      }
    });
  }

  start(): Promise<void> {
    return new Promise((resolve) => {
      this.app.listen(this.port, () => {
        console.log(`POW RPC server listening on port ${this.port}`);
        resolve();
      });
    });
  }
}