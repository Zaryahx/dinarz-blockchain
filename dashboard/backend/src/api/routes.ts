import { Express, Request, Response } from 'express';
import { BlockchainService } from '../services/blockchain.service';
import { logger } from '../utils/logger';
import { RateLimiterMemory } from 'rate-limiter-flexible';

const rateLimiter = new RateLimiterMemory({
  points: 100,
  duration: 60,
});

export function setupAPIRoutes(app: Express, blockchainService: BlockchainService): void {
  app.use(async (req, res, next) => {
    try {
      await rateLimiter.consume(req.ip || 'unknown');
      next();
    } catch {
      res.status(429).json({ error: 'Too many requests' });
    }
  });

  app.get('/api/chain/pow', async (req: Request, res: Response) => {
    try {
      const info = await blockchainService.getPOWChainInfo();
      res.json(info);
    } catch (error) {
      logger.error('Failed to get POW chain info:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  app.get('/api/chain/pos', async (req: Request, res: Response) => {
    try {
      const info = await blockchainService.getPOSChainInfo();
      res.json(info);
    } catch (error) {
      logger.error('Failed to get POS chain info:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  app.get('/api/balance/:address', async (req: Request, res: Response) => {
    try {
      const { address } = req.params;
      const balance = await blockchainService.getBalance(address);
      res.json(balance);
    } catch (error) {
      logger.error('Failed to get balance:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  app.post('/api/transaction', async (req: Request, res: Response) => {
    try {
      const { chain, ...transaction } = req.body;
      const result = await blockchainService.sendTransaction(chain, transaction);
      res.json(result);
    } catch (error) {
      logger.error('Failed to send transaction:', error);
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.get('/api/mining/info', async (req: Request, res: Response) => {
    try {
      const info = await blockchainService.getMiningInfo();
      res.json(info);
    } catch (error) {
      logger.error('Failed to get mining info:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });
  
  // New endpoint for real-time mining statistics
  app.get('/api/mining/stats', async (req: Request, res: Response) => {
    try {
      const miningStats = await blockchainService.getMiningStats();
      res.json(miningStats);
    } catch (error) {
      logger.error('Failed to get mining stats:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  app.post('/api/mining/start', async (req: Request, res: Response) => {
    try {
      const { minerAddress, poolId, threads, intensity } = req.body;
      
      if (!minerAddress) {
        return res.status(400).json({ error: 'Miner address is required' });
      }
      
      logger.info(`Starting mining with poolId: ${poolId}, minerAddress: ${minerAddress}`);
      
      // Add extra logging for remote mining pool
      if (poolId === 'remote' || poolId === 'share') {
        logger.info('Setting up remote mining pool server');
      }
      
      const result = await blockchainService.startMining({
        minerAddress,
        poolId,
        threads: threads || 4,
        intensity: intensity || 20
      });
      
      if (poolId === 'remote' || poolId === 'share') {
        // Get pool connection instructions for remote mining
        try {
          const miningPoolService = blockchainService.getMiningPoolService();
          if (miningPoolService) {
            const connectionInfo = miningPoolService.getConnectionInstructions();
            result.connectionInfo = connectionInfo;
          }
        } catch (poolError) {
          logger.error('Failed to get mining pool connection info:', poolError);
        }
      }
      
      logger.info('Mining started successfully', { result });
      res.json({ success: true, message: 'Mining started', ...result });
    } catch (error) {
      logger.error('Failed to start mining:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  app.post('/api/mining/stop', async (req: Request, res: Response) => {
    try {
      await blockchainService.stopMining();
      res.json({ success: true, message: 'Mining stopped' });
    } catch (error) {
      logger.error('Failed to stop mining:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  app.get('/api/validators', async (req: Request, res: Response) => {
    try {
      const validators = await blockchainService.getValidators();
      res.json({ validators });
    } catch (error) {
      logger.error('Failed to get validators:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  app.post('/api/staking/delegate', async (req: Request, res: Response) => {
    try {
      const { delegator, validator, amount } = req.body;
      res.json({ success: true, delegator, validator, amount });
    } catch (error) {
      logger.error('Failed to delegate:', error);
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.get('/api/bridge/transfers', async (req: Request, res: Response) => {
    try {
      const transfers = await blockchainService.getBridgeTransfers();
      res.json({ transfers });
    } catch (error) {
      logger.error('Failed to get bridge transfers:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  app.post('/api/bridge/transfer', async (req: Request, res: Response) => {
    try {
      const result = await blockchainService.initiateBridgeTransfer(req.body);
      res.json(result);
    } catch (error) {
      logger.error('Failed to initiate bridge transfer:', error);
      res.status(400).json({ error: (error as Error).message });
    }
  });

  app.get('/api/stats', async (req: Request, res: Response) => {
    try {
      const [powInfo, posInfo] = await Promise.all([
        blockchainService.getPOWChainInfo(),
        blockchainService.getPOSChainInfo(),
      ]);

      res.json({
        pow: powInfo,
        pos: posInfo,
        totalSupply: '4000000000',
        circulatingSupply: '400000000',
      });
    } catch (error) {
      logger.error('Failed to get stats:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });
}