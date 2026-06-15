/**
 * Domain layer barrel.
 *
 * The domain layer holds pure business types and rules: the core data models,
 * the Validator, and the Category_Manager. It has no I/O dependencies.
 */
export * from "./types.js";
export * from "./validator.js";
export * from "./category-manager.js";
