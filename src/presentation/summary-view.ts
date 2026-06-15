/**
 * The Summary_View (Presentation Layer).
 *
 * Builds the view model for a date range: the overall total of in-range
 * expenses, the per-category totals, and an empty-state flag. Mirrors the
 * "Summary_View (Presentation Layer)" section of the design document.
 *
 * The aggregation here is a pure function (`buildSummaryView`) so it can be
 * tested exhaustively, independent of how expenses are stored or retrieved.
 * The application layer pairs it with `Expense_Store.findByRange` to source the
 * matching expenses (Requirement 6).
 */
import type {
  Amount,
  Category,
  DateRange,
  Expense,
} from "../domain/types.js";

/**
 * An aggregate presentation of all expenses within a date range.
 *
 * - `total` is the sum of all in-range expense amounts (Requirement 6.1).
 * - `totalsByCategory` maps each category to the sum of its in-range amounts
 *   (Requirement 6.2).
 * - `isEmpty` is true when the range contains no expenses, with a zero total
 *   (Requirement 6.3).
 */
export interface SummaryView {
  /** The date range this view was built for. */
  range: DateRange;
  /** Sum of all in-range expense amounts; zero when empty (Requirement 6.1). */
  total: Amount;
  /** Per-category sums of in-range amounts (Requirement 6.2). */
  totalsByCategory: Map<Category, Amount>;
  /** True when no expenses fall within the range (Requirement 6.3). */
  isEmpty: boolean;
}

/**
 * Build a `SummaryView` from the expenses already matched to `range`.
 *
 * Pure aggregation (no I/O): callers are responsible for supplying the
 * expenses whose date falls within `range` (e.g. via
 * `Expense_Store.findByRange`).
 *
 * - `total` is the sum of the expenses' amounts, and is exactly zero when there
 *   are no expenses (Requirements 6.1, 6.3).
 * - `totalsByCategory` accumulates each expense's amount under its category, so
 *   the per-category totals sum to the overall total (Requirement 6.2).
 * - `isEmpty` is true precisely when no expenses were provided (Requirement
 *   6.3).
 */
export function buildSummaryView(
  range: DateRange,
  expenses: Expense[],
): SummaryView {
  let total = 0;
  const totalsByCategory = new Map<Category, Amount>();

  for (const expense of expenses) {
    total += expense.amount;
    const current = totalsByCategory.get(expense.category) ?? 0;
    totalsByCategory.set(expense.category, current + expense.amount);
  }

  return {
    range,
    total,
    totalsByCategory,
    isEmpty: expenses.length === 0,
  };
}
