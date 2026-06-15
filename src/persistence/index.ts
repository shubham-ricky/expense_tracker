/**
 * Persistence layer barrel.
 *
 * The persistence layer defines the Expense_Store interface and its
 * implementations (in-memory for tests, durable JSON-backed for production).
 * It owns identifier assignment and serialization.
 */
export * from "./expense-store.js";
export * from "./in-memory-store.js";
export * from "./json-store.js";
