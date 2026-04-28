module.exports = function tenantMiddleware(req, res, next) {
    const tier = req.header('X-Tenant-Tier');
    if (!tier || !['free', 'pro', 'enterprise'].includes(tier)) {
        return res.status(400).json({ error: 'Missing or invalid X-Tenant-Tier header' });
    }
    req.tier = tier;
    next();
};