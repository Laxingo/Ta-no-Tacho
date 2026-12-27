const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

function assertValidCalendarDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new Error("Data inválida; esperado YYYY-MM-DD.");
    }
    const [y, m, d] = value.split("-").map(Number);
    const utc = new Date(Date.UTC(y, m - 1, d));
    if (
        utc.getUTCFullYear() !== y ||
        utc.getUTCMonth() + 1 !== m ||
        utc.getUTCDate() !== d
    ) {
        throw new Error("Data de calendário inválida.");
    }
}

module.exports = sequelize.define(
    "MealPlanItem",
    {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        mealPlanId: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: "meal_plans",
                key: "id"
            },
            onDelete: "CASCADE",
            onUpdate: "CASCADE",
            validate: { isInt: true, min: 1 }
        },
        recipeId: {
            type: DataTypes.INTEGER,
            allowNull: false,
            validate: { isInt: true, min: 1 }
        },
        date: {
            type: DataTypes.DATEONLY,
            allowNull: false,
            validate: { isValidCalendarDate: assertValidCalendarDate }
        },
        mealType: {
            type: DataTypes.ENUM("breakfast", "lunch", "dinner", "snack"),
            allowNull: false,
            validate: {
                isIn: [["breakfast", "lunch", "dinner", "snack"]]
            }
        },
        servings: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 1,
            validate: { isInt: true, min: 1 }
        },
        notes: {
            type: DataTypes.TEXT,
            allowNull: true,
            defaultValue: null,
            validate: {
                maxLen(value) {
                    if (value !== null && value !== undefined && value.length > 2000) {
                        throw new Error("notes excede 2000 caracteres.");
                    }
                }
            }
        }
    },
    {
        tableName: "meal_plan_items",
        timestamps: true,
        indexes: [
            { unique: true, fields: ["mealPlanId", "date", "mealType"] },
            { fields: ["mealPlanId"] }
        ]
    }
);
