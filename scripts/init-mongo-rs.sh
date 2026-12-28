#!/usr/bin/env bash
set -euo pipefail

echo "[mongo-rs-init] Waiting for MongoDB members (${MONGO_PRIMARY_HOST}, ${MONGO_REPLICA_2_HOST}, ${MONGO_REPLICA_3_HOST})..."
for host in "${MONGO_PRIMARY_HOST}" "${MONGO_REPLICA_2_HOST}" "${MONGO_REPLICA_3_HOST}"; do
  until mongosh --norc --quiet --host "${host}" --port 27017 --eval "quit(db.runCommand({ ping: 1 }).ok ? 0 : 1)" >/dev/null 2>&1; do
    sleep 2
  done
done

echo "[mongo-rs-init] Configuring replica set '${MONGO_REPLICA_SET:-rsReviews}'..."
mongosh --norc --quiet \
  --host "${MONGO_PRIMARY_HOST}" --port 27017 \
  -u "${MONGO_ROOT_USER}" -p "${MONGO_ROOT_PASSWORD}" \
  --authenticationDatabase admin <<'EOF'
const rsName = process.env.MONGO_REPLICA_SET || "rsReviews";
const m0 = (process.env.MONGO_PRIMARY_HOST || "reviews-db") + ":27017";
const m1 = (process.env.MONGO_REPLICA_2_HOST || "reviews-db-2") + ":27017";
const m2 = (process.env.MONGO_REPLICA_3_HOST || "reviews-db-3") + ":27017";

try {
  const status = rs.status();
  if (status.ok === 1) {
    print("[mongo-rs-init] Replica set already active: " + status.set);
    quit(0);
  }
} catch (err) {
  if (err.codeName !== "NotYetInitialized" && err.code !== 94) {
    print("[mongo-rs-init] Unexpected rs.status() error: " + err.message);
    quit(1);
  }
}

const res = rs.initiate({
  _id: rsName,
  members: [
    { _id: 0, host: m0, priority: 2 },
    { _id: 1, host: m1, priority: 1 },
    { _id: 2, host: m2, priority: 1 }
  ]
});

if (res.ok !== 1) {
  printjson(res);
  quit(1);
}
print("[mongo-rs-init] Replica set initiated successfully: " + rsName);
EOF
