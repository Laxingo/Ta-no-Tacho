#!/usr/bin/env bash
set -euo pipefail

export MYSQL_PWD="${MYSQL_ROOT_PASSWORD}"

EFFECTIVE_REPL_USER="${REPL_USER:-repl_user}"
if [ -n "${MYSQL_REPL_PASSWORD:-}" ]; then
  EFFECTIVE_REPL_PASS="${MYSQL_REPL_PASSWORD}"
else
  EFFECTIVE_REPL_PASS="$(printf 'repl:%s' "${FALLBACK_REPL_SEED}" | sha256sum | cut -c1-32)"
fi

echo "[mysql-repl-init] Waiting for primary (${PRIMARY_HOST}) and replica (${REPLICA_HOST})..."
until mysql -h "${PRIMARY_HOST}" -uroot --ssl-mode=REQUIRED -e "SELECT 1" >/dev/null 2>&1; do
  sleep 2
done

until mysql -h "${REPLICA_HOST}" -uroot --ssl-mode=REQUIRED -e "SELECT 1" >/dev/null 2>&1; do
  sleep 2
done

ESC_REPL_PASS="${EFFECTIVE_REPL_PASS//\'/\'\'}"

echo "[mysql-repl-init] Ensuring SSL replication user '${EFFECTIVE_REPL_USER}' on ${PRIMARY_HOST}..."
mysql -h "${PRIMARY_HOST}" -uroot --ssl-mode=REQUIRED <<SQL
SET sql_log_bin = 0;
CREATE USER IF NOT EXISTS '${EFFECTIVE_REPL_USER}'@'%' IDENTIFIED BY '${ESC_REPL_PASS}' REQUIRE SSL;
ALTER USER '${EFFECTIVE_REPL_USER}'@'%' IDENTIFIED BY '${ESC_REPL_PASS}' REQUIRE SSL;
GRANT REPLICATION SLAVE, REPLICATION CLIENT ON *.* TO '${EFFECTIVE_REPL_USER}'@'%';
FLUSH PRIVILEGES;
SET sql_log_bin = 1;
SQL

EXISTING_CHANNEL="$(mysql -h "${REPLICA_HOST}" -uroot --ssl-mode=REQUIRED -Nse "SHOW REPLICA STATUS" | head -n 1 || true)"

if [ -z "${EXISTING_CHANNEL}" ]; then
  echo "[mysql-repl-init] Syncing initial GTID snapshot of '${APP_DB}' from ${PRIMARY_HOST} to ${REPLICA_HOST}..."
  mysql -h "${REPLICA_HOST}" -uroot --ssl-mode=REQUIRED -e "STOP REPLICA; SET GLOBAL super_read_only = OFF; SET GLOBAL read_only = OFF; RESET BINARY LOGS AND GTIDS;"
  mysqldump -h "${PRIMARY_HOST}" -uroot --ssl-mode=REQUIRED \
    --single-transaction --routines --triggers --set-gtid-purged=AUTO \
    --databases "${APP_DB}" | mysql -h "${REPLICA_HOST}" -uroot --ssl-mode=REQUIRED

  echo "[mysql-repl-init] Starting GTID auto-position replication on ${REPLICA_HOST}..."
  mysql -h "${REPLICA_HOST}" -uroot --ssl-mode=REQUIRED <<SQL
CHANGE REPLICATION SOURCE TO
  SOURCE_HOST='${PRIMARY_HOST}',
  SOURCE_PORT=3306,
  SOURCE_USER='${EFFECTIVE_REPL_USER}',
  SOURCE_PASSWORD='${ESC_REPL_PASS}',
  SOURCE_AUTO_POSITION=1,
  SOURCE_SSL=1,
  SOURCE_CONNECT_RETRY=5,
  SOURCE_RETRY_COUNT=60;
START REPLICA;
SET PERSIST read_only = ON;
SET PERSIST super_read_only = ON;
SQL
else
  echo "[mysql-repl-init] Replication channel already present on ${REPLICA_HOST}; ensuring replica threads are active..."
  mysql -h "${REPLICA_HOST}" -uroot --ssl-mode=REQUIRED <<SQL
START REPLICA;
SET PERSIST read_only = ON;
SET PERSIST super_read_only = ON;
SQL
fi

echo "[mysql-repl-init] Primary-Replica GTID replication ready: ${PRIMARY_HOST} -> ${REPLICA_HOST}"
