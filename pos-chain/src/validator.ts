import { ValidatorInfo, CONSTANTS } from '@dinarz/shared';
import { EventEmitter } from 'events';

export class ValidatorManager extends EventEmitter {
  private validators: Map<string, ValidatorInfo> = new Map();
  private activeValidators: string[] = [];
  private readonly maxValidators = CONSTANTS.MAX_VALIDATORS;
  private readonly minStake = CONSTANTS.MIN_VALIDATOR_STAKE;

  registerValidator(address: string, stake: bigint): boolean {
    if (stake < this.minStake) {
      console.error(`Stake ${stake} is below minimum ${this.minStake}`);
      return false;
    }

    const validator: ValidatorInfo = {
      address,
      stake,
      commission: 5,
      status: 'pending',
      lastActiveBlock: 0,
      totalRewards: BigInt(0),
      delegators: new Map(),
    };

    this.validators.set(address, validator);
    this.updateActiveValidators();
    this.emit('validator:registered', validator);
    return true;
  }

  delegate(delegator: string, validator: string, amount: bigint): boolean {
    const validatorInfo = this.validators.get(validator);
    if (!validatorInfo) {
      console.error(`Validator ${validator} not found`);
      return false;
    }

    const currentDelegation = validatorInfo.delegators.get(delegator) || BigInt(0);
    validatorInfo.delegators.set(delegator, currentDelegation + amount);
    validatorInfo.stake += amount;

    this.updateActiveValidators();
    this.emit('delegation:added', { delegator, validator, amount });
    return true;
  }

  undelegate(delegator: string, validator: string, amount: bigint): boolean {
    const validatorInfo = this.validators.get(validator);
    if (!validatorInfo) {
      return false;
    }

    const currentDelegation = validatorInfo.delegators.get(delegator) || BigInt(0);
    if (currentDelegation < amount) {
      return false;
    }

    const newDelegation = currentDelegation - amount;
    if (newDelegation === BigInt(0)) {
      validatorInfo.delegators.delete(delegator);
    } else {
      validatorInfo.delegators.set(delegator, newDelegation);
    }

    validatorInfo.stake -= amount;

    if (validatorInfo.stake < this.minStake && validatorInfo.delegators.size === 0) {
      this.validators.delete(validator);
    }

    this.updateActiveValidators();
    this.emit('delegation:removed', { delegator, validator, amount });
    return true;
  }

  private updateActiveValidators(): void {
    const sortedValidators = Array.from(this.validators.entries())
      .filter(([_, info]) => info.status !== 'slashed')
      .sort((a, b) => {
        if (b[1].stake > a[1].stake) return 1;
        if (b[1].stake < a[1].stake) return -1;
        return 0;
      })
      .slice(0, this.maxValidators);

    this.activeValidators = sortedValidators.map(([address]) => address);

    sortedValidators.forEach(([address]) => {
      const validator = this.validators.get(address)!;
      validator.status = 'active';
    });

    this.validators.forEach((validator, address) => {
      if (!this.activeValidators.includes(address) && validator.status === 'active') {
        validator.status = 'inactive';
      }
    });
  }

  getActiveValidators(): string[] {
    return [...this.activeValidators];
  }

  getValidator(address: string): ValidatorInfo | null {
    return this.validators.get(address) || null;
  }

  getAllValidators(): Map<string, ValidatorInfo> {
    return new Map(this.validators);
  }

  getValidators(): ValidatorInfo[] {
    return Array.from(this.validators.values());
  }

  getTotalStaked(): bigint {
    let total = BigInt(0);
    for (const validator of this.validators.values()) {
      total += validator.stake;
    }
    return total;
  }

  selectBlockProducer(seed: string, blockHeight: number): string | null {
    if (this.activeValidators.length === 0) {
      return null;
    }

    const totalStake = this.activeValidators.reduce((sum, address) => {
      const validator = this.validators.get(address)!;
      return sum + validator.stake;
    }, BigInt(0));

    const random = this.generateRandomBigInt(seed + blockHeight.toString());
    const target = random % totalStake;

    let accumulator = BigInt(0);
    for (const address of this.activeValidators) {
      const validator = this.validators.get(address)!;
      accumulator += validator.stake;
      if (accumulator > target) {
        return address;
      }
    }

    return this.activeValidators[0];
  }

  private generateRandomBigInt(seed: string): bigint {
    const crypto = require('crypto');
    const hash = crypto.createHash('sha256').update(seed).digest('hex');
    return BigInt('0x' + hash.slice(0, 16));
  }

  updateValidatorActivity(address: string, blockHeight: number): void {
    const validator = this.validators.get(address);
    if (validator) {
      validator.lastActiveBlock = blockHeight;
    }
  }

  slashValidator(address: string, slashPercentage: number = 10): bigint {
    const validator = this.validators.get(address);
    if (!validator) {
      return BigInt(0);
    }

    const slashAmount = validator.stake * BigInt(slashPercentage) / BigInt(100);
    validator.stake -= slashAmount;
    validator.status = 'slashed';

    this.updateActiveValidators();
    this.emit('validator:slashed', { address, amount: slashAmount });
    return slashAmount;
  }

  distributeRewards(blockReward: bigint, blockProducer: string): Map<string, bigint> {
    const rewards = new Map<string, bigint>();
    const producer = this.validators.get(blockProducer);
    
    if (!producer) {
      return rewards;
    }

    const producerCommission = blockReward * BigInt(producer.commission) / BigInt(100);
    const remainingReward = blockReward - producerCommission;

    rewards.set(blockProducer, producerCommission);
    producer.totalRewards += producerCommission;

    if (producer.delegators.size > 0) {
      const totalDelegation = Array.from(producer.delegators.values())
        .reduce((sum, amount) => sum + amount, BigInt(0));

      producer.delegators.forEach((delegationAmount, delegator) => {
        const delegatorReward = remainingReward * delegationAmount / totalDelegation;
        rewards.set(delegator, delegatorReward);
      });
    } else {
      const currentReward = rewards.get(blockProducer) || BigInt(0);
      rewards.set(blockProducer, currentReward + remainingReward);
      producer.totalRewards += remainingReward;
    }

    return rewards;
  }

  checkValidatorLiveness(currentHeight: number, maxInactiveBlocks: number = 1000): string[] {
    const slashedValidators: string[] = [];

    this.activeValidators.forEach(address => {
      const validator = this.validators.get(address)!;
      const inactiveBlocks = currentHeight - validator.lastActiveBlock;

      if (inactiveBlocks > maxInactiveBlocks) {
        this.slashValidator(address, 5);
        slashedValidators.push(address);
      }
    });

    return slashedValidators;
  }

  getValidatorStats(): {
    totalValidators: number;
    activeValidators: number;
    totalStaked: bigint;
    averageStake: bigint;
  } {
    const totalStaked = Array.from(this.validators.values())
      .reduce((sum, validator) => sum + validator.stake, BigInt(0));

    const averageStake = this.validators.size > 0
      ? totalStaked / BigInt(this.validators.size)
      : BigInt(0);

    return {
      totalValidators: this.validators.size,
      activeValidators: this.activeValidators.length,
      totalStaked,
      averageStake,
    };
  }
}