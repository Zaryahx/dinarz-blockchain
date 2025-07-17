import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import { POSBlockchain } from './blockchain';
import { Transaction } from '@dinarz/shared';

export class RPCServer {
  private app: express.Application;
  private blockchain: POSBlockchain;
  private port: number;

  constructor(blockchain: POSBlockchain, port: number = 9334) {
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

    this.app.get('/validators', (req, res) => {
      const validatorManager = this.blockchain.getValidatorManager();
      const validators = Array.from(validatorManager.getAllValidators().entries()).map(
        ([address, info]) => ({
          address,
          stake: info.stake.toString(),
          commission: info.commission,
          status: info.status,
          lastActiveBlock: info.lastActiveBlock,
          totalRewards: info.totalRewards.toString(),
          delegatorCount: info.delegators.size,
        })
      );

      res.json({
        validators,
        activeValidators: validatorManager.getActiveValidators(),
        stats: validatorManager.getValidatorStats(),
      });
    });

    this.app.post('/stake/register', (req, res) => {
      const { address, amount } = req.body;
      
      try {
        const validatorManager = this.blockchain.getValidatorManager();
        const success = validatorManager.registerValidator(address, BigInt(amount));
        
        if (success) {
          res.json({ success: true });
        } else {
          res.status(400).json({ error: 'Failed to register validator' });
        }
      } catch (error) {
        res.status(400).json({ error: (error as Error).message });
      }
    });

    this.app.post('/stake/delegate', (req, res) => {
      const { delegator, validator, amount } = req.body;
      
      try {
        const validatorManager = this.blockchain.getValidatorManager();
        const success = validatorManager.delegate(delegator, validator, BigInt(amount));
        
        if (success) {
          res.json({ success: true });
        } else {
          res.status(400).json({ error: 'Failed to delegate' });
        }
      } catch (error) {
        res.status(400).json({ error: (error as Error).message });
      }
    });

    this.app.get('/contracts', (req, res) => {
      const contractEngine = this.blockchain.getSmartContractEngine();
      const contracts = Array.from(contractEngine.getAllContracts().entries()).map(
        ([address, contract]) => ({
          address,
          creator: contract.creator,
          balance: contract.balance.toString(),
          createdAt: contract.createdAt,
        })
      );

      res.json({
        contracts,
        stats: contractEngine.getContractStats(),
      });
    });

    this.app.post('/contracts/deploy', async (req, res) => {
      const { from, bytecode, value } = req.body;
      
      try {
        const contractEngine = this.blockchain.getSmartContractEngine();
        const address = await contractEngine.createToken(
          'TestToken',
          'TEST',
          BigInt(1000000) * BigInt(10 ** 18),
          from
        );
        
        res.json({ success: true, contractAddress: address });
      } catch (error) {
        res.status(400).json({ error: (error as Error).message });
      }
    });

    this.app.post('/contracts/call', async (req, res) => {
      const { from, to, data, value } = req.body;
      
      try {
        res.json({ success: true, result: '0x' });
      } catch (error) {
        res.status(400).json({ error: (error as Error).message });
      }
    });

    this.app.get('/health', (req, res) => {
      res.json({ status: 'healthy', chain: 'pos' });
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
        console.log(`POS RPC server listening on port ${this.port}`);
        resolve();
      });
    });
  }
}