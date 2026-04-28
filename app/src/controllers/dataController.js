const { getPool } = require('../lib/dbPools');
const { getOrCreateBreaker } = require('../lib/circuitBreakers');
const dbService = require('../services/dbService');

async function getData(req, res, next) {
	try {
		const tier = req.tier;
		const forceError = req.query.force_error === 'true';
		const pool = getPool(tier);
		const breaker = getOrCreateBreaker(tier, async ({ pool: activePool, tier: activeTier, forceError: shouldForceError }) => {
			if (shouldForceError) {
				throw new Error('forced error for testing');
			}

			return dbService.getTierData(activePool, activeTier);
		});

		const rows = await breaker.fire({ pool, tier, forceError });
		res.json(rows);
	} catch (err) {
		if (err && (err.code === 'EOPENBREAKER' || err.name === 'OpenCircuitError')) {
			err.status = 503;
			err.message = `circuit breaker open for ${req.tier} tier`;
		}
		next(err);
	}
}

module.exports = { getData };		
