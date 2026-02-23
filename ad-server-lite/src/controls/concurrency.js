class Semaphore {
  constructor(limit) {
    this.limit = limit;
    this.active = 0;
    this.queue = [];
  }

  async acquire(deadlineAt) {
    if (this.active < this.limit) {
      this.active += 1;
      return () => this.release();
    }

    const timeoutMs = Math.max(0, deadlineAt - Date.now());
    if (timeoutMs === 0) {
      return null;
    }

    return new Promise((resolve) => {
      const waiter = { resolve, timeout: null };
      waiter.timeout = setTimeout(() => {
        this.queue = this.queue.filter((w) => w !== waiter);
        resolve(null);
      }, timeoutMs);
      this.queue.push(waiter);
    });
  }

  release() {
    this.active = Math.max(0, this.active - 1);
    if (this.queue.length === 0) {
      return;
    }

    const waiter = this.queue.shift();
    clearTimeout(waiter.timeout);
    this.active += 1;
    waiter.resolve(() => this.release());
  }
}

export class ConcurrencyManager {
  constructor(globalLimit, perDemandLimits = {}) {
    this.globalSemaphore = new Semaphore(globalLimit);
    this.perDemand = new Map();
    Object.entries(perDemandLimits).forEach(([demandId, limit]) => {
      this.perDemand.set(demandId, new Semaphore(limit));
    });
  }

  async acquire(demandId, deadlineAt) {
    const demandSemaphore = this.perDemand.get(demandId);
    const releaseGlobal = await this.globalSemaphore.acquire(deadlineAt);
    if (!releaseGlobal) {
      return null;
    }

    let releaseDemand = null;
    if (demandSemaphore) {
      releaseDemand = await demandSemaphore.acquire(deadlineAt);
      if (!releaseDemand) {
        releaseGlobal();
        return null;
      }
    }

    return () => {
      if (releaseDemand) {
        releaseDemand();
      }
      releaseGlobal();
    };
  }
}
