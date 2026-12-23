const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

module.exports = sequelize.define(
    "Review",
    {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        userId: { type: DataTypes.INTEGER, allowNull: false },
        recipeId: { type: DataTypes.INTEGER, allowNull: false },
        rating: {
            type: DataTypes.INTEGER,
            allowNull: false,
            validate: { min: 1, max: 5 }
        },
        comment: { type: DataTypes.TEXT, allowNull: true, defaultValue: null }
    },
    {
        tableName: "reviews",
        timestamps: true,
        indexes: [
            { unique: true, fields: ["userId", "recipeId"] },
            { fields: ["recipeId"] }
        ]
    }
);
