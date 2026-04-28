const client = require('prom-client');
const { pools } = require('./dbPools');
const { breakers, getBreakerState } = require('./circuitBreakers');
const config = require('../config');

function snapshot(workerStats = {}) {
  const makePoolStats = (pool, tier) => ({
    active: (pool && pool.totalCount) ? pool.totalCount - (pool.idleCount || 0) : 0,
    idle: (pool && pool.idleCount) ? pool.idleCount : 0,
    pending: (pool && pool.waitingCount) ? pool.waitingCount : 0,
    max: config.pools[tier].max
  });

  return {
    free: {
      connectionPool: makePoolStats(pools.free, 'free'),
      threadPool: workerStats.free || { active: 0, queued: 0, poolSize: 0 },
      circuitBreaker: { state: getBreakerState('free'), failures: breakers.free ? breakers.free.stats.failures || breakers.free.stats.failed || 0 : 0 }
    },
    pro: {
      connectionPool: makePoolStats(pools.pro, 'pro'),
      threadPool: workerStats.pro || { active: 0, queued: 0, poolSize: 0 },
      circuitBreaker: { state: getBreakerState('pro'), failures: breakers.pro ? breakers.pro.stats.failures || breakers.pro.stats.failed || 0 : 0 }
    },
    enterprise: {
      connectionPool: makePoolStats(pools.enterprise, 'enterprise'),
      threadPool: workerStats.enterprise || { active: 0, queued: 0, poolSize: 0 },
      circuitBreaker: { state: getBreakerState('enterprise'), failures: breakers.enterprise ? breakers.enterprise.stats.failures || breakers.enterprise.stats.failed || 0 : 0 }
    }
  };
}

module.exports = { snapshot };