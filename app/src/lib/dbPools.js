const { Pool } = require('pg');
const config = require('../config');

function makePool(max) {
  return new Pool({
    connectionString: config.databaseUrl,
    max
  });
}

const pools = {
  free: makePool(config.pools.free.max),
  pro: makePool(config.pools.pro.max),
  enterprise: makePool(config.pools.enterprise.max)
};

function getPool(tier) {
  return pools[tier];
}

module.exports = { pools, getPool };