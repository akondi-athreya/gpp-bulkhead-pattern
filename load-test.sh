#!/usr/bin/env bash
set -u

BASE_URL="${BASE_URL:-http://localhost:3000}"
DURATION_SECONDS="${DURATION_SECONDS:-30}"
FREE_WORKERS="${FREE_WORKERS:-20}"
PRO_RPS="${PRO_RPS:-2}"
ENTERPRISE_RPS="${ENTERPRISE_RPS:-2}"

WORK_DIR="$(mktemp -d)"
FREE_LOG="$WORK_DIR/free.log"
PRO_LOG="$WORK_DIR/pro.log"
ENT_LOG="$WORK_DIR/enterprise.log"
METRICS_BEFORE="$WORK_DIR/metrics-before.json"
METRICS_DURING="$WORK_DIR/metrics-during.json"
METRICS_AFTER="$WORK_DIR/metrics-after.json"

cleanup() {
  rm -rf "$WORK_DIR"
}
trap cleanup EXIT

now_epoch() {
  date +%s
}

request_once() {
  local tier="$1"

  # Capture both HTTP status and latency; keep running even on network errors.
  local result
  result="$(curl -sS -o /dev/null -w "%{http_code} %{time_total}" -H "X-Tenant-Tier: $tier" "$BASE_URL/api/data" 2>/dev/null || echo "000 0")"

  local status latency_s latency_ms
  status="$(echo "$result" | awk '{print $1}')"
  latency_s="$(echo "$result" | awk '{print $2}')"
  latency_ms="$(awk -v t="$latency_s" 'BEGIN { printf("%.2f", t * 1000) }')"

  echo "$status $latency_ms"
}

free_worker() {
  local end_ts="$1"
  while [ "$(now_epoch)" -lt "$end_ts" ]; do
    request_once "free" >> "$FREE_LOG"
  done
}

steady_tier_load() {
  local tier="$1"
  local rps="$2"
  local end_ts="$3"

  if [ "$rps" -le 0 ] 2>/dev/null; then
    return
  fi

  local interval
  interval="$(awk -v r="$rps" 'BEGIN { printf("%.3f", 1 / r) }')"

  while [ "$(now_epoch)" -lt "$end_ts" ]; do
    request_once "$tier" >> "$WORK_DIR/$tier.log"
    sleep "$interval"
  done
}

print_summary() {
  local tier="$1"
  local file="$2"

  local total ok too_many unavailable other avg p95
  total="$(wc -l < "$file" | tr -d ' ')"
  ok="$(awk '$1 ~ /^2/ {c++} END {print c+0}' "$file")"
  too_many="$(awk '$1 == 429 {c++} END {print c+0}' "$file")"
  unavailable="$(awk '$1 == 503 {c++} END {print c+0}' "$file")"
  other="$(awk '$1 !~ /^2/ && $1 != 429 && $1 != 503 {c++} END {print c+0}' "$file")"
  avg="$(awk '{sum += $2; c++} END { if (c==0) print "0.00"; else printf("%.2f", sum/c) }' "$file")"
  p95="$(awk '{print $2}' "$file" | sort -n | awk '{a[NR]=$1} END { if (NR==0) print "0.00"; else { i=int(NR*0.95); if (i<1) i=1; printf("%.2f", a[i]) } }')"

  echo "Tier: $tier"
  echo "  Total requests : $total"
  echo "  2xx success    : $ok"
  echo "  429 responses  : $too_many"
  echo "  503 responses  : $unavailable"
  echo "  Other/non-HTTP : $other"
  echo "  Avg latency ms : $avg"
  echo "  P95 latency ms : $p95"
}

if ! command -v curl >/dev/null 2>&1; then
  echo "Error: curl is required."
  exit 1
fi

echo "Starting bulkhead load test"
echo "  Base URL           : $BASE_URL"
echo "  Duration           : ${DURATION_SECONDS}s"
echo "  Free workers       : $FREE_WORKERS"
echo "  Pro RPS            : $PRO_RPS"
echo "  Enterprise RPS     : $ENTERPRISE_RPS"

curl -sS "$BASE_URL/metrics/bulkheads" > "$METRICS_BEFORE" 2>/dev/null || true

END_TS="$(( $(now_epoch) + DURATION_SECONDS ))"
HALF_SECONDS="$(( DURATION_SECONDS / 2 ))"

for _ in $(seq 1 "$FREE_WORKERS"); do
  free_worker "$END_TS" &
done
FREE_PID_GROUP=$!

steady_tier_load "pro" "$PRO_RPS" "$END_TS" &
PRO_PID=$!
steady_tier_load "enterprise" "$ENTERPRISE_RPS" "$END_TS" &
ENT_PID=$!

(
  sleep "$HALF_SECONDS"
  curl -sS "$BASE_URL/metrics/bulkheads" > "$METRICS_DURING" 2>/dev/null || true
) &
MID_PID=$!

wait "$PRO_PID"
wait "$ENT_PID"
wait "$MID_PID"
wait || true

curl -sS "$BASE_URL/metrics/bulkheads" > "$METRICS_AFTER" 2>/dev/null || true

echo
echo "===== Load Test Summary ====="
print_summary "free" "$FREE_LOG"
print_summary "pro" "$PRO_LOG"
print_summary "enterprise" "$ENT_LOG"

echo
echo "===== Metrics Snapshots ====="
echo "Before:"
cat "$METRICS_BEFORE"
echo
echo "During:"
cat "$METRICS_DURING"
echo
echo "After:"
cat "$METRICS_AFTER"

echo
echo "Done."
