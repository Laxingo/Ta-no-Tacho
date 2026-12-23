const fs = require("node:fs");
const { Sequelize } = require("sequelize");

const dialectOptions = process.env.DB_SSL_CA
    ? {
          ssl: {
              ca: fs.readFileSync(process.env.DB_SSL_CA),
              rejectUnauthorized: true
          }
      }
    : process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === "true"
      ? { allowPublicKeyRetrieval: true }
      : {};

module.exports = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASSWORD,
    {
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 3306),
        dialect: "mysql",
        dialectOptions,
        logging: false
    }
);
