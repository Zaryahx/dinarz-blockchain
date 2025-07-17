import * as net from 'net';
import { EventEmitter } from 'events';
import { Block, Transaction } from './types';

export interface Peer {
  id: string;
  address: string;
  port: number;
  lastSeen: number;
  chainHeight: number;
}

export interface Message {
  type: MessageType;
  payload: any;
  timestamp: number;
  from: string;
}

export enum MessageType {
  HANDSHAKE = 'HANDSHAKE',
  BLOCK = 'BLOCK',
  TRANSACTION = 'TRANSACTION',
  GET_BLOCKS = 'GET_BLOCKS',
  GET_MEMPOOL = 'GET_MEMPOOL',
  PING = 'PING',
  PONG = 'PONG',
  PEER_LIST = 'PEER_LIST',
  BRIDGE_TRANSFER = 'BRIDGE_TRANSFER',
  VALIDATOR_UPDATE = 'VALIDATOR_UPDATE',
}

export class P2PNetwork extends EventEmitter {
  private server: net.Server;
  private peers: Map<string, Peer> = new Map();
  private connections: Map<string, net.Socket> = new Map();
  private nodeId: string;
  private port: number;
  private chainId: 'pow' | 'pos';

  constructor(port: number, chainId: 'pow' | 'pos') {
    super();
    this.port = port;
    this.chainId = chainId;
    this.nodeId = this.generateNodeId();
    this.server = net.createServer();
    this.setupServer();
  }

  private generateNodeId(): string {
    return `${this.chainId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private setupServer(): void {
    this.server.on('connection', (socket) => {
      this.handleConnection(socket);
    });

    this.server.on('error', (error) => {
      console.error('Server error:', error);
    });
  }

  start(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server.listen(this.port, () => {
        console.log(`P2P server started on port ${this.port} for ${this.chainId} chain`);
        resolve();
      });

      this.server.on('error', reject);
    });
  }

  stop(): Promise<void> {
    return new Promise((resolve) => {
      this.connections.forEach((socket) => {
        socket.end();
      });
      this.server.close(() => {
        resolve();
      });
    });
  }

  private handleConnection(socket: net.Socket): void {
    const peerId = `${socket.remoteAddress}:${socket.remotePort}`;
    
    socket.on('data', (data) => {
      try {
        const messages = data.toString().split('\n').filter(msg => msg.trim());
        messages.forEach(msgStr => {
          const message: Message = JSON.parse(msgStr);
          this.handleMessage(message, socket);
        });
      } catch (error) {
        console.error('Error handling message:', error);
      }
    });

    socket.on('error', (error) => {
      console.error(`Connection error with ${peerId}:`, error);
    });

    socket.on('close', () => {
      this.connections.delete(peerId);
      this.peers.delete(peerId);
      this.emit('peer:disconnected', peerId);
    });

    this.sendHandshake(socket);
  }

  private sendHandshake(socket: net.Socket): void {
    const handshake: Message = {
      type: MessageType.HANDSHAKE,
      payload: {
        nodeId: this.nodeId,
        chainId: this.chainId,
        version: '1.0.0',
        chainHeight: 0,
      },
      timestamp: Date.now(),
      from: this.nodeId,
    };
    this.sendMessage(socket, handshake);
  }

  private handleMessage(message: Message, socket: net.Socket): void {
    switch (message.type) {
      case MessageType.HANDSHAKE:
        this.handleHandshake(message, socket);
        break;
      case MessageType.BLOCK:
        this.emit('block:new', message.payload);
        break;
      case MessageType.TRANSACTION:
        this.emit('transaction:new', message.payload);
        break;
      case MessageType.GET_BLOCKS:
        this.emit('blocks:request', message.payload);
        break;
      case MessageType.PING:
        this.sendPong(socket);
        break;
      case MessageType.PONG:
        break;
      case MessageType.PEER_LIST:
        this.handlePeerList(message.payload);
        break;
      case MessageType.BRIDGE_TRANSFER:
        this.emit('bridge:transfer', message.payload);
        break;
      case MessageType.VALIDATOR_UPDATE:
        this.emit('validator:update', message.payload);
        break;
    }
  }

  private handleHandshake(message: Message, socket: net.Socket): void {
    const { nodeId, chainId, chainHeight } = message.payload;
    const peerId = `${socket.remoteAddress}:${socket.remotePort}`;
    
    const peer: Peer = {
      id: nodeId,
      address: socket.remoteAddress || '',
      port: socket.remotePort || 0,
      lastSeen: Date.now(),
      chainHeight,
    };
    
    this.peers.set(peerId, peer);
    this.connections.set(peerId, socket);
    this.emit('peer:connected', peer);
  }

  private sendPong(socket: net.Socket): void {
    const pong: Message = {
      type: MessageType.PONG,
      payload: null,
      timestamp: Date.now(),
      from: this.nodeId,
    };
    this.sendMessage(socket, pong);
  }

  private handlePeerList(peers: Peer[]): void {
    peers.forEach(peer => {
      const peerId = `${peer.address}:${peer.port}`;
      if (!this.peers.has(peerId) && peer.id !== this.nodeId) {
        this.connectToPeer(peer.address, peer.port);
      }
    });
  }

  connectToPeer(address: string, port: number): void {
    const socket = net.createConnection({ host: address, port });
    
    socket.on('connect', () => {
      this.handleConnection(socket);
    });
    
    socket.on('error', (error) => {
      console.error(`Failed to connect to ${address}:${port}`, error);
    });
  }

  broadcastBlock(block: Block): void {
    const message: Message = {
      type: MessageType.BLOCK,
      payload: block,
      timestamp: Date.now(),
      from: this.nodeId,
    };
    this.broadcast(message);
  }

  broadcastTransaction(transaction: Transaction): void {
    const message: Message = {
      type: MessageType.TRANSACTION,
      payload: transaction,
      timestamp: Date.now(),
      from: this.nodeId,
    };
    this.broadcast(message);
  }

  private broadcast(message: Message): void {
    this.connections.forEach((socket) => {
      this.sendMessage(socket, message);
    });
  }

  private sendMessage(socket: net.Socket, message: Message): void {
    try {
      socket.write(JSON.stringify(message) + '\n');
    } catch (error) {
      console.error('Error sending message:', error);
    }
  }

  getPeers(): Peer[] {
    return Array.from(this.peers.values());
  }

  getPeerCount(): number {
    return this.peers.size;
  }
}