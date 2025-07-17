import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface ValidatorInfo {
  address: string;
  stake: string;
  commission: number;
  status: string;
  delegators: number;
  totalRewards: string;
}

interface StakingState {
  validators: ValidatorInfo[];
  myStake: string;
  rewards: string;
  apy: number;
  delegations: Map<string, string>;
}

const initialState: StakingState = {
  validators: [],
  myStake: '0',
  rewards: '0',
  apy: 0,
  delegations: new Map(),
};

const stakingSlice = createSlice({
  name: 'staking',
  initialState,
  reducers: {
    updateValidators: (state, action: PayloadAction<ValidatorInfo[]>) => {
      state.validators = action.payload;
    },
    updateMyStake: (state, action: PayloadAction<string>) => {
      state.myStake = action.payload;
    },
    updateRewards: (state, action: PayloadAction<string>) => {
      state.rewards = action.payload;
    },
    updateAPY: (state, action: PayloadAction<number>) => {
      state.apy = action.payload;
    },
    updateDelegations: (state, action: PayloadAction<Map<string, string>>) => {
      state.delegations = action.payload;
    },
  },
});

export const { updateValidators, updateMyStake, updateRewards, updateAPY, updateDelegations } = stakingSlice.actions;
export default stakingSlice.reducer;