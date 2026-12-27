const MealPlan = require("./mealPlan");
const MealPlanItem = require("./mealPlanItem");

MealPlan.hasMany(MealPlanItem, {
    foreignKey: "mealPlanId",
    as: "items",
    onDelete: "CASCADE",
    hooks: true
});

MealPlanItem.belongsTo(MealPlan, {
    foreignKey: "mealPlanId",
    as: "mealPlan",
    onDelete: "CASCADE"
});

module.exports = {
    MealPlan,
    MealPlanItem
};
