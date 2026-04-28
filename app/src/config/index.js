const dotenv = require('dotenv');
dotenv.config();

module.exports = {
  port: Number(process.env.API_PORT || 3000),
  databaseUrl: process.env.DATABASE_URL || 'postgresql://user:password@db:5432/tenantdb',
  pools: {
    free: { max: 5 },
    pro: { max: 20 },
    enterprise: { max: 50 }
  },
  workers: {
    free: 10,
    pro: 30,
    enterprise: 60
  },
  rateLimits: {
    free: { windowMs: 60_000, max: Number(process.env.RATE_LIMIT_FREE_PER_MINUTE || 100) },
    pro: { windowMs: 60_000, max: Number(process.env.RATE_LIMIT_PRO_PER_MINUTE || 1000) }
  },
  circuitBreaker: {
    errorThresholdPercentage: Number(process.env.CB_ERROR_THRESHOLD_PERCENT || 50),
    volumeThreshold: Number(process.env.CB_VOLUME_THRESHOLD || 5),
    timeout: Number(process.env.CB_TIMEOUT_MS || 10_000),
    resetTimeout: Number(process.env.CB_RESET_TIMEOUT_MS || 30_000),
    rollingCountTimeout: Number(process.env.CB_ROLLING_COUNT_TIMEOUT_MS || 60_000)
  }
};