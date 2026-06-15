/**
 * The Expense_Tracker (Application Layer).
 *
 * Coordinates the expense use cases, delegating validation to the `Validator`,
 * category rules to the `Category_Manager`, and persistence to the
 * `Expense_Store`. Mirrors the "Expense_Tracker (Application Layer)" section of
 * the design document.
 *
 * Dependencies are injected via the constructor so the tracker stays decoupled
 * from concrete implementations: any `ExpenseStore`, `Validator`, and
 * `CategoryManager` can be supplied (e.g. in-memory variants for tests, durable
 * ones for production). A `clock` function is also injected so that defaulting
 * an omitted date to "today" (Requirement 1.2) is deterministic and testable.
 */
import type {
  AppError,
  DateOnly,
  DateRange,
  Expense,
  ExpenseFields,
  ExpenseId,
  ExpenseInput,
  NewExpense,
  Result,
  ValidationError,
} from "../domain/types.js";
import { err, ok } from "../domain/types.js";
import type { Validator } from "../domain/validator.js";
import type { CategoryManager } from "../domain/category-manager.js";
import type { ExpenseStore } from "../persistence/expense-store.js";
import { buildDailyView, type DailyView } from "../presentation/daily-view.js";
import {
  buildSummaryView,
  type SummaryView,
} from "../presentation/summary-view.js";

/**
 * A clock returning the current calendar date as an ISO "YYYY-MM-DD" string.
 * Injected so tests can control the notion of "today" (Requirement 1.2).
 */
export type Clock = () => DateOnly;

/**
 * Default clock: returns today's date in ISO "YYYY-MM-DD" form. Uses the
 * local calendar date (not UTC) so the recorded date matches the user's day.
 */
export const defaultClock: Clock = () => {
  const now = new Date();
  const year = now.getFullYear().toString().padStart(4, "0");
  const month = (now.getMonth() + 1).toString().padStart(2, "0");
  const day = now.getDate().toString().padStart(2, "0");
  return `${year}-${month}-${day}`;
};

/**
 * Application-layer coordinator for expense use cases.
 *
 * `addExpense`, `editExpense`, `deleteExpense`, `getDailyView`, and
 * `getSummaryView` are implemented at this stage.
 */
export class ExpenseTracker {
  /**
   * @param store the persistence backend that assigns ids and stores expenses.
   * @param validator validates expense input before any persistence.
   * @param categories the Category_Manager used to ensure a category exists.
   * @param clock returns the current date; defaults to the real local-date clock.
   */
  constructor(
    private readonly store: ExpenseStore,
    private readonly validator: Validator,
    private readonly categories: CategoryManager,
    private readonly clock: Clock = defaultClock,
  ) {}

  /**
   * Add a new expense (Requirement 1).
   *
   * Flow (design "Request Flow: Add an Expense"):
   * 1. Default the date to today when omitted (Requirement 1.2).
   * 2. Validate the input; on failure return the `ValidationError` and persist
   *    nothing (Requirements 1.3, 1.4).
   * 3. Ensure the selected category exists, creating it when it does not, so the
   *    expense's category is known to the Category_Manager (Requirement 5.4).
   * 4. Persist via the store, which assigns the id, and return the created
   *    `Expense` (Requirements 1.1, 1.5, 1.6).
   */
  addExpense(input: ExpenseInput): Result<Expense, ValidationError> {
    // Step 1: default the date to today when the caller omitted it
    // (Requirement 1.2). Validation runs against the resolved input.
    const date = input.date ?? this.clock();
    const resolvedInput: ExpenseInput = { ...input, date };

    // Step 2: validate before persisting so rejected input never produces a
    // partial write (Requirements 1.3, 1.4).
    const validation = this.validator.validate(resolvedInput);
    if (!validation.ok) {
      return validation;
    }

    const validated = validation.value;

    // Step 3: ensure the selected category exists so it is associated with the
    // expense and known to the Category_Manager (Requirement 5.4). The
    // validator guarantees a non-empty category at this point.
    if (!this.categories.exists(validated.category)) {
      this.categories.createCategory(validated.category);
    }

    // Step 4: build the validated, id-less expense and persist it. The store
    // assigns the unique id (Requirement 1.6) and returns the created record
    // (Requirements 1.1, 1.5).
    const newExpense: NewExpense = {
      amount: validated.amount,
      // The date is always defined here because we defaulted it in step 1.
      date: validated.date ?? date,
      category: validated.category,
    };
    if (validated.description !== undefined) {
      newExpense.description = validated.description;
    }

    const persisted = this.store.save(newExpense);
    return { ok: true, value: persisted };
  }

  /**
   * Edit an existing expense (Requirement 3).
   *
   * Flow (design "Request Flow: Edit an Expense"):
   * 1. Default the date to today when omitted, mirroring `addExpense`
   *    (Requirement 1.2), then validate the changes; on failure return the
   *    `ValidationError` and persist nothing (Requirement 3.2).
   * 2. Ensure the selected category exists, creating it when it does not, so
   *    the edited expense's category is known to the Category_Manager
   *    (Requirement 5.4).
   * 3. Update the persisted record via `store.update`, which preserves the id
   *    (Requirement 3.4) and returns a descriptive `NotFoundError` for unknown
   *    ids without changing state (Requirement 3.3).
   * 4. Return the updated `Expense` on success (Requirement 3.1).
   */
  editExpense(id: ExpenseId, changes: ExpenseInput): Result<Expense, AppError> {
    // Step 1: default the date to today when omitted (Requirement 1.2) and
    // validate before touching persistence so rejected changes never alter
    // stored state (Requirement 3.2).
    const date = changes.date ?? this.clock();
    const resolvedInput: ExpenseInput = { ...changes, date };

    const validation = this.validator.validate(resolvedInput);
    if (!validation.ok) {
      return validation;
    }

    const validated = validation.value;

    // Step 2: ensure the selected category exists so it is associated with the
    // expense and known to the Category_Manager (Requirement 5.4). The
    // validator guarantees a non-empty category at this point.
    if (!this.categories.exists(validated.category)) {
      this.categories.createCategory(validated.category);
    }

    // Step 3: build the updated mutable fields and delegate to the store, which
    // preserves the id (Requirement 3.4) and returns a `NotFoundError` for
    // unknown ids without changing state (Requirement 3.3).
    const fields: ExpenseFields = {
      amount: validated.amount,
      // The date is always defined here because we defaulted it in step 1.
      date: validated.date ?? date,
      category: validated.category,
    };
    if (validated.description !== undefined) {
      fields.description = validated.description;
    }

    // Step 4: on success the store returns the updated `Expense` with its id
    // preserved (Requirement 3.1); on failure the NotFoundError is propagated.
    return this.store.update(id, fields);
  }

  /**
   * Delete an existing expense (Requirement 4).
   *
   * Flow (design "Expense_Tracker (Application Layer)"):
   * 1. Delegate to `store.delete`, which removes the record from the store
   *    (Requirement 4.1) and returns a descriptive `NotFoundError` for unknown
   *    ids without changing state (Requirement 4.2).
   *
   * Requirement 4.3 (the deleted expense is excluded from all subsequent
   * Daily_View and Summary_View results) is naturally satisfied: those views
   * read from the store, and the record no longer exists there.
   */
  deleteExpense(id: ExpenseId): Result<void, AppError> {
    return this.store.delete(id);
  }

  /**
   * Open the Daily_View for a date (Requirement 2).
   *
   * Flow (design "Daily_View (Presentation Layer)"):
   * 1. Source the expenses recorded for `date` via `store.findByDate`, which
   *    returns exactly those whose date equals it (Requirement 2.1).
   * 2. Delegate to the pure `buildDailyView` aggregator, which computes the
   *    total of their amounts (Requirement 2.2) and sets the `isEmpty` flag
   *    with a zero total when none match (Requirement 2.3).
   *
   * Each listed expense retains its amount, date, category, and description so
   * the renderer can show every field (Requirement 2.4).
   */
  getDailyView(date: DateOnly): DailyView {
    const expenses = this.store.findByDate(date);
    return buildDailyView(date, expenses);
  }

  /**
   * Open the Summary_View for a date range (Requirement 6).
   *
   * Flow (design "Summary_View (Presentation Layer)"):
   * 1. Validate the range first: when `start` is later than `end` (ISO date
   *    string comparison), return a descriptive `AppError` and produce no
   *    summary (Requirement 6.4).
   * 2. Source the in-range expenses via `store.findByRange`, which returns
   *    those whose date falls within the inclusive range (Requirement 6).
   * 3. Delegate to the pure `buildSummaryView` aggregator, which computes the
   *    in-range total (Requirement 6.1), the per-category totals (Requirement
   *    6.2), and sets the `isEmpty` flag with a zero total when none match
   *    (Requirement 6.3).
   */
  getSummaryView(range: DateRange): Result<SummaryView, AppError> {
    // Step 1: reject inverted ranges before any retrieval so no summary is
    // produced (Requirement 6.4). ISO "YYYY-MM-DD" strings order
    // lexicographically the same as their calendar dates.
    if (range.start > range.end) {
      return err({
        message: `Invalid date range: start date "${range.start}" is later than end date "${range.end}".`,
      });
    }

    // Step 2: source the in-range expenses (Requirement 6).
    const expenses = this.store.findByRange(range);

    // Step 3: build the aggregate view (Requirements 6.1, 6.2, 6.3).
    return ok(buildSummaryView(range, expenses));
  }
}
