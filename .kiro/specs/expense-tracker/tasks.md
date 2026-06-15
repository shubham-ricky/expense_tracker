# Implementation Plan: Expense Tracker

## Overview

This plan implements the Expense Tracker in TypeScript following the layered architecture from the design: pure domain logic (`Validator`, aggregation), a `Category_Manager`, a pluggable `Expense_Store` (in-memory for tests, durable JSON backend for production), an application-layer `Expense_Tracker`, and the `Daily_View`/`Summary_View` presentation builders.

Each step builds on the previous one and ends by wiring components together. Property-based tests use **fast-check** (the PBT library for TypeScript), run a minimum of 100 iterations, and are tagged with `Feature: expense-tracker, Property {n}: {text}`. Property and unit/integration test sub-tasks are marked optional with `*`.

## Tasks

- [x] 1. Set up project structure, types, and testing framework
  - Initialize a TypeScript project (tsconfig, package.json) with a test runner (Vitest or Jest) and the `fast-check` PBT library as a dev dependency
  - Create the directory structure for domain, application, persistence, and presentation layers
  - Define core types and interfaces: `ExpenseId`, `Amount`, `DateOnly`, `Category`, `Expense`, `ExpenseInput`, `NewExpense`, `ExpenseFields`, `DateRange`, `Result<T, E>`, `ValidationError`, `NotFoundError`, `CategoryError`, `AppError`
  - _Requirements: 1.6, 1.2, 1.3, 1.4, 1.5, 5.3, 6.4_

- [x] 2. Implement the Validator (pure domain logic)
  - [x] 2.1 Implement `validate(input)` for amount and category rules
    - Reject amount less than or equal to zero with a descriptive `ValidationError`
    - Reject missing, empty, or whitespace-only category with a descriptive `ValidationError`
    - Treat description as optional and pass through valid input as `ValidatedExpenseInput`
    - _Requirements: 1.3, 1.4, 1.5, 3.2_

  - [ ]* 2.2 Write property test for positive-amount enforcement
    - **Feature: expense-tracker, Property 3: Amount must be positive on add and edit**
    - Generate amounts <= 0 (including zero and negatives) and assert both add and edit paths reject with a descriptive message and create/modify no record
    - Minimum 100 iterations
    - **Validates: Requirements 1.3, 3.2**

  - [ ]* 2.3 Write property test for missing-category rejection
    - **Feature: expense-tracker, Property 4: Missing category is rejected**
    - Generate missing/empty/whitespace-only category values (include unicode whitespace) and assert rejection with a descriptive message and no record created
    - Minimum 100 iterations
    - **Validates: Requirements 1.4**

- [x] 3. Implement the Expense_Store (persistence layer)
  - [x] 3.1 Implement an in-memory Expense_Store
    - Implement `save` (assign unique, non-empty id and persist), `update` (preserve id, `NotFoundError` on unknown id), `delete` (`NotFoundError` on unknown id), `findById`, `findByDate`, `findByRange`, and `loadAll`
    - _Requirements: 1.6, 2.1, 3.1, 3.4, 4.1, 6.1, 7.1, 7.2_

  - [ ]* 3.2 Write property test for unique identifier assignment
    - **Feature: expense-tracker, Property 5: Assigned identifiers are unique**
    - Generate sequences of added expenses and assert every assigned id is non-empty and distinct
    - Minimum 100 iterations
    - **Validates: Requirements 1.6**

  - [x] 3.3 Implement a durable JSON-backed Expense_Store and serialization
    - Implement `serialize`/`deserialize` mapping `Expense` fields to/from JSON and persist all mutations to durable storage; `loadAll` reads previously persisted expenses on startup
    - Conform to the same `ExpenseStore` interface as the in-memory store
    - _Requirements: 7.1, 7.2, 7.3_

  - [ ]* 3.4 Write property test for persistence round-trip across reloads
    - **Feature: expense-tracker, Property 15: Persistence round-trip preserves expenses across reloads**
    - Generate sequences of create/update/delete operations, apply them, reload from storage, and assert the loaded set equals the expected post-operation state; include the single write-then-read equivalence case
    - Run against the in-memory store and, where feasible, the durable backend; minimum 100 iterations
    - **Validates: Requirements 7.1, 7.2, 7.3**

- [x] 4. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Implement the Category_Manager (domain layer)
  - [x] 5.1 Implement category lifecycle operations
    - Provide a default set of categories at first use via `listCategories`
    - Implement `createCategory` (persist new, reject duplicate names with a descriptive `CategoryError`), `exists`, and `deleteCategory` (reject deletion when referenced by an expense with a descriptive `CategoryError`)
    - _Requirements: 5.1, 5.2, 5.3, 5.5_

  - [ ]* 5.2 Write unit test for default categories at first use
    - Assert a fresh `Category_Manager` returns the expected default category set
    - _Requirements: 5.1_

  - [ ]* 5.3 Write property test for category creation and duplicate rejection
    - **Feature: expense-tracker, Property 11: Creating a category persists it and duplicates are rejected**
    - Generate category names (include unicode) not already present and assert creation makes them exist and appear in the list; generate names matching existing categories and assert rejection with a descriptive error and an unchanged category set
    - Minimum 100 iterations
    - **Validates: Requirements 5.2, 5.3**

  - [ ]* 5.4 Write property test for referenced-category deletion guard
    - **Feature: expense-tracker, Property 12: A referenced category cannot be deleted**
    - Generate categories assigned to one or more expenses and assert deletion is rejected with a descriptive message and the category remains present
    - Minimum 100 iterations
    - **Validates: Requirements 5.5**

- [x] 6. Implement Expense_Tracker add and edit use cases
  - [x] 6.1 Implement `addExpense`
    - Default the date to the current date when omitted, run the Validator before persisting, ensure the category exists, and persist via the store returning the created `Expense`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 5.4_

  - [ ]* 6.2 Write property test for adding a valid expense
    - **Feature: expense-tracker, Property 1: Adding a valid expense persists a retrievable, field-equivalent record**
    - Generate valid inputs (positive amounts near zero included, ISO dates, category names, optional unicode descriptions) and assert the persisted record is retrievable by id with equal amount, date, category, and description
    - Minimum 100 iterations
    - **Validates: Requirements 1.1, 1.5, 5.4**

  - [ ]* 6.3 Write property test for default-date behavior
    - **Feature: expense-tracker, Property 2: Omitted date defaults to the current date**
    - Generate valid inputs without a date (inject a controllable clock) and assert the persisted date equals the current date
    - Minimum 100 iterations
    - **Validates: Requirements 1.2**

  - [x] 6.4 Implement `editExpense`
    - Validate changes, update the persisted record while preserving its id, and return a descriptive `NotFoundError` for unknown ids without changing state
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

  - [ ]* 6.5 Write property test for edit applying values and preserving id
    - **Feature: expense-tracker, Property 8: Editing applies new values and preserves the identifier**
    - Generate an existing expense plus valid changes and assert the read-back record has the new values and the original id
    - Minimum 100 iterations
    - **Validates: Requirements 3.1, 3.4**

- [x] 7. Implement Expense_Tracker delete use case
  - [x] 7.1 Implement `deleteExpense`
    - Remove the record from the store and return a descriptive `NotFoundError` for unknown ids without changing state
    - _Requirements: 4.1, 4.2, 4.3_

  - [ ]* 7.2 Write property test for non-existent-id operations
    - **Feature: expense-tracker, Property 9: Operations on a non-existent identifier error without changing state**
    - Generate ids absent from the store and assert edit and delete return a descriptive error and leave the stored set unchanged
    - Minimum 100 iterations
    - **Validates: Requirements 3.3, 4.2**

  - [ ]* 7.3 Write property test for delete removal and view exclusion
    - **Feature: expense-tracker, Property 10: Deleting removes the record and excludes it from all views**
    - Generate a set of expenses, delete one existing expense, and assert it is unretrievable and excluded from Daily_View, Summary_View, and all totals while remaining expenses are intact
    - Minimum 100 iterations
    - **Validates: Requirements 4.1, 4.3**

- [x] 8. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Implement Daily_View presentation builder
  - [x] 9.1 Implement `getDailyView`
    - Return all expenses whose date matches the selected date, the total of their amounts, and an `isEmpty` flag with a zero total when none match; include amount, date, category, and description per expense
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

  - [ ]* 9.2 Write property test for daily-view filtering and total
    - **Feature: expense-tracker, Property 6: Daily view filters by date with the correct total**
    - Generate sets of expenses and a date (include dates with no matches) and assert the view contains exactly the matching expenses, the total equals their sum, and empty selections report an empty state with a zero total
    - Minimum 100 iterations
    - **Validates: Requirements 2.1, 2.2, 2.3**

  - [ ]* 9.3 Write property test for expense rendering completeness
    - **Feature: expense-tracker, Property 7: Expense rendering includes all fields**
    - Generate expenses and assert the rendered representation includes amount, date, category, and description
    - Minimum 100 iterations
    - **Validates: Requirements 2.4**

- [x] 10. Implement Summary_View presentation builder
  - [x] 10.1 Implement `getSummaryView`
    - Reject ranges whose start is later than the end with a descriptive error; otherwise return the in-range total, per-category totals, and an `isEmpty` flag with a zero total when the range has no expenses
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

  - [ ]* 10.2 Write property test for summary totals overall and per category
    - **Feature: expense-tracker, Property 13: Summary totals are correct overall and per category**
    - Generate sets of expenses and valid ranges (include empty ranges) and assert the overall total equals the sum of in-range amounts, each per-category total equals its in-range sum, per-category totals sum to the overall total, and empty ranges report an empty state with a zero total
    - Minimum 100 iterations
    - **Validates: Requirements 6.1, 6.2, 6.3**

  - [ ]* 10.3 Write property test for invalid date range rejection
    - **Feature: expense-tracker, Property 14: Invalid date ranges are rejected**
    - Generate ranges where start is later than end and assert a descriptive error is returned and no summary is produced
    - Minimum 100 iterations
    - **Validates: Requirements 6.4**

- [x] 11. Wire components together and verify startup persistence
  - [x] 11.1 Compose the application with the durable store
    - Construct `Expense_Tracker` with the durable `Expense_Store`, `Validator`, and `Category_Manager`, exposing add/edit/delete/getDailyView/getSummaryView; load all persisted expenses on startup
    - _Requirements: 7.2_

  - [ ]* 11.2 Write integration tests for end-to-end persistence and startup
    - Create expenses against the real durable backend, reload, and verify all previously persisted expenses load with 1–3 representative datasets; include a smoke test that the app starts and loads an existing store without error
    - _Requirements: 7.1, 7.2_

  - [ ]* 11.3 Write unit tests for descriptive error messages and boundaries
    - Assert each error path returns a descriptive, user-facing message; cover boundary examples (amount exactly zero, single-expense day, range where start equals end)
    - _Requirements: 1.3, 1.4, 3.2, 3.3, 4.2, 5.3, 5.5, 6.4_

- [x] 12. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional test sub-tasks and can be skipped for a faster MVP.
- Each task references specific requirements for traceability; each property test references a single design property and runs a minimum of 100 iterations.
- Property tests are tagged `Feature: expense-tracker, Property {n}: {text}` per the design testing strategy and use fast-check (no hand-rolled PBT).
- Checkpoints ensure incremental validation as components are wired together.
