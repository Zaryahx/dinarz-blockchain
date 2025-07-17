import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import { CrossChainBridge } from './bridge';

export class BridgeRPCServer {
  private app: express.Application;
  private bridge: CrossChainBridge;
  private port: number;

  constructor(bridge: CrossChainBridge, port: number = 8335) {
    this.bridge = bridge;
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
      res.json({
        status: 'active',
        stats: this.bridge.getBridgeStats(),
      });
    });

    this.app.post('/transfer', async (req, res) => {
      try {
        const { from, to, amount, fromChain, toChain } = req.body;
        
        if (!from || !to || !amount || !fromChain || !toChain) {
          return res.status(400).json({ error: 'Missing required fields' });
        }
        
        const transfer = await this.bridge.initiateTransfer(
          from,
          to,
          BigInt(amount),
          fromChain,
          toChain
        );
        
        res.json({
          success: true,
          transferId: transfer.id,
          fee: transfer.fee.toString(),
        });
      } catch (error) {
        res.status(400).json({ error: (error as Error).message });
      }
    });

    this.app.get('/transfer/:id', (req, res) => {
      const transfer = this.bridge.getTransfer(req.params.id);
      
      if (transfer) {
        res.json({
          ...transfer,
          amount: transfer.amount.toString(),
          fee: transfer.fee.toString(),
          signatures: Object.fromEntries(transfer.signatures),
        });
      } else {
        res.status(404).json({ error: 'Transfer not found' });
      }
    });

    this.app.get('/transfers', (req, res) => {
      const { status } = req.query;
      const transfers = this.bridge.getTransfers(status as string);
      
      res.json({
        transfers: transfers.map(t => ({
          ...t,
          amount: t.amount.toString(),
          fee: t.fee.toString(),
          signatures: Object.fromEntries(t.signatures),
        })),
      });
    });

    this.app.post('/atomic-swap/create', async (req, res) => {
      try {
        const {
          initiator,
          participant,
          initiatorAmount,
          participantAmount,
          initiatorChain,
          participantChain,
          hashlock,
          timelock,
        } = req.body;
        
        const swapId = await this.bridge.createAtomicSwap(
          initiator,
          participant,
          BigInt(initiatorAmount),
          BigInt(participantAmount),
          initiatorChain,
          participantChain,
          hashlock,
          parseInt(timelock)
        );
        
        res.json({ success: true, swapId });
      } catch (error) {
        res.status(400).json({ error: (error as Error).message });
      }
    });

    this.app.post('/atomic-swap/redeem', async (req, res) => {
      try {
        const { swapId, secret } = req.body;
        
        const success = await this.bridge.redeemAtomicSwap(swapId, secret);
        
        if (success) {
          res.json({ success: true });
        } else {
          res.status(400).json({ error: 'Failed to redeem swap' });
        }
      } catch (error) {
        res.status(400).json({ error: (error as Error).message });
      }
    });

    this.app.get('/validators', (req, res) => {
      res.json({
        validators: [],
        requiredSignatures: 14,
      });
    });

    this.app.get('/health', (req, res) => {
      res.json({ status: 'healthy', service: 'bridge' });
    });
  }

  start(): Promise<void> {
    return new Promise((resolve) => {
      this.app.listen(this.port, () => {
        console.log(`Bridge RPC server listening on port ${this.port}`);
        resolve();
      });
    });
  }
}