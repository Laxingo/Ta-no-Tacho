const { MongoClient } = require("mongodb");

function buildMongoUri(env = process.env) {
    if (env.MONGODB_URI && env.MONGODB_URI.trim()) {
        return env.MONGODB_URI.trim();
    }

    const host = env.DB_HOST || "localhost";
    const port = Number(env.DB_PORT || 27017);
    const dbName = env.DB_NAME || "ta_no_tacho_reviews";
    const user = env.DB_USER;
    const password = env.DB_PASSWORD || "";
    const authSource = env.DB_AUTH_SOURCE || "admin";

    if (user && user.trim()) {
        return (
            `mongodb://${encodeURIComponent(user.trim())}:${encodeURIComponent(password)}` +
            `@${host}:${port}/${encodeURIComponent(dbName)}?authSource=${encodeURIComponent(authSource)}`
        );
    }

    return `mongodb://${host}:${port}/${encodeURIComponent(dbName)}`;
}

function buildMongoOptions(env = process.env) {
    const options = {
        serverSelectionTimeoutMS: Number(env.DB_TIMEOUT_MS || 5000)
    };
    const caFile = env.DB_TLS_CA || env.DB_SSL_CA;
    if (caFile && caFile.trim()) {
        options.tls = true;
        options.tlsCAFile = caFile.trim();
    }
    return options;
}

let client = null;

const db = {
    buildMongoUri,
    buildMongoOptions,
    getClient() {
        if (!client) {
            client = new MongoClient(buildMongoUri(), buildMongoOptions());
        }
        return client;
    },
    getDb() {
        const dbName = process.env.DB_NAME || "ta_no_tacho_reviews";
        return this.getClient().db(dbName);
    },
    async connect() {
        await this.getClient().connect();
        await this.ping();
    },
    async ping() {
        await this.getDb().command({ ping: 1 });
    },
    async close() {
        if (client) {
            await client.close();
            client = null;
        }
    }
};

module.exports = db;
