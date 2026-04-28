const CircuitBreaker = require('opossum');
const config = require('../config');

const breakers = {};
const defaultBreakerState = 'CLOSED';

function normalizeState(breaker) {
  if (!breaker) {
    return 'UNKNOWN';
  }

  if (breaker.opened) return 'OPEN';
  if (breaker.halfOpen) return 'HALF_OPEN';
  if (breaker.closed) return 'CLOSED';

  return 'UNKNOWN';
}

function createBreaker(key, action) {
  const opts = {
    errorThresholdPercentage: config.circuitBreaker.errorThresholdPercentage,
    volumeThreshold: config.circuitBreaker.volumeThreshold,
    timeout: config.circuitBreaker.timeout,
    rollingCountTimeout: config.circuitBreaker.rollingCountTimeout,
    resetTimeout: config.circuitBreaker.resetTimeout
  };
  const cb = new CircuitBreaker(action, opts);
  breakers[key] = cb;
  return cb;
}

function getBreaker(key) {
  return breakers[key];
}

function getOrCreateBreaker(key, action) {
  if (breakers[key]) {
    return breakers[key];
  }

  return createBreaker(key, action);
}

function getBreakerState(key) {
  return normalizeState(breakers[key]) === 'UNKNOWN' ? defaultBreakerState : normalizeState(breakers[key]);
}

module.exports = { createBreaker, getBreaker, getOrCreateBreaker, getBreakerState, breakers };