/**
 * The Daily_View (Presentation Layer).
 *
 * Builds the view model for a single calendar date: the expenses recorded for
 * that date, their total amount, and an empty-state flag. Mirrors the
 * "Daily_View (Presentation Layer)" section of the design document.
 *
 * The aggregation here is a pure function (`buildDailyView`) so it can be
 * tested exhaustively, independent of how expenses are stored or retrieved.
 * The application layer pairs it with `Expense_Store.findByDate` to source the
 * matching expenses (Requirement 2.1).
 */
import type { Amount, DateOnly, Expense } from "../domain/types.js";

/**
 * A presentation of all expenses for a single date plus the date's total.
 *
 * Each listed expense carries its amount, date, category, and description so
 * the renderer can show every field (Requirement 2.4).
 */
export interface DailyView {
  /** The date this view was built for. */
  date: DateOnly;
  /** Expenses recorded for `date` (Requirements 2.1, 2.4). */
  expenses: Expense[];
  /** Sum of the listed expenses' amounts; zero when empty (Requirement 2.2). */
  total: Amount;
  /** True when no expenses match the date (Requirement 2.3). */
  isEmpty: boolean;
}

/**
 * Build a `DailyView` from the expenses already matched to `date`.
 *
 * Pure aggregation (no I/O): callers are responsible for supplying the
 * expenses whose date equals `date` (e.g. via `Expense_Store.findByDate`).
 *
 * - `total` is the sum of the expenses' amounts, and is exactly zero when there
 *   are no expenses (Requirements 2.2, 2.3).
 * - `isEmpty` is true precisely when no expenses were provided (Requirement
 *   2.3).
 * - Each expense is passed through unchanged so the amount, date, category, and
 *   description remain available to the renderer (Requirement 2.4).
 */
export function buildDailyView(date: DateOnly, expenses: Expense[]): DailyView {
  const total = expenses.reduce((sum, expense) => sum + expense.amount, 0);
  return {
    date,
    expenses,
    total,
    isEmpty: expenses.length === 0,
  };
}
