import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface Balance {
  pow: string;
  pos: string;
}

interface WalletState {
  address: string | null;
  connected: boolean;
  balance: Balance;
  provider: any;
  signer: any;
}

const initialState: WalletState = {
  address: null,
  connected: false,
  balance: {
    pow: '0',
    pos: '0',
  },
  provider: null,
  signer: null,
};

const walletSlice = createSlice({
  name: 'wallet',
  initialState,
  reducers: {
    connectWallet: (state, action: PayloadAction<{ address: string; provider: any; signer: any }>) => {
      state.address = action.payload.address;
      state.connected = true;
      state.provider = action.payload.provider;
      state.signer = action.payload.signer;
    },
    disconnectWallet: (state) => {
      state.address = null;
      state.connected = false;
      state.provider = null;
      state.signer = null;
      state.balance = { pow: '0', pos: '0' };
    },
    updateBalance: (state, action: PayloadAction<Balance>) => {
      state.balance = action.payload;
    },
  },
});

export const { connectWallet, disconnectWallet, updateBalance } = walletSlice.actions;
export default walletSlice.reducer;