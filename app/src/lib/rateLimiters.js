const rateLimit = require('express-rate-limit');
const config = require('../config');

// Use a key generator that groups requests by the X-Tenant-Tier header so
// rate limits apply across all clients in the same tier (tier-wide counting).
const tierKeyGenerator = (req) => {
  const tier = req.header('X-Tenant-Tier');
  return tier || req.ip || 'unknown';
};

// Use MemoryStore for in-memory tier-wide counts. Separate store instances
// are unnecessary since keys are tier names; a shared store keeps counts
// centralized and visible if needed.
const sharedStore = new rateLimit.MemoryStore();

const freeLimiter = rateLimit({
  windowMs: config.rateLimits.free.windowMs,
  max: config.rateLimits.free.max,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: tierKeyGenerator,
  store: sharedStore,
  handler: (req, res) => res.status(429).json({ error: 'Too many requests (free tier)' })
});

const proLimiter = rateLimit({
  windowMs: config.rateLimits.pro.windowMs,
  max: config.rateLimits.pro.max,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: tierKeyGenerator,
  store: sharedStore,
  handler: (req, res) => res.status(429).json({ error: 'Too many requests (pro tier)' })
});

function tierRateLimiter(tier) {
  if (tier === 'free') return freeLimiter;
  if (tier === 'pro') return proLimiter;
  return (req, res, next) => next(); // enterprise no limit
}

module.exports = { tierRateLimiter };