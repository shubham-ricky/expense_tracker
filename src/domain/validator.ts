/**
 * The Validator (Domain Layer).
 *
 * Pure validation of expense input with no I/O. Returns a descriptive,
 * user-facing error message on failure rather than throwing, so error paths
 * stay explicit and testable.
 *
 * Validation rules (design "Validator (Domain Layer)"):
 * - Amount MUST be greater than zero (Requirements 1.3, 3.2).
 * - Category MUST be present and non-empty, including whitespace-only and
 *   unicode whitespace (Requirement 1.4).
 * - Description is optional (Requirement 1.5).
 */
import type {
  ExpenseInput,
  Result,
  ValidatedExpenseInput,
  ValidationError,
} from "./types.js";
import { ok, err } from "./types.js";

/** The Validator interface from the design document. */
export interface Validator {
  // Requirements 1.3, 1.4, 3.2
  validate(input: ExpenseInput): Result<ValidatedExpenseInput, ValidationError>;
}

/**
 * Validate an `ExpenseInput` against the amount and category rules.
 *
 * @returns `ok(ValidatedExpenseInput)` when the input is valid, otherwise
 * `err(ValidationError)` with a descriptive, user-facing message.
 */
export function validate(
  input: ExpenseInput,
): Result<ValidatedExpenseInput, ValidationError> {
  // Amount must be a real number greater than zero (Requirements 1.3, 3.2).
  if (typeof input.amount !== "number" || Number.isNaN(input.amount)) {
    return err({ message: "Amount is required and must be a number." });
  }
  if (input.amount <= 0) {
    return err({ message: "Amount must be greater than zero." });
  }

  // Category must be present and non-empty after trimming. Trimming via the
  // unicode-aware \s class also rejects whitespace-only and unicode-whitespace
  // categories (Requirement 1.4).
  if (typeof input.category !== "string" || input.category.trim() === "") {
    return err({ message: "Category is required and cannot be empty." });
  }

  // Description is optional and passes through unchanged (Requirement 1.5).
  const validated: ValidatedExpenseInput = {
    amount: input.amount,
    category: input.category,
  };
  if (input.date !== undefined) {
    validated.date = input.date;
  }
  if (input.description !== undefined) {
    validated.description = input.description;
  }

  return ok(validated);
}

/** Default Validator implementation backed by the pure `validate` function. */
export const validator: Validator = { validate };
