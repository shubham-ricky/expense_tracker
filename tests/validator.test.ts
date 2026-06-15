import { describe, it, expect } from "vitest";
import type { ExpenseInput } from "../src/domain/types.js";
import { validate } from "../src/domain/validator.js";

describe("Validator.validate", () => {
  it("accepts a valid input and passes it through", () => {
    const input: ExpenseInput = {
      amount: 12.5,
      date: "2025-01-15",
      category: "Food",
      description: "Lunch",
    };
    const result = validate(input);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toEqual(input);
    }
  });

  it("treats description as optional", () => {
    const result = validate({ amount: 5, category: "Transport" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.description).toBeUndefined();
      expect(result.value.date).toBeUndefined();
    }
  });

  it("rejects an amount of zero with a descriptive message", () => {
    const result = validate({ amount: 0, category: "Food" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toMatch(/greater than zero/i);
    }
  });

  it("rejects a negative amount", () => {
    const result = validate({ amount: -3.25, category: "Food" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toMatch(/greater than zero/i);
    }
  });

  it("rejects a non-numeric / NaN amount", () => {
    const result = validate({ amount: Number.NaN, category: "Food" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toMatch(/amount/i);
    }
  });

  it("rejects an empty category", () => {
    const result = validate({ amount: 5, category: "" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toMatch(/category/i);
    }
  });

  it("rejects a whitespace-only category", () => {
    const result = validate({ amount: 5, category: "   " });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toMatch(/category/i);
    }
  });

  it("rejects a unicode-whitespace-only category", () => {
    // non-breaking space + en space + ideographic space
    const result = validate({ amount: 5, category: "\u00A0\u2002\u3000" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toMatch(/category/i);
    }
  });

  it("accepts a category with surrounding whitespace as long as it has content", () => {
    const result = validate({ amount: 5, category: "  Food  " });
    expect(result.ok).toBe(true);
  });
});
