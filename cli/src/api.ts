import axios from 'axios';

const endpoints = {
  pow: process.env.POW_RPC_ENDPOINT || 'http://localhost:8334',
  pos: process.env.POS_RPC_ENDPOINT || 'http://localhost:9334',
  bridge: process.env.BRIDGE_RPC_ENDPOINT || 'http://localhost:8335',
};

export async function getChainInfo(chain: 'pow' | 'pos') {
  const response = await axios.get(`${endpoints[chain]}/info`);
  return response.data;
}

export async function getBalance(chain: 'pow' | 'pos', address: string) {
  const response = await axios.get(`${endpoints[chain]}/balance/${address}`);
  return response.data;
}

export async function sendTransaction(chain: 'pow' | 'pos', transaction: any) {
  const response = await axios.post(`${endpoints[chain]}/transaction`, transaction);
  return response.data;
}

export async function getTransaction(chain: 'pow' | 'pos', txId: string) {
  const response = await axios.get(`${endpoints[chain]}/transaction/${txId}`);
  return response.data;
}

export async function getBlock(chain: 'pow' | 'pos', identifier: string | number) {
  const response = await axios.get(`${endpoints[chain]}/block/${identifier}`);
  return response.data;
}

export async function getMempool(chain: 'pow' | 'pos') {
  const response = await axios.get(`${endpoints[chain]}/mempool`);
  return response.data;
}

export async function mine(minerAddress: string) {
  const response = await axios.post(`${endpoints.pow}/mine`, { minerAddress });
  return response.data;
}

export async function getValidators() {
  const response = await axios.get(`${endpoints.pos}/validators`);
  return response.data;
}

export async function stake(from: string, amount: string) {
  const response = await axios.post(`${endpoints.pos}/stake`, { from, amount });
  return response.data;
}

export async function delegate(delegator: string, validator: string, amount: string) {
  const response = await axios.post(`${endpoints.pos}/stake/delegate`, {
    delegator,
    validator,
    amount,
  });
  return response.data;
}

export async function initiateBridgeTransfer(
  fromChain: 'pow' | 'pos',
  toChain: 'pow' | 'pos',
  from: string,
  to: string,
  amount: string
) {
  const response = await axios.post(`${endpoints.bridge}/transfer`, {
    fromChain,
    toChain,
    from,
    to,
    amount,
  });
  return response.data;
}

export async function getBridgeTransfer(transferId: string) {
  const response = await axios.get(`${endpoints.bridge}/transfer/${transferId}`);
  return response.data;
}

// Governance endpoints
export async function mintTokens(
  chain: 'pow' | 'pos',
  amount: string,
  recipient: string,
  reason: string,
  signerAddress: string
) {
  const response = await axios.post(`${endpoints[chain]}/mint`, {
    amount: BigInt(parseFloat(amount) * 10 ** 18).toString(),
    recipient,
    reason,
    signerAddress,
  });
  return response.data;
}

export async function burnTokens(
  chain: 'pow' | 'pos',
  amount: string,
  reason: string,
  signerAddress: string
) {
  const response = await axios.post(`${endpoints[chain]}/burn`, {
    amount: BigInt(parseFloat(amount) * 10 ** 18).toString(),
    reason,
    signerAddress,
  });
  return response.data;
}

export async function getOwner(chain: 'pow' | 'pos') {
  const response = await axios.get(`${endpoints[chain]}/owner`);
  return response.data.owner;
}

export async function transferOwnership(
  chain: 'pow' | 'pos',
  newOwner: string,
  currentOwner: string
) {
  const response = await axios.post(`${endpoints[chain]}/owner/transfer`, {
    newOwner,
    currentOwner,
  });
  return response.data;
}