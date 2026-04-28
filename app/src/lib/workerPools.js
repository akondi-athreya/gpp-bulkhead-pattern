const pLimitImport = require('p-limit');
const config = require('../config');

// p-limit v7 is ESM; handle default import when required from CommonJS
const pLimit = typeof pLimitImport === 'function' ? pLimitImport : pLimitImport.default;

const limiters = {
    free: pLimit(config.workers.free),
    pro: pLimit(config.workers.pro),
    enterprise: pLimit(config.workers.enterprise)
};

function runWithTierLimiter(tier, fn) {
    const limiter = limiters[tier];
    return limiter(fn);
}

function getWorkerStats(tier) {
    const limiter = limiters[tier];

    return {
        active: limiter?.activeCount || 0,
        queued: limiter?.pendingCount || 0,
        poolSize: config.workers[tier] || 0
    };
}

function getAllWorkerStats() {
    return {
        free: getWorkerStats('free'),
        pro: getWorkerStats('pro'),
        enterprise: getWorkerStats('enterprise')
    };
}

module.exports = { runWithTierLimiter, getWorkerStats, getAllWorkerStats };