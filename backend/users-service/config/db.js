const fs = require("node:fs");
const { Sequelize } = require("sequelize");

const dialectOptions = process.env.DB_SSL_CA
    ? {
          ssl: {
              ca: fs.readFileSync(process.env.DB_SSL_CA),
              rejectUnauthorized: true,
              verifyIdentity: false
          }
      }
    : process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === "true"
      ? { allowPublicKeyRetrieval: true }
      : {};

const sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASSWORD,
    {
        host: process.env.DB_HOST,
        port: process.env.DB_PORT,
        dialect: "mysql",
        dialectOptions,
        logging: false
    }
);

module.exports = sequelize;