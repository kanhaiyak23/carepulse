#!/usr/bin/env bash
# Runs each scenario 3 times against a local production build and saves k6 summaries.
# Usage: load/run.sh <results-dir>   (server must already be running on :3200)
set -euo pipefail
OUT=${1:?results dir}
mkdir -p "$OUT"
eval "$(node load/setup.mjs)"
export LOAD_EMAIL LOAD_PHONE LOAD_USER_ID ADMIN_TOKEN SIGNIN_ACTION_ID

run() { # scenario vus
  for i in 1 2 3; do
    k6 run --quiet -e SCENARIO=$1 -e VUS=$2 -e DURATION=${DURATION:-30s} \
      --summary-export "$OUT/$1-run$i.json" load/carepulse.js > "$OUT/$1-run$i.txt" 2>&1 || true
    sleep 5
  done
}

run landing 50
run signin 20
run dashboard 20
