import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface Transfer {
  id: string;
  from: string;
  to: string;
  amount: string;
  fromChain: 'pow' | 'pos';
  toChain: 'pow' | 'pos';
  status: string;
  timestamp: number;
}

interface BridgeState {
  transfers: Transfer[];
  pendingTransfer: Transfer | null;
  totalVolume: string;
  totalFees: string;
}

const initialState: BridgeState = {
  transfers: [],
  pendingTransfer: null,
  totalVolume: '0',
  totalFees: '0',
};

const bridgeSlice = createSlice({
  name: 'bridge',
  initialState,
  reducers: {
    addTransfer: (state, action: PayloadAction<Transfer>) => {
      state.transfers.unshift(action.payload);
    },
    updateTransferStatus: (state, action: PayloadAction<{ id: string; status: string }>) => {
      const transfer = state.transfers.find(t => t.id === action.payload.id);
      if (transfer) {
        transfer.status = action.payload.status;
      }
    },
    setPendingTransfer: (state, action: PayloadAction<Transfer | null>) => {
      state.pendingTransfer = action.payload;
    },
    updateBridgeStats: (state, action: PayloadAction<{ totalVolume: string; totalFees: string }>) => {
      state.totalVolume = action.payload.totalVolume;
      state.totalFees = action.payload.totalFees;
    },
  },
});

export const { addTransfer, updateTransferStatus, setPendingTransfer, updateBridgeStats } = bridgeSlice.actions;
export default bridgeSlice.reducer;