import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import bodyParser from 'body-parser';
import * as dotenv from 'dotenv';
import { BlockchainService } from './services/blockchain.service';
import { WebSocketHandler } from './websocket/websocket.handler';
import { setupAPIRoutes } from './api/routes';
import { logger } from './utils/logger';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    methods: ['GET', 'POST'],
  },
});

const PORT = process.env.PORT || 8336;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

const blockchainService = new BlockchainService(
  process.env.POW_ENDPOINT || 'http://localhost:8334',
  process.env.POS_ENDPOINT || 'http://localhost:9334',
  process.env.BRIDGE_ENDPOINT || 'http://localhost:8335'
);

const wsHandler = new WebSocketHandler(io, blockchainService);

setupAPIRoutes(app, blockchainService);

app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

httpServer.listen(PORT, () => {
  logger.info(`Dashboard backend server running on port ${PORT}`);
  
  blockchainService.startMonitoring();
  wsHandler.initialize();
});