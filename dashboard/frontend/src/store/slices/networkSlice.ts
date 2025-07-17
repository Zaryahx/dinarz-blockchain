import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface ChainInfo {
  height: number;
  difficulty: number;
  hashrate: string;
  totalSupply: string;
  validators?: number;
  activeValidators?: number;
  totalStaked?: string;
}

interface NetworkState {
  powChain: ChainInfo | null;
  posChain: ChainInfo | null;
  connected: boolean;
  syncing: boolean;
  peers: number;
}

const initialState: NetworkState = {
  powChain: null,
  posChain: null,
  connected: false,
  syncing: false,
  peers: 0,
};

const networkSlice = createSlice({
  name: 'network',
  initialState,
  reducers: {
    updatePowChain: (state, action: PayloadAction<ChainInfo>) => {
      state.powChain = action.payload;
    },
    updatePosChain: (state, action: PayloadAction<ChainInfo>) => {
      state.posChain = action.payload;
    },
    setConnected: (state, action: PayloadAction<boolean>) => {
      state.connected = action.payload;
    },
    setSyncing: (state, action: PayloadAction<boolean>) => {
      state.syncing = action.payload;
    },
    setPeers: (state, action: PayloadAction<number>) => {
      state.peers = action.payload;
    },
  },
});

export const { updatePowChain, updatePosChain, setConnected, setSyncing, setPeers } = networkSlice.actions;
export default networkSlice.reducer;