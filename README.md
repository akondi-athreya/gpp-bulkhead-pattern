# Bulkhead Pattern: Multi-Tenant Resilient API

This project implements a multi-tenant REST API using the bulkhead pattern to isolate resources by subscription tier (`free`, `pro`, `enterprise`).

## What Is Implemented

- Tier-aware API via `X-Tenant-Tier` header.
- Separate PostgreSQL connection pools per tier:
  - `free`: max `5`
  - `pro`: max `20`
  - `enterprise`: max `50`
- Separate request worker limiters per tier (Node concurrency bulkhead simulation):
  - `free`: `10`
  - `pro`: `30`
  - `enterprise`: `60`
- Tiered rate limiting:
  - `free`: `100/min`
  - `pro`: `1000/min`
  - `enterprise`: unlimited
- Per-tier circuit breakers around DB calls.
- Bulkhead metrics endpoint.
- Load test script proving free-tier pressure does not degrade higher tiers.

## Project Structure

```text
bulkhead-pattern/
├── docker-compose.yml
├── .env.example
├── init-db.sql
├── load-test.sh
├── README.md
└── app/
    ├── Dockerfile
    ├── package.json
    └── src/
        ├── server.js
        ├── config/index.js
        ├── routes/
        │   ├── health.js
        │   ├── data.js
        │   └── metrics.js
        ├── controllers/dataController.js
        ├── services/dbService.js
        ├── middleware/
        │   ├── tenant.js
        │   └── errorHandler.js
        └── lib/
            ├── dbPools.js
            ├── workerPools.js
            ├── rateLimiters.js
            ├── circuitBreakers.js
            └── metricsCollector.js
```

## Endpoints

### `GET /health`
Returns:

```json
{"status":"healthy"}
```

### `GET /api/data`
Headers:
- `X-Tenant-Tier`: `free` | `pro` | `enterprise`

Behavior:
- Returns tenant-filtered rows from `tenant_data`.
- Returns `400` for missing/invalid tenant tier.
- Returns `429` when tier rate limit is exceeded (`free`, `pro`).
- Returns `503` when that tier circuit breaker is open.

### `GET /metrics/bulkheads`
Returns per-tier runtime metrics:
- `connectionPool`: active, idle, pending, max
- `threadPool`: active, queued, poolSize
- `circuitBreaker`: state, failures

## Environment Variables

Copy sample:

```bash
cp .env.example .env
```

Main variables:
- `API_PORT`
- `DATABASE_URL`
- `POSTGRES_USER`
- `POSTGRES_PASSWORD`
- `POSTGRES_DB`
- `CB_ERROR_THRESHOLD_PERCENT`
- `CB_RESET_TIMEOUT_MS`
- `CB_ROLLING_COUNT_TIMEOUT_MS`
- `RATE_LIMIT_FREE_PER_MINUTE`
- `RATE_LIMIT_PRO_PER_MINUTE`

## Run with Docker Compose

From repository root:

```bash
docker compose up --build
```

Check status:

```bash
docker compose ps
```

Stop:

```bash
docker compose down
```

## Quick Verification Commands

Health:

```bash
curl -sS http://localhost:3000/health
```

Data by tier:

```bash
curl -sS -H "X-Tenant-Tier: free" http://localhost:3000/api/data
curl -sS -H "X-Tenant-Tier: pro" http://localhost:3000/api/data
curl -sS -H "X-Tenant-Tier: enterprise" http://localhost:3000/api/data
```

Invalid header:

```bash
curl -sS http://localhost:3000/api/data
```

Metrics:

```bash
curl -sS http://localhost:3000/metrics/bulkheads | jq
```

## Circuit Breaker Isolation Test

Trip free-tier breaker only:

```bash
for i in {1..6}; do
  curl -sS -H "X-Tenant-Tier: free" "http://localhost:3000/api/data?force_error=true"
  echo
 done

curl -sS http://localhost:3000/metrics/bulkheads | jq
curl -sS -H "X-Tenant-Tier: pro" http://localhost:3000/api/data | jq
```

Expected:
- Free breaker transitions to `OPEN`.
- Pro and enterprise remain `CLOSED`.
- Pro data request continues to succeed.

## Load Test

Run default load test:

```bash
chmod +x ./load-test.sh
./load-test.sh
```

Tune load profile:

```bash
BASE_URL=http://localhost:3000 DURATION_SECONDS=30 FREE_WORKERS=20 PRO_RPS=2 ENTERPRISE_RPS=2 ./load-test.sh
```

Expected:
- Free tier shows heavy `429` under pressure.
- Pro and enterprise continue returning `2xx` with stable latency.

## Requirement Mapping

- Docker Compose stack with `api` and `db`: `docker-compose.yml`
- `.env.example`: provided at repo root
- DB schema + seed: `init-db.sql`
- API endpoints: `GET /health`, `GET /api/data`, `GET /metrics/bulkheads`
- Free/pro limits + enterprise unlimited: `app/src/lib/rateLimiters.js`
- Per-tier circuit breakers: `app/src/lib/circuitBreakers.js`, `app/src/controllers/dataController.js`
- Load test script: `load-test.sh`

## Notes

- Worker pools are implemented using per-tier `p-limit` concurrency controls, which is a practical Node.js bulkhead strategy.
- Circuit breaker state can move `OPEN -> HALF_OPEN -> CLOSED` based on recovery and configured reset timeout.
