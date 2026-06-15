/**
 * Application composition root.
 *
 * Wires the concrete components together into a ready-to-use `ExpenseTracker`
 * backed by durable storage. This is the single place that knows about the
 * concrete persistence backend, keeping the rest of the application decoupled
 * behind interfaces.
 *
 * On construction the durable `JsonExpenseStore` reads previously persisted
 * expenses from its file, so the composed tracker starts with all prior
 * records loaded (Requirement 7.2).
 */
import { validator } from "../domain/validator.js";
import { InMemoryCategoryManager } from "../domain/category-manager.js";
import { JsonExpenseStore } from "../persistence/json-store.js";
import { ExpenseTracker, defaultClock, type Clock } from "./expense-tracker.js";

/**
 * Construct an `ExpenseTracker` backed by a durable JSON store.
 *
 * Composition:
 * - A `JsonExpenseStore` at `filePath`. Its constructor loads previously
 *   persisted expenses on startup (Requirement 7.2).
 * - The pure `validator` from the domain layer.
 * - An `InMemoryCategoryManager` injected with the same store so category
 *   deletion can detect referencing expenses (Requirement 5.5).
 * - The `ExpenseTracker` wired with the store, validator, and category manager.
 *
 * @param filePath Path to the JSON file used for durable storage. A missing
 * file is treated as an empty store and created on the first write.
 * @param clock Optional clock for defaulting omitted dates to "today"; the real
 * local-date clock is used when omitted (Requirement 1.2).
 * @returns A fully wired `ExpenseTracker` exposing add/edit/delete/getDailyView/
 * getSummaryView with all persisted expenses already loaded.
 */
export function createExpenseTracker(
  filePath: string,
  clock: Clock = defaultClock,
): ExpenseTracker {
  // The store constructor loads all previously persisted expenses on startup
  // (Requirement 7.2).
  const store = new JsonExpenseStore(filePath);
  const categories = new InMemoryCategoryManager(store);
  return new ExpenseTracker(store, validator, categories, clock);
}
