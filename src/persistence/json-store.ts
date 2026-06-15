/**
 * Durable JSON file-backed Expense_Store implementation (Persistence Layer).
 *
 * Persists every mutation (save, update, delete) to a JSON file on disk so that
 * records remain available across sessions (Requirement 7.1). On startup it
 * reads previously persisted expenses from that file (Requirement 7.2). It
 * satisfies the same `ExpenseStore` contract as the in-memory store: it owns
 * identifier assignment, preserves ids across updates, and returns
 * `NotFoundError` for operations on unknown ids without mutating state.
 *
 * Expenses are serialized as a direct mapping of the `Expense` fields, so the
 * round-trip property holds: `deserialize(serialize(expense))` is equivalent to
 * `expense` (Requirement 7.3).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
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

/**
 * The on-disk JSON shape of a single expense. It is a direct mapping of the
 * `Expense` fields; `description` is omitted when absent.
 */
export interface SerializedExpense {
  id: ExpenseId;
  amount: number;
  date: DateOnly;
  category: string;
  description?: string;
}

/**
 * Map an `Expense` to its serialized JSON form. The mapping is a direct,
 * field-for-field copy so the round-trip property holds (Requirement 7.3). The
 * optional `description` is only included when it is present.
 */
export function serialize(expense: Expense): SerializedExpense {
  const serialized: SerializedExpense = {
    id: expense.id,
    amount: expense.amount,
    date: expense.date,
    category: expense.category,
  };
  if (expense.description !== undefined) {
    serialized.description = expense.description;
  }
  return serialized;
}

/**
 * Map a serialized JSON record back to an `Expense`. Inverse of `serialize`,
 * so `deserialize(serialize(expense))` is equivalent to `expense`
 * (Requirement 7.3).
 */
export function deserialize(serialized: SerializedExpense): Expense {
  const expense: Expense = {
    id: serialized.id,
    amount: serialized.amount,
    date: serialized.date,
    category: serialized.category,
  };
  if (serialized.description !== undefined) {
    expense.description = serialized.description;
  }
  return expense;
}

export class JsonExpenseStore implements ExpenseStore {
  /** Stored expenses keyed by their assigned identifier. */
  private readonly expenses = new Map<ExpenseId, Expense>();

  /** Monotonic counter backing unique id generation. */
  private nextId = 1;

  /**
   * @param filePath Path to the JSON file used for durable storage. The file
   * is created on first write; a missing file is treated as an empty store.
   */
  constructor(private readonly filePath: string) {
    this.load();
  }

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

  /**
   * Read previously persisted expenses from disk into memory. A missing file
   * is treated as an empty store (Requirement 7.2).
   */
  private load(): void {
    if (!existsSync(this.filePath)) {
      return;
    }
    const raw = readFileSync(this.filePath, "utf8").trim();
    if (raw === "") {
      return;
    }
    const records = JSON.parse(raw) as SerializedExpense[];
    for (const record of records) {
      const expense = deserialize(record);
      this.expenses.set(expense.id, expense);
    }
  }

  /**
   * Write the full set of expenses to disk. Called after every mutation so the
   * durable file always reflects the current state (Requirement 7.1).
   */
  private flush(): void {
    const records = [...this.expenses.values()].map(serialize);
    writeFileSync(this.filePath, JSON.stringify(records, null, 2), "utf8");
  }

  save(expense: NewExpense): Expense {
    const id = this.generateId();
    const persisted: Expense = { ...expense, id };
    this.expenses.set(id, persisted);
    this.flush();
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
    this.flush();
    return ok(updated);
  }

  delete(id: ExpenseId): Result<void, NotFoundError> {
    if (!this.expenses.delete(id)) {
      return err({ message: `No expense found with id "${id}".` });
    }
    this.flush();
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
