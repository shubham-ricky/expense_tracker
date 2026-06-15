/**
 * The Expense_Store interface (Persistence Layer).
 *
 * Defines the persistence contract for expenses, mirroring the
 * "Expense_Store (Persistence Layer)" section of the design document. Both the
 * in-memory store (used in tests) and any durable backend implement this
 * interface so storage can be swapped without touching domain logic.
 *
 * The store owns identifier assignment: it assigns a unique, non-empty id on
 * save (Requirement 1.6) and preserves that id across updates (Requirement
 * 3.4).
 */
import type {
  DateOnly,
  DateRange,
  Expense,
  ExpenseFields,
  ExpenseId,
  NewExpense,
  NotFoundError,
  Result,
} from "../domain/types.js";

export interface ExpenseStore {
  /**
   * Persist a new expense, assigning it a unique, non-empty identifier.
   * Requirements 1.6, 7.1.
   */
  save(expense: NewExpense): Expense;

  /**
   * Update an existing expense's mutable fields, preserving its identifier.
   * Returns a `NotFoundError` when no expense has the given id, leaving the
   * stored set unchanged. Requirements 3.1, 3.4, 7.1.
   */
  update(id: ExpenseId, expense: ExpenseFields): Result<Expense, NotFoundError>;

  /**
   * Remove an existing expense. Returns a `NotFoundError` when no expense has
   * the given id, leaving the stored set unchanged. Requirements 4.1, 7.1.
   */
  delete(id: ExpenseId): Result<void, NotFoundError>;

  /** Retrieve a single expense by id, or `undefined` when none matches. */
  findById(id: ExpenseId): Expense | undefined;

  /**
   * Retrieve every expense whose date exactly equals the given date.
   * Requirement 2.1.
   */
  findByDate(date: DateOnly): Expense[];

  /**
   * Retrieve every expense whose date falls within the inclusive range.
   * Requirement 6.
   */
  findByRange(range: DateRange): Expense[];

  /**
   * Load all previously persisted expenses (e.g. on startup).
   * Requirement 7.2.
   */
  loadAll(): Expense[];
}
