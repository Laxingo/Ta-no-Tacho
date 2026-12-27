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
    "MealPlan",
    {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        userId: {
            type: DataTypes.INTEGER,
            allowNull: false,
            validate: { isInt: true, min: 1 }
        },
        title: {
            type: DataTypes.STRING(150),
            allowNull: false,
            defaultValue: "Plano Semanal",
            validate: { notEmpty: true, len: [1, 150] }
        },
        startDate: {
            type: DataTypes.DATEONLY,
            allowNull: false,
            validate: { isValidCalendarDate: assertValidCalendarDate }
        },
        endDate: {
            type: DataTypes.DATEONLY,
            allowNull: false,
            validate: { isValidCalendarDate: assertValidCalendarDate }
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
        tableName: "meal_plans",
        timestamps: true,
        validate: {
            endDateNotBeforeStartDate() {
                if (this.startDate && this.endDate && this.endDate < this.startDate) {
                    throw new Error("endDate deve ser igual ou posterior a startDate.");
                }
            }
        },
        indexes: [
            { fields: ["userId"] },
            { fields: ["userId", "startDate"] }
        ]
    }
);
