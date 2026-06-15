/**
 * Application layer barrel.
 *
 * The application layer coordinates use cases via the Expense_Tracker,
 * delegating validation to the Validator, category rules to the
 * Category_Manager, and persistence to the Expense_Store.
 */
export * from "./expense-tracker.js";
export * from "./compose.js";
