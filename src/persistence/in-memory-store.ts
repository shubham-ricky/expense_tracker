/**
 * In-memory Expense_Store implementation (Persistence Layer).
 *
 * Keeps expenses in a process-local map for fast, dependency-free use in tests
 * and for any caller that does not need durability. It satisfies the same
 * `ExpenseStore` contract as durable backends: it owns identifier assignment,
 * preserves ids across updates, and returns `NotFoundError` for operations on
 * unknown ids without mutating state.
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
import { ok, err } from "../domain/types.js";
import type { ExpenseStore } from "./expense-store.js";

export class InMemoryExpenseStore implements ExpenseStore {
  /** Stored expenses keyed by their assigned identifier. */
  private readonly expenses = new Map<ExpenseId, Expense>();

  /** Monotonic counter backing unique id generation. */
  private nextId = 1;

  /**
   * Generate a unique, non-empty identifier. Combining a monotonic counter
   * with a random suffix keeps ids distinct even across rapid calls
   * (Requirement 1.6).
   */
  private generateId(): ExpenseId {
    const id = `exp_${this.nextId.toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 10)}`;
    this.nextId += 1;
    return id;
  }

  save(expense: NewExpense): Expense {
    const id = this.generateId();
    const persisted: Expense = { ...expense, id };
    this.expenses.set(id, persisted);
    return persisted;
  }

  update(
    id: ExpenseId,
    expense: ExpenseFields,
  ): Result<Expense, NotFoundError> {
    if (!this.expenses.has(id)) {
      return err({ message: `No expense found with id "${id}".` });
    }
    // Preserve the original identifier while applying the new field values
    // (Requirement 3.4).
    const updated: Expense = { ...expense, id };
    this.expenses.set(id, updated);
    return ok(updated);
  }

  delete(id: ExpenseId): Result<void, NotFoundError> {
    if (!this.expenses.delete(id)) {
      return err({ message: `No expense found with id "${id}".` });
    }
    return ok(undefined);
  }

  findById(id: ExpenseId): Expense | undefined {
    return this.expenses.get(id);
  }

  findByDate(date: DateOnly): Expense[] {
    return this.loadAll().filter((expense) => expense.date === date);
  }

  findByRange(range: DateRange): Expense[] {
    // DateOnly is an ISO "YYYY-MM-DD" string, so lexicographic comparison
    // matches chronological order. The range is inclusive of both endpoints.
    return this.loadAll().filter(
      (expense) => expense.date >= range.start && expense.date <= range.end,
    );
  }

  loadAll(): Expense[] {
    return [...this.expenses.values()];
  }
}
