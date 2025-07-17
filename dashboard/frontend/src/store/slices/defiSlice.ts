import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface Pool {
  id: string;
  token0: string;
  token1: string;
  liquidity: string;
  volume24h: string;
  apy: number;
}

interface Position {
  id: string;
  pool: string;
  amount: string;
  rewards: string;
  value: string;
}

interface DeFiState {
  pools: Pool[];
  myPositions: Position[];
  totalValueLocked: string;
  totalVolume24h: string;
}

const initialState: DeFiState = {
  pools: [],
  myPositions: [],
  totalValueLocked: '0',
  totalVolume24h: '0',
};

const defiSlice = createSlice({
  name: 'defi',
  initialState,
  reducers: {
    updatePools: (state, action: PayloadAction<Pool[]>) => {
      state.pools = action.payload;
    },
    updatePositions: (state, action: PayloadAction<Position[]>) => {
      state.myPositions = action.payload;
    },
    updateDeFiStats: (state, action: PayloadAction<{ tvl: string; volume: string }>) => {
      state.totalValueLocked = action.payload.tvl;
      state.totalVolume24h = action.payload.volume;
    },
  },
});

export const { updatePools, updatePositions, updateDeFiStats } = defiSlice.actions;
export default defiSlice.reducer;