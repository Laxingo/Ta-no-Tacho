const fs = require("node:fs");
const { Sequelize } = require("sequelize");

const hasCaFile = Boolean(process.env.DB_SSL_CA && fs.existsSync(process.env.DB_SSL_CA));

const dialectOptions = hasCaFile
    ? {
          ssl: {
              ca: fs.readFileSync(process.env.DB_SSL_CA),
              rejectUnauthorized: true,
              verifyIdentity: false
          }
      }
    : process.env.DB_SSL_REQUIRED === "true"
      ? {
            ssl: {
                rejectUnauthorized: false
            }
        }
      : process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === "true"
        ? { allowPublicKeyRetrieval: true }
        : {};

const writePort = Number(process.env.DB_PORT || 3306);
const replicaHost = process.env.DB_REPLICA_HOST && process.env.DB_REPLICA_HOST.trim();

const connectionOptions = replicaHost
    ? {
          dialect: "mysql",
          dialectOptions,
          logging: false,
          replication: {
              write: {
                  host: process.env.DB_HOST,
                  port: writePort,
                  username: process.env.DB_USER,
                  password: process.env.DB_PASSWORD
              },
              read: [
                  {
                      host: replicaHost,
                      port: Number(process.env.DB_REPLICA_PORT || writePort),
                      username: process.env.DB_USER,
                      password: process.env.DB_PASSWORD
                  }
              ]
          }
      }
    : {
          host: process.env.DB_HOST,
          port: writePort,
          dialect: "mysql",
          dialectOptions,
          logging: false
      };

const sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASSWORD,
    connectionOptions
);

module.exports = sequelize;
