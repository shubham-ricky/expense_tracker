/**
 * The Category_Manager (Domain Layer).
 *
 * Manages the lifecycle of categories: listing, creating, deleting, and
 * existence checks. Mirrors the "Category_Manager (Domain Layer)" section of
 * the design document.
 *
 * Responsibilities (design "Category_Manager (Domain Layer)"):
 * - Provide a default set of categories at first use (Requirement 5.1).
 * - Persist newly created categories and reject duplicate names with a
 *   descriptive `CategoryError` (Requirements 5.2, 5.3).
 * - Prevent deletion of a category that is referenced by one or more expenses,
 *   returning a descriptive `CategoryError` (Requirement 5.5).
 *
 * Referential integrity (Requirement 5.5) requires knowing whether any
 * expense references a category, so the manager depends on the
 * `ExpenseStore`; it is injected via the constructor to keep persistence
 * behind its interface.
 */
import type { Category, CategoryError, Result } from "./types.js";
import { ok, err } from "./types.js";
import type { ExpenseStore } from "../persistence/expense-store.js";

/** The Category_Manager interface from the design document. */
export interface CategoryManager {
  // Requirement 5.1: default categories at first use
  listCategories(): Category[];

  // Requirements 5.2, 5.3: persist new category, reject duplicate names
  createCategory(name: string): Result<Category, CategoryError>;

  // Requirement 5.5: prevent deletion when referenced by an expense
  deleteCategory(name: string): Result<void, CategoryError>;

  exists(name: string): boolean;
}

/**
 * The default set of categories provided at first use (Requirement 5.1).
 */
export const DEFAULT_CATEGORIES: readonly Category[] = [
  "Food",
  "Transport",
  "Utilities",
  "Entertainment",
  "Other",
] as const;

/**
 * In-memory implementation of the `CategoryManager`.
 *
 * Categories are kept in insertion order. Name comparisons are
 * case-insensitive so that, for example, "Food" and "food" are treated as the
 * same category (matching the design intent that a created name "matches an
 * existing Category").
 */
export class InMemoryCategoryManager implements CategoryManager {
  /** Categories in insertion order, seeded with the defaults at first use. */
  private readonly categories: Category[] = [...DEFAULT_CATEGORIES];

  /**
   * @param store the Expense_Store used to detect whether a category is
   * referenced by an expense before allowing deletion (Requirement 5.5).
   */
  constructor(private readonly store: ExpenseStore) {}

  listCategories(): Category[] {
    // Return a copy so callers cannot mutate the manager's internal state.
    return [...this.categories];
  }

  exists(name: string): boolean {
    return this.indexOf(name) !== -1;
  }

  createCategory(name: string): Result<Category, CategoryError> {
    // Reject missing, empty, or whitespace-only names so categories are always
    // meaningful and the duplicate check below is well defined.
    if (typeof name !== "string" || name.trim() === "") {
      return err({ message: "Category name is required and cannot be empty." });
    }

    const trimmed = name.trim();

    // Reject duplicates case-insensitively (Requirement 5.3).
    if (this.exists(trimmed)) {
      return err({
        message: `A category named "${trimmed}" already exists.`,
      });
    }

    // Persist the new category (Requirement 5.2).
    this.categories.push(trimmed);
    return ok(trimmed);
  }

  deleteCategory(name: string): Result<void, CategoryError> {
    const index = this.indexOf(name);

    // Reject deletion of a category that does not exist.
    if (index === -1) {
      return err({ message: `No category named "${name}" exists.` });
    }

    const existing = this.categories[index];

    // Reject deletion when the category is referenced by any expense
    // (Requirement 5.5).
    if (this.isReferenced(existing)) {
      return err({
        message: `Category "${existing}" cannot be deleted because it is assigned to one or more expenses.`,
      });
    }

    this.categories.splice(index, 1);
    return ok(undefined);
  }

  /**
   * Find the index of a category by name, comparing case-insensitively.
   * Returns -1 when no category matches.
   */
  private indexOf(name: string): number {
    if (typeof name !== "string") {
      return -1;
    }
    const target = name.trim().toLowerCase();
    return this.categories.findIndex(
      (category) => category.toLowerCase() === target,
    );
  }

  /**
   * Determine whether any persisted expense references the given category,
   * comparing case-insensitively (Requirement 5.5).
   */
  private isReferenced(name: string): boolean {
    const target = name.toLowerCase();
    return this.store
      .loadAll()
      .some((expense) => expense.category.toLowerCase() === target);
  }
}
