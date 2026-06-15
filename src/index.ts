/**
 * Public entry point for the Expense Tracker.
 *
 * Re-exports the layered modules so consumers can import from a single root.
 */
export * from "./domain/index.js";
export * from "./application/index.js";
export * from "./persistence/index.js";
export * from "./presentation/index.js";
