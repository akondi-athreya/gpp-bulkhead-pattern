const express = require('express');

const app = express();

app.use(express.static('public'));

const config = require('./config');

const PORT = config.port || process.env.PORT || 3000;

// Import routes and middleware
const healthRoutes = require('./routes/health');
const dataRoutes = require('./routes/data');
const metricsRoutes = require('./routes/metrics');
const errorHandler = require('./middleware/errorHandler');

// Use routes
app.use(healthRoutes);
app.use(dataRoutes);
app.use(metricsRoutes);

// Error handler (ensure JSON error responses)
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});