import { GovernanceAction } from './types';
import { CryptoUtil } from './crypto';

export class GovernanceSystem {
  private actions: Map<string, GovernanceAction> = new Map();
  private ownerAddress: string;

  constructor(ownerAddress: string) {
    this.ownerAddress = ownerAddress;
  }

  createMintProposal(
    proposer: string,
    chainId: 'pow' | 'pos',
    amount: bigint,
    recipient: string,
    reason: string
  ): GovernanceAction {
    const action: GovernanceAction = {
      id: CryptoUtil.hash(`mint-${Date.now()}-${proposer}`),
      type: 'mint',
      proposer,
      chainId,
      amount,
      reason: `Mint ${amount / BigInt(10 ** 18)} DNZ to ${recipient}: ${reason}`,
      executed: false,
      createdAt: Date.now(),
    };

    this.actions.set(action.id, action);
    return action;
  }

  createBurnProposal(
    proposer: string,
    chainId: 'pow' | 'pos',
    amount: bigint,
    reason: string
  ): GovernanceAction {
    const action: GovernanceAction = {
      id: CryptoUtil.hash(`burn-${Date.now()}-${proposer}`),
      type: 'burn',
      proposer,
      chainId,
      amount,
      reason: `Burn ${amount / BigInt(10 ** 18)} DNZ: ${reason}`,
      executed: false,
      createdAt: Date.now(),
    };

    this.actions.set(action.id, action);
    return action;
  }

  createRewardChangeProposal(
    proposer: string,
    chainId: 'pow' | 'pos',
    newReward: bigint,
    reason: string
  ): GovernanceAction {
    const action: GovernanceAction = {
      id: CryptoUtil.hash(`reward-${Date.now()}-${proposer}`),
      type: 'change_reward',
      proposer,
      chainId,
      newValue: newReward,
      reason: `Change ${chainId.toUpperCase()} block reward to ${newReward / BigInt(10 ** 18)} DNZ: ${reason}`,
      executed: false,
      createdAt: Date.now(),
    };

    this.actions.set(action.id, action);
    return action;
  }

  executeAction(actionId: string, executor: string): boolean {
    const action = this.actions.get(actionId);
    
    if (!action) {
      throw new Error('Action not found');
    }

    if (action.executed) {
      throw new Error('Action already executed');
    }

    // Only owner can execute governance actions
    if (executor !== this.ownerAddress) {
      throw new Error('Only owner can execute governance actions');
    }

    action.executed = true;
    action.executedAt = Date.now();

    return true;
  }

  getAction(actionId: string): GovernanceAction | null {
    return this.actions.get(actionId) || null;
  }

  getActions(filter?: {
    type?: GovernanceAction['type'];
    chainId?: 'pow' | 'pos';
    executed?: boolean;
  }): GovernanceAction[] {
    let actions = Array.from(this.actions.values());

    if (filter) {
      if (filter.type !== undefined) {
        actions = actions.filter(a => a.type === filter.type);
      }
      if (filter.chainId !== undefined) {
        actions = actions.filter(a => a.chainId === filter.chainId);
      }
      if (filter.executed !== undefined) {
        actions = actions.filter(a => a.executed === filter.executed);
      }
    }

    return actions.sort((a, b) => b.createdAt - a.createdAt);
  }

  getPendingActions(): GovernanceAction[] {
    return this.getActions({ executed: false });
  }

  getExecutedActions(): GovernanceAction[] {
    return this.getActions({ executed: true });
  }

  getStats(): {
    totalActions: number;
    pendingActions: number;
    executedActions: number;
    totalMinted: bigint;
    totalBurned: bigint;
  } {
    const actions = Array.from(this.actions.values());
    let totalMinted = BigInt(0);
    let totalBurned = BigInt(0);

    for (const action of actions) {
      if (action.executed) {
        if (action.type === 'mint' && action.amount) {
          totalMinted += action.amount;
        } else if (action.type === 'burn' && action.amount) {
          totalBurned += action.amount;
        }
      }
    }

    return {
      totalActions: actions.length,
      pendingActions: actions.filter(a => !a.executed).length,
      executedActions: actions.filter(a => a.executed).length,
      totalMinted,
      totalBurned,
    };
  }

  setOwner(newOwner: string): void {
    this.ownerAddress = newOwner;
  }

  getOwner(): string {
    return this.ownerAddress;
  }
}