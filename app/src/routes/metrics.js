const express = require('express');

const router = express.Router();

const { snapshot } = require('../lib/metricsCollector');
const { getAllWorkerStats } = require('../lib/workerPools');

router.get('/metrics/bulkheads', (req, res) => {
  res.json(snapshot(getAllWorkerStats()));
});

module.exports = router;