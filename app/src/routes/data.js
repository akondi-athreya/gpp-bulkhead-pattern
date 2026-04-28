const express = require('express');
const router = express.Router();
const tenant = require('../middleware/tenant');
const { tierRateLimiter } = require('../lib/rateLimiters');
const { runWithTierLimiter } = require('../lib/workerPools');
const { getData } = require('../controllers/dataController');

router.get('/api/data', tenant, (req, res, next) => {
	const limiterMiddleware = tierRateLimiter(req.tier);
	limiterMiddleware(req, res, (err) => {
		if (err) return next(err);
		runWithTierLimiter(req.tier, () => getData(req, res, next)).catch(next);
	});
	
});

module.exports = router;
