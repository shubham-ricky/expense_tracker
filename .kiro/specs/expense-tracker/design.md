# Design Document

## Overview

The Expense Tracker is an application that lets users record, view, edit, and delete daily spending, organize expenses into categories, and review their spending through daily and summary views. Expense data is persisted to durable storage so records survive across sessions.

This design favors a layered architecture that separates concerns into well-defined components: a coordinating application layer (`Expense_Tracker`), domain services for categories (`Category_Manager`) and validation (`Validator`), a persistence layer (`Expense_Store`), and two presentation layers (`Daily_View` and `Summary_View`). The separation keeps the business logic pure and testable, isolates persistence behind an interface, and makes the aggregation logic (totals and grouping) independent of how data is stored or displayed.

Key design goals:

- Keep validation and aggregation logic as pure functions so they are easy to test exhaustively with property-based testing.
- Isolate persistence behind an `Expense_Store` interface so storage can be swapped (in-memory for tests, file/local-storage/database for production) without touching domain logic.
- Guarantee a serialization round-trip so that any expense written then read back is equivalent (Requirement 7.3).

### Requirements Coverage

| Requirement | Addressed By |
|-------------|--------------|
| 1. Add an Expense | `Expense_Tracker.addExpense`, `Validator`, `Expense_Store.save` |
| 2. View Expenses | `Daily_View`, `Expense_Store.findByDate` |
| 3. Edit an Expense | `Expense_Tracker.editExpense`, `Validator`, `Expense_Store.update` |
| 4. Delete an Expense | `Expense_Tracker.deleteExpense`, `Expense_Store.delete` |
| 5. Categorize Expenses | `Category_Manager` |
| 6. View Spending Summary | `Summary_View`, aggregation logic |
| 7. Persist Expense Data | `Expense_Store` and its serialization round-trip |

## Architecture

The system uses a layered architecture. The presentation layer renders views, the application layer coordinates use cases, the domain layer holds validation and category rules, and the persistence layer handles durable storage.

```mermaid
graph TD
    subgraph Presentation
        DV[Daily_View]
        SV[Summary_View]
    end
    subgraph Application
        ET[Expense_Tracker]
    end
    subgraph Domain
        VAL[Validator]
        CM[Category_Manager]
    end
    subgraph Persistence
        ES[Expense_Store]
        STORE[(Durable Storage)]
    end

    DV --> ET
    SV --> ET
    ET --> VAL
    ET --> CM
    ET --> ES
    CM --> ES
    ES --> STORE
```

### Request Flow: Add an Expense

```mermaid
sequenceDiagram
    participant U as User
    participant ET as Expense_Tracker
    participant V as Validator
    participant CM as Category_Manager
    participant ES as Expense_Store

    U->>ET: addExpense(amount, date?, category, description?)
    ET->>ET: default date to today if missing
    ET->>V: validate(expenseInput)
    alt invalid
        V-->>ET: ValidationError(message)
        ET-->>U: error message
    else valid
        V-->>ET: ok
        ET->>CM: ensure category exists
        ET->>ES: save(expense)
        ES->>ES: assign unique id, persist
        ES-->>ET: persisted Expense (with id)
        ET-->>U: created Expense
    end
```

### Design Decisions and Rationale

- **Pure Validator and aggregation functions.** Validation (Requirements 1.3, 1.4, 3.2, 6.4) and aggregation (Requirements 2.2, 6.1, 6.2) are implemented as pure functions with no I/O. This makes them deterministic and ideal for property-based testing across large input spaces.
- **`Expense_Store` interface with pluggable backends.** The store is defined as an interface so that an in-memory implementation can be used in tests while a durable implementation (file, local storage, or database) is used in production. The round-trip property (Requirement 7.3) is verified against the serialization boundary.
- **ID assignment owned by the store.** The `Expense_Store` assigns the unique identifier (Requirement 1.6) and preserves it across updates (Requirement 3.4). This keeps identity concerns in one place.
- **Category deletion guarded by usage.** `Category_Manager` checks for referencing expenses before deletion (Requirement 5.5), keeping referential integrity in the domain layer.

## Components and Interfaces

### Expense_Tracker (Application Layer)

Coordinates all use cases. Delegates validation to `Validator`, category rules to `Category_Manager`, and persistence to `Expense_Store`.

```typescript
interface ExpenseTracker {
  // Requirement 1: assigns current date if date omitted, validates, persists
  addExpense(input: ExpenseInput): Result<Expense, ValidationError>;

  // Requirement 3: updates existing record, preserves id
  editExpense(id: ExpenseId, changes: ExpenseInput): Result<Expense, AppError>;

  // Requirement 4: removes record
  deleteExpense(id: ExpenseId): Result<void, AppError>;

  // Requirement 2: all expenses for a date plus total
  getDailyView(date: DateOnly): DailyView;

  // Requirement 6: totals and per-category grouping for a date range
  getSummaryView(range: DateRange): Result<SummaryView, AppError>;
}
```

### Validator (Domain Layer)

Pure validation of expense input. Returns a descriptive error message on failure.

```typescript
interface Validator {
  // Requirements 1.3, 1.4, 3.2
  validate(input: ExpenseInput): Result<ValidatedExpenseInput, ValidationError>;
}
```

Validation rules:
- Amount MUST be greater than zero (Requirements 1.3, 3.2).
- Category MUST be present and non-empty (Requirement 1.4).
- Description is optional (Requirement 1.5).

### Category_Manager (Domain Layer)

Manages the lifecycle of categories.

```typescript
interface CategoryManager {
  // Requirement 5.1: default categories at first use
  listCategories(): Category[];

  // Requirements 5.2, 5.3: persist new category, reject duplicate names
  createCategory(name: string): Result<Category, CategoryError>;

  // Requirement 5.5: prevent deletion when referenced by an expense
  deleteCategory(name: string): Result<void, CategoryError>;

  exists(name: string): boolean;
}
```

### Expense_Store (Persistence Layer)

Persists and retrieves expenses. Assigns and preserves unique identifiers.

```typescript
interface ExpenseStore {
  // Requirements 1.6, 7.1: assign unique id and persist
  save(expense: NewExpense): Expense;

  // Requirements 3.1, 3.4, 7.1: update existing, preserve id
  update(id: ExpenseId, expense: ExpenseFields): Result<Expense, NotFoundError>;

  // Requirements 4.1, 7.1
  delete(id: ExpenseId): Result<void, NotFoundError>;

  findById(id: ExpenseId): Expense | undefined;

  // Requirement 2.1
  findByDate(date: DateOnly): Expense[];

  // Requirement 6: range query for summaries
  findByRange(range: DateRange): Expense[];

  // Requirement 7.2: load all previously persisted expenses on startup
  loadAll(): Expense[];
}
```

### Daily_View (Presentation Layer)

Renders all expenses for a single date and the date's total. Shows an empty-state message when no expenses exist.

```typescript
interface DailyView {
  date: DateOnly;
  expenses: Expense[];   // Requirement 2.1, 2.4
  total: Amount;         // Requirement 2.2
  isEmpty: boolean;      // Requirement 2.3
}
```

### Summary_View (Presentation Layer)

Renders an aggregate total and per-category totals across a date range. Shows an empty-state message when the range contains no expenses.

```typescript
interface SummaryView {
  range: DateRange;
  total: Amount;                       // Requirement 6.1
  totalsByCategory: Map<Category, Amount>; // Requirement 6.2
  isEmpty: boolean;                    // Requirement 6.3
}
```

## Data Models

### Expense

A single spending record.

```typescript
type ExpenseId = string;          // unique identifier assigned by the store
type Amount = number;             // monetary value, must be > 0
type DateOnly = string;           // ISO calendar date "YYYY-MM-DD"
type Category = string;           // category name

interface Expense {
  id: ExpenseId;                  // Requirement 1.6, 3.4
  amount: Amount;                 // Requirement 1.3
  date: DateOnly;                 // Requirement 1.2
  category: Category;             // Requirement 1.4, 5.4
  description?: string;           // Requirement 1.5 (optional)
}
```

### ExpenseInput / NewExpense

The shape submitted by the user. `date` and `description` are optional at input time; `date` defaults to the current date when omitted (Requirement 1.2).

```typescript
interface ExpenseInput {
  amount: Amount;
  date?: DateOnly;        // defaults to today when omitted
  category: Category;
  description?: string;
}

// NewExpense is a validated input without an id yet (store assigns id)
type NewExpense = Omit<Expense, "id">;
```

### Category

```typescript
interface Category {
  name: string;           // unique within the system (Requirement 5.3)
}
```

### DateRange

```typescript
interface DateRange {
  start: DateOnly;
  end: DateOnly;          // must be >= start (Requirement 6.4)
}
```

### Result and Error Types

```typescript
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

interface ValidationError { message: string; }
interface NotFoundError { message: string; }
interface CategoryError { message: string; }
type AppError = ValidationError | NotFoundError | CategoryError;
```

### Persistence Format

Expenses are serialized to JSON for durable storage. The serialized form is a direct mapping of the `Expense` fields. The round-trip property (Requirement 7.3) guarantees that `deserialize(serialize(expense))` is equivalent to `expense`.

```json
{
  "id": "exp_01HXYZ...",
  "amount": 12.50,
  "date": "2025-01-15",
  "category": "Food",
  "description": "Lunch"
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The following properties were derived from the acceptance criteria. Redundant criteria were consolidated: field-preservation criteria (1.5, 5.4) are covered by the add and round-trip equivalence properties; empty-state criteria (2.3, 6.3) are folded into the view properties as boundary cases; non-existent-id criteria (3.3, 4.2) are combined; and the persistence criteria (7.1, 7.2, 7.3) are combined into one round-trip property.

### Property 1: Adding a valid expense persists a retrievable, field-equivalent record

*For any* valid expense input (positive amount, present category, optional description), adding it produces a persisted record that is retrievable by its assigned id and whose amount, date, category, and description equal the submitted values.

**Validates: Requirements 1.1, 1.5, 5.4**

### Property 2: Omitted date defaults to the current date

*For any* valid expense input submitted without a date, the persisted expense's date equals the current date provided by the system clock.

**Validates: Requirements 1.2**

### Property 3: Amount must be positive on add and edit

*For any* amount less than or equal to zero, both adding and editing an expense with that amount are rejected with a descriptive error message, and no record is created or modified.

**Validates: Requirements 1.3, 3.2**

### Property 4: Missing category is rejected

*For any* expense input whose category is missing, empty, or whitespace-only, adding the expense is rejected with a descriptive error message and no record is created.

**Validates: Requirements 1.4**

### Property 5: Assigned identifiers are unique

*For any* sequence of added expenses, every identifier assigned by the Expense_Store is non-empty and distinct from every other assigned identifier.

**Validates: Requirements 1.6**

### Property 6: Daily view filters by date with the correct total

*For any* set of expenses and any date, the Daily_View for that date contains exactly the expenses whose date equals it, its total equals the sum of those expenses' amounts, and when no expenses match it reports an empty state with a total of zero.

**Validates: Requirements 2.1, 2.2, 2.3**

### Property 7: Expense rendering includes all fields

*For any* expense, its rendered representation includes the amount, date, category, and description.

**Validates: Requirements 2.4**

### Property 8: Editing applies new values and preserves the identifier

*For any* existing expense and any valid set of changes, reading the expense back after the edit yields the new field values while preserving the original identifier.

**Validates: Requirements 3.1, 3.4**

### Property 9: Operations on a non-existent identifier error without changing state

*For any* identifier not present in the store, editing or deleting it returns a descriptive error message and leaves the stored set of expenses unchanged.

**Validates: Requirements 3.3, 4.2**

### Property 10: Deleting removes the record and excludes it from all views

*For any* set of expenses, deleting one existing expense makes it unretrievable and excludes it from every subsequent Daily_View and Summary_View result and from all totals, while leaving the remaining expenses intact.

**Validates: Requirements 4.1, 4.3**

### Property 11: Creating a category persists it and duplicates are rejected

*For any* category name not already present, creating it makes it exist and appear in the category list; *for any* name that matches an existing category, creation is rejected with a descriptive error and the category set is unchanged.

**Validates: Requirements 5.2, 5.3**

### Property 12: A referenced category cannot be deleted

*For any* category that is assigned to one or more expenses, attempting to delete it is rejected with a descriptive error message and the category remains present.

**Validates: Requirements 5.5**

### Property 13: Summary totals are correct overall and per category

*For any* set of expenses and any valid date range, the Summary_View total equals the sum of amounts of in-range expenses, each per-category total equals the sum of in-range amounts for that category, the per-category totals sum to the overall total, and when no in-range expenses exist it reports an empty state with a total of zero.

**Validates: Requirements 6.1, 6.2, 6.3**

### Property 14: Invalid date ranges are rejected

*For any* date range whose start date is later than its end date, opening the Summary_View returns a descriptive error message and no summary is produced.

**Validates: Requirements 6.4**

### Property 15: Persistence round-trip preserves expenses across reloads

*For any* set of valid expenses, applying creates, updates, and deletes to the Expense_Store and then reloading from durable storage produces a set of expenses equivalent to the expected post-operation state; in particular, writing an expense then reading it back yields an equivalent expense record.

**Validates: Requirements 7.1, 7.2, 7.3**

## Error Handling

All operations that can fail return a `Result` type carrying either the success value or a descriptive error, rather than throwing for expected domain failures. This keeps error paths explicit and testable.

| Condition | Component | Response | Requirement |
|-----------|-----------|----------|-------------|
| Amount <= 0 on add or edit | Validator | `ValidationError` with descriptive message; no persistence | 1.3, 3.2 |
| Missing/empty category on add | Validator | `ValidationError` with descriptive message; no persistence | 1.4 |
| Edit targets unknown id | Expense_Tracker / Expense_Store | `NotFoundError` with descriptive message; state unchanged | 3.3 |
| Delete targets unknown id | Expense_Tracker / Expense_Store | `NotFoundError` with descriptive message; state unchanged | 4.2 |
| Duplicate category name | Category_Manager | `CategoryError` with descriptive message; category set unchanged | 5.3 |
| Delete a referenced category | Category_Manager | `CategoryError` with descriptive message; category retained | 5.5 |
| Summary range start > end | Expense_Tracker | `AppError` with descriptive message; no summary produced | 6.4 |

Error-handling principles:
- Validation runs before any persistence so rejected inputs never produce partial writes.
- Domain failures (not found, duplicate, referenced, invalid range) are returned as values, not exceptions.
- Storage/I/O failures from the durable backend propagate as infrastructure errors and are surfaced to the caller; the in-memory store used in tests cannot fail this way.
- Empty results (no expenses for a date or range) are a normal state, not an error, and are represented by empty-state flags in the views.

## Testing Strategy

This feature centers on pure validation logic, pure aggregation logic, and a serialization/persistence round-trip — all strong candidates for property-based testing (PBT). The dual approach below combines property tests for universal correctness with unit and integration tests for specific behaviors and wiring.

### Property-Based Tests

- A property-based testing library appropriate to the implementation language MUST be used (for example, fast-check for TypeScript/JavaScript, Hypothesis for Python, QuickCheck/ScalaCheck for JVM languages). PBT MUST NOT be implemented from scratch.
- Each correctness property (Properties 1–15) MUST be implemented by a SINGLE property-based test.
- Each property test MUST run a minimum of 100 iterations.
- Each property test MUST be tagged with a comment referencing the design property using the format:
  **Feature: expense-tracker, Property {number}: {property_text}**
- Generators are needed for: valid expenses (positive amounts, ISO dates, category names, optional descriptions), invalid amounts (zero and negatives), invalid categories (missing/empty/whitespace), date ranges (valid and inverted), and sequences of create/update/delete operations.
- Generators MUST exercise edge cases identified in prework: empty date selections (Property 6), empty ranges (Property 13), unicode/whitespace in descriptions and category names, and boundary amounts near zero.
- The Expense_Store-backed properties (Property 15, and the persistence aspects of Properties 1, 8, 10) SHOULD run against an in-memory store for speed and, where feasible, against the durable backend for the round-trip.

### Unit Tests (Examples and Edge Cases)

- Requirement 5.1 (default categories at first use) is a fixed configuration check, tested with a single example assertion on a fresh Category_Manager — not a property.
- Concrete examples of each error message to confirm messages are descriptive and user-facing.
- Boundary examples: amount exactly zero, a single-expense day, a range whose start equals its end.

### Integration Tests

- End-to-end persistence against the real durable backend: create, restart/reload, and verify all previously persisted expenses load (Requirement 7.2) with 1–3 representative datasets.
- A smoke test confirming the application starts and loads an existing store without error.

### Coverage Mapping

Every acceptance criterion is covered: testable universal criteria map to Properties 1–15; Requirement 5.1 maps to a unit example; Requirement 7.2 is covered both by Property 15 and by an explicit reload integration test.
