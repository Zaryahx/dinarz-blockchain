import { ValidatorInfo, Transaction, CryptoUtil } from '@dinarz/shared';
import { EventEmitter } from 'events';

export interface StakingPool {
  validatorAddress: string;
  totalStaked: bigint;
  commission: number; // Percentage (0-100)
  delegators: Map<string, bigint>;
  accumulatedRewards: bigint;
  lastRewardBlock: number;
  status: 'active' | 'jailed' | 'unbonding';
  jailReason?: string;
  unbondingHeight?: number;
}

export interface StakingReward {
  validator: string;
  delegator: string;
  amount: bigint;
  blockHeight: number;
  timestamp: number;
}

export interface UnbondingEntry {
  delegator: string;
  validator: string;
  amount: bigint;
  completionTime: number;
  blockHeight: number;
}

export class StakingRewardSystem extends EventEmitter {
  private stakingPools: Map<string, StakingPool> = new Map();
  private unbondingQueue: UnbondingEntry[] = [];
  private rewardHistory: StakingReward[] = [];
  private annualInterestRate: number = 0.12; // 12% APR
  private unbondingPeriod: number = 21 * 24 * 60 * 60 * 1000; // 21 days
  private slashingRate: number = 0.05; // 5% slashing penalty

  constructor() {
    super();
  }

  async createValidator(
    validatorAddress: string,
    selfStake: bigint,
    commission: number,
    moniker: string
  ): Promise<boolean> {
    if (this.stakingPools.has(validatorAddress)) {
      throw new Error('Validator already exists');
    }

    if (commission < 0 || commission > 100) {
      throw new Error('Commission must be between 0 and 100');
    }

    if (selfStake < BigInt(100000) * BigInt(10 ** 18)) {
      throw new Error('Minimum self-stake is 100,000 DNZ');
    }

    const pool: StakingPool = {
      validatorAddress,
      totalStaked: selfStake,
      commission,
      delegators: new Map([[validatorAddress, selfStake]]),
      accumulatedRewards: BigInt(0),
      lastRewardBlock: 0,
      status: 'active'
    };

    this.stakingPools.set(validatorAddress, pool);

    this.emit('validator:created', {
      validator: validatorAddress,
      selfStake: selfStake.toString(),
      commission,
      moniker
    });

    return true;
  }

  async delegate(
    delegatorAddress: string,
    validatorAddress: string,
    amount: bigint
  ): Promise<boolean> {
    const pool = this.stakingPools.get(validatorAddress);
    if (!pool) {
      throw new Error('Validator not found');
    }

    if (pool.status !== 'active') {
      throw new Error('Cannot delegate to inactive validator');
    }

    if (amount < BigInt(1) * BigInt(10 ** 18)) {
      throw new Error('Minimum delegation is 1 DNZ');
    }

    // Add delegation
    const currentStake = pool.delegators.get(delegatorAddress) || BigInt(0);
    pool.delegators.set(delegatorAddress, currentStake + amount);
    pool.totalStaked += amount;

    this.emit('delegation:added', {
      delegator: delegatorAddress,
      validator: validatorAddress,
      amount: amount.toString(),
      newTotal: pool.totalStaked.toString()
    });

    return true;
  }

  async undelegate(
    delegatorAddress: string,
    validatorAddress: string,
    amount: bigint,
    currentBlockHeight: number
  ): Promise<UnbondingEntry> {
    const pool = this.stakingPools.get(validatorAddress);
    if (!pool) {
      throw new Error('Validator not found');
    }

    const currentStake = pool.delegators.get(delegatorAddress) || BigInt(0);
    if (currentStake < amount) {
      throw new Error('Insufficient staked amount');
    }

    // For validators, ensure they maintain minimum self-stake
    if (delegatorAddress === validatorAddress) {
      const newSelfStake = currentStake - amount;
      if (newSelfStake < BigInt(100000) * BigInt(10 ** 18)) {
        throw new Error('Validator must maintain minimum self-stake of 100,000 DNZ');
      }
    }

    // Update delegation
    pool.delegators.set(delegatorAddress, currentStake - amount);
    pool.totalStaked -= amount;

    // Create unbonding entry
    const unbondingEntry: UnbondingEntry = {
      delegator: delegatorAddress,
      validator: validatorAddress,
      amount,
      completionTime: Date.now() + this.unbondingPeriod,
      blockHeight: currentBlockHeight
    };

    this.unbondingQueue.push(unbondingEntry);

    this.emit('undelegation:started', {
      delegator: delegatorAddress,
      validator: validatorAddress,
      amount: amount.toString(),
      completionTime: unbondingEntry.completionTime
    });

    return unbondingEntry;
  }

  async processUnbonding(currentTime: number): Promise<UnbondingEntry[]> {
    const completed: UnbondingEntry[] = [];
    
    this.unbondingQueue = this.unbondingQueue.filter(entry => {
      if (currentTime >= entry.completionTime) {
        completed.push(entry);
        
        this.emit('undelegation:completed', {
          delegator: entry.delegator,
          validator: entry.validator,
          amount: entry.amount.toString()
        });
        
        return false;
      }
      return true;
    });

    return completed;
  }

  async distributeRewards(
    validatorAddress: string,
    blockReward: bigint,
    blockHeight: number
  ): Promise<StakingReward[]> {
    const pool = this.stakingPools.get(validatorAddress);
    if (!pool || pool.status !== 'active') {
      return [];
    }

    const rewards: StakingReward[] = [];
    
    // Calculate commission
    const commissionAmount = (blockReward * BigInt(pool.commission)) / BigInt(100);
    const delegatorRewards = blockReward - commissionAmount;

    // Distribute to validator (commission + their stake share)
    const validatorStake = pool.delegators.get(validatorAddress) || BigInt(0);
    const validatorShare = pool.totalStaked > 0 
      ? (delegatorRewards * validatorStake) / pool.totalStaked 
      : BigInt(0);
    
    const validatorTotalReward = commissionAmount + validatorShare;
    
    if (validatorTotalReward > 0) {
      const validatorReward: StakingReward = {
        validator: validatorAddress,
        delegator: validatorAddress,
        amount: validatorTotalReward,
        blockHeight,
        timestamp: Date.now()
      };
      
      rewards.push(validatorReward);
      this.rewardHistory.push(validatorReward);
    }

    // Distribute to other delegators
    for (const [delegatorAddress, stakedAmount] of pool.delegators.entries()) {
      if (delegatorAddress === validatorAddress) continue;
      
      const delegatorReward = pool.totalStaked > 0 
        ? (delegatorRewards * stakedAmount) / pool.totalStaked 
        : BigInt(0);
      
      if (delegatorReward > 0) {
        const reward: StakingReward = {
          validator: validatorAddress,
          delegator: delegatorAddress,
          amount: delegatorReward,
          blockHeight,
          timestamp: Date.now()
        };
        
        rewards.push(reward);
        this.rewardHistory.push(reward);
      }
    }

    pool.accumulatedRewards += blockReward;
    pool.lastRewardBlock = blockHeight;

    return rewards;
  }

  async slashValidator(
    validatorAddress: string,
    reason: string,
    blockHeight: number
  ): Promise<bigint> {
    const pool = this.stakingPools.get(validatorAddress);
    if (!pool) {
      throw new Error('Validator not found');
    }

    // Calculate slashing amount
    const slashAmount = (pool.totalStaked * BigInt(Math.floor(this.slashingRate * 100))) / BigInt(100);
    
    // Apply slashing proportionally to all delegators
    for (const [delegatorAddress, stakedAmount] of pool.delegators.entries()) {
      const delegatorSlash = (slashAmount * stakedAmount) / pool.totalStaked;
      const newStake = stakedAmount - delegatorSlash;
      pool.delegators.set(delegatorAddress, newStake);
    }

    pool.totalStaked -= slashAmount;
    pool.status = 'jailed';
    pool.jailReason = reason;

    this.emit('validator:slashed', {
      validator: validatorAddress,
      reason,
      slashAmount: slashAmount.toString(),
      blockHeight
    });

    return slashAmount;
  }

  async unjailValidator(validatorAddress: string): Promise<boolean> {
    const pool = this.stakingPools.get(validatorAddress);
    if (!pool) {
      throw new Error('Validator not found');
    }

    if (pool.status !== 'jailed') {
      throw new Error('Validator is not jailed');
    }

    // Check if validator still meets minimum requirements
    const validatorStake = pool.delegators.get(validatorAddress) || BigInt(0);
    if (validatorStake < BigInt(100000) * BigInt(10 ** 18)) {
      throw new Error('Validator must have minimum 100,000 DNZ self-stake to unjail');
    }

    pool.status = 'active';
    delete pool.jailReason;

    this.emit('validator:unjailed', {
      validator: validatorAddress
    });

    return true;
  }

  getValidatorPool(validatorAddress: string): StakingPool | null {
    return this.stakingPools.get(validatorAddress) || null;
  }

  getAllValidators(): StakingPool[] {
    return Array.from(this.stakingPools.values());
  }

  getActiveValidators(): StakingPool[] {
    return Array.from(this.stakingPools.values()).filter(pool => pool.status === 'active');
  }

  getDelegation(delegatorAddress: string, validatorAddress: string): bigint {
    const pool = this.stakingPools.get(validatorAddress);
    return pool?.delegators.get(delegatorAddress) || BigInt(0);
  }

  getDelegatorRewards(delegatorAddress: string): StakingReward[] {
    return this.rewardHistory.filter(reward => reward.delegator === delegatorAddress);
  }

  getUnbondingEntries(delegatorAddress: string): UnbondingEntry[] {
    return this.unbondingQueue.filter(entry => entry.delegator === delegatorAddress);
  }

  getTotalStaked(): bigint {
    let total = BigInt(0);
    for (const pool of this.stakingPools.values()) {
      total += pool.totalStaked;
    }
    return total;
  }

  getAPR(validatorAddress: string): number {
    const pool = this.stakingPools.get(validatorAddress);
    if (!pool) return 0;

    // Calculate based on recent rewards and total stake
    const recentRewards = this.rewardHistory
      .filter(r => r.validator === validatorAddress)
      .slice(-100); // Last 100 rewards

    if (recentRewards.length === 0) return this.annualInterestRate;

    const totalRewards = recentRewards.reduce((sum, r) => sum + r.amount, BigInt(0));
    const avgRewardPerBlock = totalRewards / BigInt(recentRewards.length);
    
    // Assume 28,800 blocks per day (3s block time)
    const dailyRewards = avgRewardPerBlock * BigInt(28800);
    const annualRewards = dailyRewards * BigInt(365);
    
    if (pool.totalStaked === BigInt(0)) return 0;
    
    const apr = Number((annualRewards * BigInt(100)) / pool.totalStaked) / 100;
    return Math.max(0, Math.min(1, apr)); // Cap between 0% and 100%
  }
}