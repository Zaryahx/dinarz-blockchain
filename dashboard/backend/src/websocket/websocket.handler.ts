import { Server, Socket } from 'socket.io';
import { BlockchainService } from '../services/blockchain.service';
import { logger } from '../utils/logger';

export class WebSocketHandler {
  private io: Server;
  private blockchainService: BlockchainService;
  private connectedClients: Map<string, Socket> = new Map();

  constructor(io: Server, blockchainService: BlockchainService) {
    this.io = io;
    this.blockchainService = blockchainService;
  }

  initialize(): void {
    this.setupBlockchainListeners();
    this.setupSocketHandlers();
    logger.info('WebSocket handler initialized');
  }

  private setupBlockchainListeners(): void {
    this.blockchainService.on('pow:update', (data) => {
      this.broadcast('pow:update', data);
    });

    this.blockchainService.on('pos:update', (data) => {
      this.broadcast('pos:update', data);
    });

    setInterval(() => {
      this.broadcastMiningStats();
    }, 3000);

    setInterval(() => {
      this.broadcastValidatorStats();
    }, 10000);
  }

  private setupSocketHandlers(): void {
    this.io.on('connection', (socket) => {
      logger.info(`Client connected: ${socket.id}`);
      this.connectedClients.set(socket.id, socket);

      this.sendInitialData(socket);

      socket.on('mining:start', async (data) => {
        logger.info('Mining start requested', data);
        socket.emit('mining:started', { success: true });
        this.broadcast('mining:status', { active: true });
      });

      socket.on('mining:stop', async (data) => {
        logger.info('Mining stop requested');
        socket.emit('mining:stopped', { success: true });
        this.broadcast('mining:status', { active: false });
      });

      socket.on('transaction:send', async (data) => {
        try {
          const result = await this.blockchainService.sendTransaction(data.chain, data.transaction);
          socket.emit('transaction:result', { success: true, ...result });
        } catch (error) {
          socket.emit('transaction:result', { success: false, error: (error as Error).message });
        }
      });

      socket.on('bridge:transfer', async (data) => {
        try {
          const result = await this.blockchainService.initiateBridgeTransfer(data);
          socket.emit('bridge:result', { success: true, ...result });
          this.broadcast('bridge:new', result);
        } catch (error) {
          socket.emit('bridge:result', { success: false, error: (error as Error).message });
        }
      });

      socket.on('disconnect', () => {
        logger.info(`Client disconnected: ${socket.id}`);
        this.connectedClients.delete(socket.id);
      });
    });
  }

  private async sendInitialData(socket: Socket): Promise<void> {
    try {
      const powInfo = this.blockchainService.getCurrentPOWInfo();
      const posInfo = this.blockchainService.getCurrentPOSInfo();
      
      if (powInfo) socket.emit('pow:update', powInfo);
      if (posInfo) socket.emit('pos:update', posInfo);

      const miningInfo = await this.blockchainService.getMiningInfo();
      socket.emit('mining:hashrate', { hashrate: miningInfo.hashrate });
      socket.emit('mining:gpus', miningInfo.gpus);

      const validators = await this.blockchainService.getValidators();
      socket.emit('validators:update', validators);
    } catch (error) {
      logger.error('Failed to send initial data:', error);
    }
  }

  private async broadcastMiningStats(): Promise<void> {
    try {
      const miningInfo = await this.blockchainService.getMiningInfo();
      
      this.broadcast('mining:hashrate', {
        hashrate: miningInfo.hashrate,
        difficulty: miningInfo.difficulty,
      });

      const mockHashrateVariation = Math.random() * 50 - 25;
      const baseHashrate = parseFloat(miningInfo.hashrate) || 450;
      
      this.broadcast('mining:hashrate', {
        hashrate: (baseHashrate + mockHashrateVariation).toString(),
        difficulty: miningInfo.difficulty,
      });
    } catch (error) {
      logger.error('Failed to broadcast mining stats:', error);
    }
  }

  private async broadcastValidatorStats(): Promise<void> {
    try {
      const validators = await this.blockchainService.getValidators();
      this.broadcast('validators:update', validators);
    } catch (error) {
      logger.error('Failed to broadcast validator stats:', error);
    }
  }

  private broadcast(event: string, data: any): void {
    this.io.emit(event, data);
  }

  getConnectedClientsCount(): number {
    return this.connectedClients.size;
  }
}