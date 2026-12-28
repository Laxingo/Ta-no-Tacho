#!/usr/bin/env bash
set -euo pipefail

KEY_MATERIAL="${MONGO_REPLICA_KEY:-}"
if [ -z "${KEY_MATERIAL}" ]; then
  if [ -z "${MONGO_KEY_SEED:-}" ]; then
    echo "[mongo-repl] Either MONGO_REPLICA_KEY or MONGO_KEY_SEED must be set." >&2
    exit 1
  fi
  KEY_MATERIAL="ta-no-tacho-rs:${MONGO_KEY_SEED}"
fi

printf '%s' "${KEY_MATERIAL}" | sha256sum | awk '{print $1}' > /tmp/mongo-keyfile
chmod 400 /tmp/mongo-keyfile
chown mongodb:mongodb /tmp/mongo-keyfile

exec docker-entrypoint.sh mongod \
  --replSet "${MONGO_REPLICA_SET:-rsReviews}" \
  --keyFile /tmp/mongo-keyfile \
  --bind_ip_all
