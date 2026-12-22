const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

module.exports = sequelize.define(
    "Recipe",
    {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        authorId: { type: DataTypes.INTEGER, allowNull: false },
        title: { type: DataTypes.STRING(150), allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: false },
        imageUrl: { type: DataTypes.TEXT("medium"), allowNull: true },
        ingredients: { type: DataTypes.JSON, allowNull: false },
        steps: { type: DataTypes.JSON, allowNull: false },
        prepTime: { type: DataTypes.INTEGER, allowNull: false },
        servings: { type: DataTypes.INTEGER, allowNull: false },
        categories: { type: DataTypes.JSON, allowNull: false },
        restrictions: { type: DataTypes.JSON, allowNull: false }
    },
    { tableName: "recipes", timestamps: true }
);
