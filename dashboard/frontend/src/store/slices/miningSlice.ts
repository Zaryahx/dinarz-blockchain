import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface GPUInfo {
  id: string;
  name: string;
  temperature: number;
  hashrate: string;
  power: number;
  memory: number;
  utilization: number;
}

interface MiningState {
  isActive: boolean;
  hashrate: string;
  difficulty: number;
  blockReward: string;
  estimatedEarnings: string;
  gpus: GPUInfo[];
  pool: string | null;
}

const initialState: MiningState = {
  isActive: false,
  hashrate: '0',
  difficulty: 0,
  blockReward: '800',
  estimatedEarnings: '0',
  gpus: [],
  pool: null,
};

const miningSlice = createSlice({
  name: 'mining',
  initialState,
  reducers: {
    setMiningActive: (state, action: PayloadAction<boolean>) => {
      state.isActive = action.payload;
    },
    updateHashrate: (state, action: PayloadAction<string>) => {
      state.hashrate = action.payload;
    },
    updateDifficulty: (state, action: PayloadAction<number>) => {
      state.difficulty = action.payload;
    },
    updateGPUs: (state, action: PayloadAction<GPUInfo[]>) => {
      state.gpus = action.payload;
    },
    setPool: (state, action: PayloadAction<string | null>) => {
      state.pool = action.payload;
    },
    updateEstimatedEarnings: (state, action: PayloadAction<string>) => {
      state.estimatedEarnings = action.payload;
    },
  },
});

export const { 
  setMiningActive, 
  updateHashrate, 
  updateDifficulty, 
  updateGPUs, 
  setPool,
  updateEstimatedEarnings 
} = miningSlice.actions;
export default miningSlice.reducer;