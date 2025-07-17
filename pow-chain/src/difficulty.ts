import { Block, CONSTANTS } from '@dinarz/shared';

export class DifficultyAdjuster {
  private readonly targetBlockTime = CONSTANTS.POW_BLOCK_TIME;
  private readonly adjustmentInterval = CONSTANTS.DIFFICULTY_ADJUSTMENT_INTERVAL;
  private readonly maxAdjustmentFactor = 4;
  private readonly minDifficulty = 1;

  calculateDifficulty(chain: Block[], latestBlock: Block): number {
    if (chain.length < this.adjustmentInterval) {
      return this.minDifficulty;
    }

    if (latestBlock.header.height % this.adjustmentInterval !== 0) {
      return latestBlock.header.difficulty;
    }

    const firstBlock = chain[chain.length - this.adjustmentInterval];
    const actualTime = latestBlock.header.timestamp - firstBlock.header.timestamp;
    const expectedTime = this.targetBlockTime * this.adjustmentInterval * 1000;

    let adjustmentFactor = expectedTime / actualTime;

    if (adjustmentFactor > this.maxAdjustmentFactor) {
      adjustmentFactor = this.maxAdjustmentFactor;
    } else if (adjustmentFactor < 1 / this.maxAdjustmentFactor) {
      adjustmentFactor = 1 / this.maxAdjustmentFactor;
    }

    const newDifficulty = Math.max(
      this.minDifficulty,
      Math.floor(latestBlock.header.difficulty * adjustmentFactor)
    );

    console.log(`Difficulty adjustment: ${latestBlock.header.difficulty} -> ${newDifficulty}`);
    console.log(`Actual time: ${actualTime}ms, Expected time: ${expectedTime}ms`);
    console.log(`Adjustment factor: ${adjustmentFactor}`);

    return newDifficulty;
  }

  getDarkGravityWaveTarget(chain: Block[], latestBlock: Block): number {
    const blockCount = 24;
    const targetSpacing = this.targetBlockTime;
    
    if (chain.length < blockCount + 1) {
      return this.minDifficulty;
    }

    let avgTarget = BigInt(0);
    let pastTargetAvg = BigInt(0);
    
    for (let i = 0; i < blockCount; i++) {
      const block = chain[chain.length - 1 - i];
      avgTarget += BigInt(block.header.difficulty);
    }
    
    avgTarget = avgTarget / BigInt(blockCount);
    pastTargetAvg = avgTarget;

    const firstBlock = chain[chain.length - blockCount - 1];
    let actualTimespan = latestBlock.header.timestamp - firstBlock.header.timestamp;
    let targetTimespan = blockCount * targetSpacing * 1000;

    if (actualTimespan < targetTimespan / 3) {
      actualTimespan = targetTimespan / 3;
    }
    if (actualTimespan > targetTimespan * 3) {
      actualTimespan = targetTimespan * 3;
    }

    const newTarget = pastTargetAvg * BigInt(actualTimespan) / BigInt(targetTimespan);
    
    return Math.max(this.minDifficulty, Number(newTarget));
  }

  estimateNextBlockTime(currentDifficulty: number, networkHashrate: bigint): number {
    const target = BigInt(2) ** BigInt(256) / BigInt(currentDifficulty);
    const expectedHashes = BigInt(2) ** BigInt(256) / target;
    const expectedSeconds = Number(expectedHashes / networkHashrate);
    return expectedSeconds;
  }

  getRetargetTime(currentHeight: number): number {
    const blocksUntilRetarget = this.adjustmentInterval - (currentHeight % this.adjustmentInterval);
    return blocksUntilRetarget * this.targetBlockTime;
  }
}