const db = require("../config/db");

function toIsoString(value) {
    return value instanceof Date ? value.toISOString() : value;
}

function serializeReview(doc) {
    if (!doc) return null;
    return {
        id: doc.id,
        userId: doc.userId,
        recipeId: doc.recipeId,
        rating: doc.rating,
        comment: doc.comment ?? null,
        createdAt: toIsoString(doc.createdAt),
        updatedAt: toIsoString(doc.updatedAt)
    };
}

const Review = {
    getCollections() {
        const database = db.getDb();
        return {
            reviews: database.collection("reviews"),
            counters: database.collection("counters")
        };
    },

    async ensureIndexes() {
        const { reviews } = this.getCollections();
        await reviews.createIndex({ id: 1 }, { unique: true, name: "uniq_review_id" });
        await reviews.createIndex(
            { userId: 1, recipeId: 1 },
            { unique: true, name: "uniq_user_recipe" }
        );
        await reviews.createIndex(
            { recipeId: 1, createdAt: -1 },
            { name: "idx_recipe_created" }
        );
    },

    async nextId() {
        const { counters } = this.getCollections();
        const result = await counters.findOneAndUpdate(
            { _id: "reviews" },
            { $inc: { seq: 1 } },
            { upsert: true, returnDocument: "after" }
        );
        const seq = result?.seq ?? result?.value?.seq;
        return Number(seq);
    },

    async findAll({ where = {} } = {}) {
        const { reviews } = this.getCollections();
        const filter = {};
        if (where.recipeId !== undefined) {
            filter.recipeId = where.recipeId;
        }
        const docs = await reviews
            .find(filter, { projection: { _id: 0 } })
            .sort({ createdAt: -1, id: -1 })
            .toArray();
        return docs.map(serializeReview);
    },

    async findById(id) {
        const { reviews } = this.getCollections();
        const doc = await reviews.findOne({ id }, { projection: { _id: 0 } });
        return serializeReview(doc);
    },

    async create({ userId, recipeId, rating, comment = null }) {
        const { reviews } = this.getCollections();
        const existing = await reviews.findOne({ userId, recipeId }, { projection: { id: 1 } });
        if (existing) {
            const duplicateError = new Error("Duplicate review for userId and recipeId");
            duplicateError.code = 11000;
            throw duplicateError;
        }

        const id = await this.nextId();
        const now = new Date().toISOString();
        const doc = {
            id,
            userId,
            recipeId,
            rating,
            comment: comment ?? null,
            createdAt: now,
            updatedAt: now
        };

        await reviews.insertOne({ ...doc });
        return serializeReview(doc);
    },

    async updateById(id, changes) {
        const { reviews } = this.getCollections();
        const updatedAt = new Date().toISOString();
        const result = await reviews.findOneAndUpdate(
            { id },
            { $set: { ...changes, updatedAt } },
            { returnDocument: "after", projection: { _id: 0 } }
        );
        const doc = result && "value" in result ? result.value : result;
        return serializeReview(doc);
    },

    async deleteById(id) {
        const { reviews } = this.getCollections();
        const result = await reviews.deleteOne({ id });
        return (result?.deletedCount || 0) > 0;
    }
};

module.exports = Review;
