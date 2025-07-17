import axios, { AxiosInstance } from 'axios';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

class API {
  private powClient: AxiosInstance;
  private posClient: AxiosInstance;
  private bridgeClient: AxiosInstance;

  constructor() {
    const config = this.loadConfig();
    
    this.powClient = axios.create({
      baseURL: config.powEndpoint || process.env.POW_ENDPOINT || 'http://localhost:8334',
      timeout: 10000,
    });
    
    this.posClient = axios.create({
      baseURL: config.posEndpoint || process.env.POS_ENDPOINT || 'http://localhost:9334',
      timeout: 10000,
    });
    
    this.bridgeClient = axios.create({
      baseURL: config.bridgeEndpoint || process.env.BRIDGE_ENDPOINT || 'http://localhost:8335',
      timeout: 10000,
    });
  }

  private loadConfig(): any {
    const configPath = path.join(os.homedir(), '.dinarz', 'config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf8'));
    }
    return {};
  }

  async getChainInfo(chain: 'pow' | 'pos'): Promise<any> {
    const client = chain === 'pow' ? this.powClient : this.posClient;
    const response = await client.get('/info');
    return response.data;
  }

  async getBlock(chain: 'pow' | 'pos', identifier: string | number): Promise<any> {
    const client = chain === 'pow' ? this.powClient : this.posClient;
    const response = await client.get(`/block/${identifier}`);
    return response.data;
  }

  async getBalance(address: string): Promise<{ pow: string; pos: string }> {
    const [powBalance, posBalance] = await Promise.all([
      this.powClient.get(`/balance/${address}`),
      this.posClient.get(`/balance/${address}`),
    ]);
    
    return {
      pow: powBalance.data.balance || '0',
      pos: posBalance.data.balance || '0',
    };
  }

  async sendTransaction(chain: 'pow' | 'pos', transaction: any): Promise<any> {
    const client = chain === 'pow' ? this.powClient : this.posClient;
    const response = await client.post('/transaction', transaction);
    return response.data;
  }

  async getTransaction(chain: 'pow' | 'pos', txId: string): Promise<any> {
    // This would need proper implementation with transaction indexing
    return null;
  }

  async getMempool(chain: 'pow' | 'pos'): Promise<any> {
    const client = chain === 'pow' ? this.powClient : this.posClient;
    const response = await client.get('/mempool');
    return response.data;
  }

  async getMiningStats(): Promise<any> {
    const response = await this.powClient.get('/info');
    return {
      hashrate: response.data.hashrate || '0',
      difficulty: response.data.difficulty || 1,
      estimatedEarnings: '50', // Mock value
      gpus: [], // Would come from mining endpoint
    };
  }

  async getValidators(): Promise<any> {
    const response = await this.posClient.get('/validators');
    return response.data;
  }

  async delegate(params: any): Promise<any> {
    const response = await this.posClient.post('/staking/delegate', params);
    return response.data;
  }

  async bridgeTransfer(params: any): Promise<any> {
    const response = await this.bridgeClient.post('/transfer', params);
    return response.data;
  }

  async getTransferStatus(transferId: string): Promise<any> {
    const response = await this.bridgeClient.get(`/transfer/${transferId}`);
    return response.data;
  }

  async getBridgeTransfers(): Promise<any[]> {
    const response = await this.bridgeClient.get('/transfers');
    return response.data.transfers || [];
  }
}

export const api = new API();