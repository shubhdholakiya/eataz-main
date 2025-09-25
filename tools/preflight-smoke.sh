#!/usr/bin/env bash
ORIGIN=${1:-http://localhost:8080}
URL=${2:-http://localhost:5000/api/auth/sync}

echo "== Preflight =="
curl -s -i -X OPTIONS "$URL" \
  -H "Origin: $ORIGIN" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: content-type" | sed -n '1,20p'

echo "== Expect Access-Control-Allow-Origin: $ORIGIN and Access-Control-Allow-Credentials: true =="
