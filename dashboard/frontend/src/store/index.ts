import { configureStore } from '@reduxjs/toolkit';
import networkReducer from './slices/networkSlice';
import walletReducer from './slices/walletSlice';
import miningReducer from './slices/miningSlice';
import stakingReducer from './slices/stakingSlice';
import bridgeReducer from './slices/bridgeSlice';
import defiReducer from './slices/defiSlice';

export const store = configureStore({
  reducer: {
    network: networkReducer,
    wallet: walletReducer,
    mining: miningReducer,
    staking: stakingReducer,
    bridge: bridgeReducer,
    defi: defiReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['wallet/connect', 'wallet/disconnect'],
        ignoredPaths: ['wallet.provider', 'wallet.signer'],
      },
    }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;