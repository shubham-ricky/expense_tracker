/**
 * Core domain types and interfaces for the Expense Tracker.
 *
 * These definitions mirror the Data Models section of the design document
 * (.kiro/specs/expense-tracker/design.md) and are shared across the domain,
 * application, persistence, and presentation layers.
 */

// --- Primitive aliases -----------------------------------------------------

/** Unique identifier assigned by the Expense_Store (Requirement 1.6, 3.4). */
export type ExpenseId = string;

/** Monetary value associated with an expense; must be > 0 (Requirement 1.3). */
export type Amount = number;

/** ISO calendar date string in the form "YYYY-MM-DD" (Requirement 1.2). */
export type DateOnly = string;

/** A category name used to classify an expense (Requirements 1.4, 5.4). */
export type Category = string;

// --- Expense models --------------------------------------------------------

/** A single persisted spending record. */
export interface Expense {
  /** Unique identifier assigned by the store (Requirements 1.6, 3.4). */
  id: ExpenseId;
  /** Monetary value, must be greater than zero (Requirement 1.3). */
  amount: Amount;
  /** Calendar date of the expense (Requirement 1.2). */
  date: DateOnly;
  /** Category the expense is classified under (Requirements 1.4, 5.4). */
  category: Category;
  /** Optional free-form description (Requirement 1.5). */
  description?: string;
}

/**
 * The shape submitted by the user when adding or editing an expense.
 * `date` and `description` are optional at input time; `date` defaults to the
 * current date when omitted (Requirement 1.2).
 */
export interface ExpenseInput {
  amount: Amount;
  /** Defaults to today when omitted (Requirement 1.2). */
  date?: DateOnly;
  category: Category;
  description?: string;
}

/**
 * The result of successfully validating an `ExpenseInput`.
 *
 * It carries the same fields as the input but is a distinct type so that
 * downstream code can rely on the guarantees enforced by the Validator:
 * the amount is greater than zero and the category is present and non-empty
 * (Requirements 1.3, 1.4, 3.2). The description remains optional
 * (Requirement 1.5). The `date` stays optional here because defaulting an
 * omitted date to today is the application layer's responsibility
 * (Requirement 1.2), not the Validator's.
 */
export interface ValidatedExpenseInput {
  amount: Amount;
  date?: DateOnly;
  category: Category;
  description?: string;
}

/**
 * A validated expense ready to be persisted, but without an id yet.
 * The store assigns the id on save (Requirement 1.6).
 */
export type NewExpense = Omit<Expense, "id">;

/**
 * The mutable fields of an expense used when updating an existing record.
 * The id is never part of an update; the store preserves it (Requirement 3.4).
 */
export type ExpenseFields = Omit<Expense, "id">;

// --- Date range ------------------------------------------------------------

/** An inclusive date range; `end` must be >= `start` (Requirement 6.4). */
export interface DateRange {
  start: DateOnly;
  end: DateOnly;
}

// --- Result and error types ------------------------------------------------

/**
 * A discriminated union representing the outcome of a fallible operation.
 * Domain failures are returned as values rather than thrown.
 */
export type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

/** Returned when expense input fails validation (Requirements 1.3, 1.4, 3.2). */
export interface ValidationError {
  message: string;
}

/** Returned when an operation targets an identifier that does not exist. */
export interface NotFoundError {
  message: string;
}

/** Returned for category lifecycle violations (Requirements 5.3, 5.5). */
export interface CategoryError {
  message: string;
}

/** Union of all domain-level error types surfaced by the application. */
export type AppError = ValidationError | NotFoundError | CategoryError;

// --- Result helpers --------------------------------------------------------

/** Construct a successful Result. */
export function ok<T>(value: T): { ok: true; value: T } {
  return { ok: true, value };
}

/** Construct a failed Result. */
export function err<E>(error: E): { ok: false; error: E } {
  return { ok: false, error };
}
