const { parentPort, workerData } = require('worker_threads');
const crypto = require('crypto');

class MiningWorker {
  constructor(threadId, intensity) {
    this.threadId = threadId;
    this.intensity = intensity;
    this.currentJob = null;
    this.hashCount = 0;
    this.lastHashReport = Date.now();
  }

  start() {
    parentPort.on('message', (msg) => {
      if (msg.type === 'job') {
        this.currentJob = msg.job;
        this.mine();
      }
    });
  }

  mine() {
    if (!this.currentJob) return;

    const { blockHeader, target, startNonce, endNonce } = this.currentJob;
    const targetBigInt = BigInt('0x' + target);

    for (let nonce = startNonce; nonce < endNonce && this.currentJob; nonce++) {
      const hash = this.kawpowHash(blockHeader, nonce);
      const hashBigInt = BigInt('0x' + hash);
      
      this.hashCount++;

      if (this.hashCount % 10000 === 0) {
        this.reportHashrate();
      }

      if (hashBigInt <= targetBigInt) {
        parentPort.postMessage({
          type: 'block',
          block: {
            header: blockHeader,
            nonce,
            hash,
            height: this.currentJob.height,
          },
        });
        break;
      }

      if (hashBigInt <= targetBigInt * BigInt(256)) {
        parentPort.postMessage({
          type: 'share',
          share: {
            header: blockHeader,
            nonce,
            hash,
          },
        });
      }
    }
  }

  kawpowHash(header, nonce) {
    let hash = crypto.createHash('sha256')
      .update(header + nonce.toString())
      .digest('hex');
    
    for (let i = 0; i < 3; i++) {
      hash = crypto.createHash('sha256')
        .update(hash + i.toString())
        .digest('hex');
    }
    
    return hash;
  }

  reportHashrate() {
    const now = Date.now();
    const timeDiff = (now - this.lastHashReport) / 1000;
    const hashrate = this.hashCount / timeDiff;
    
    parentPort.postMessage({
      type: 'hashrate',
      hashrate,
    });
    
    this.hashCount = 0;
    this.lastHashReport = now;
  }
}

const worker = new MiningWorker(workerData.threadId, workerData.intensity);
worker.start();