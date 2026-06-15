import { describe, it, expect } from "vitest";
import type {
  Expense,
  ExpenseInput,
  NewExpense,
  ExpenseFields,
  DateRange,
  Result,
  ValidationError,
  NotFoundError,
  CategoryError,
  AppError,
} from "../src/domain/types.js";
import { ok, err } from "../src/domain/types.js";

describe("project setup and core types", () => {
  it("constructs a well-formed Expense", () => {
    const expense: Expense = {
      id: "exp_1",
      amount: 12.5,
      date: "2025-01-15",
      category: "Food",
      description: "Lunch",
    };
    expect(expense.amount).toBe(12.5);
    expect(expense.description).toBe("Lunch");
  });

  it("allows ExpenseInput with optional date and description", () => {
    const input: ExpenseInput = { amount: 5, category: "Transport" };
    expect(input.date).toBeUndefined();
    expect(input.description).toBeUndefined();
  });

  it("treats NewExpense and ExpenseFields as Expense without id", () => {
    const newExpense: NewExpense = {
      amount: 3,
      date: "2025-02-01",
      category: "Utilities",
    };
    const fields: ExpenseFields = { ...newExpense, amount: 4 };
    expect("id" in newExpense).toBe(false);
    expect(fields.amount).toBe(4);
  });

  it("models a DateRange", () => {
    const range: DateRange = { start: "2025-01-01", end: "2025-01-31" };
    expect(range.start <= range.end).toBe(true);
  });

  it("builds successful and failed Results via helpers", () => {
    const success: Result<number, ValidationError> = ok(42);
    const failure: Result<number, ValidationError> = err({ message: "bad" });

    expect(success.ok).toBe(true);
    if (success.ok) expect(success.value).toBe(42);

    expect(failure.ok).toBe(false);
    if (!failure.ok) expect(failure.error.message).toBe("bad");
  });

  it("unifies error types under AppError", () => {
    const validation: ValidationError = { message: "invalid" };
    const notFound: NotFoundError = { message: "missing" };
    const category: CategoryError = { message: "duplicate" };
    const errors: AppError[] = [validation, notFound, category];
    expect(errors.every((e) => typeof e.message === "string")).toBe(true);
  });
});
