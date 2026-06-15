# Requirements Document

## Introduction

The Expense Tracker is an application that helps users record and monitor their daily spending. Users can add, view, edit, and delete individual expense entries, organize expenses into categories, and review spending through daily and summary views. The system persists expense data so that records remain available across sessions and provides totals to help users understand their spending patterns.

## Glossary

- **Expense_Tracker**: The overall application that manages expense records and presents views to the user.
- **Expense**: A single spending record consisting of an amount, a date, a category, and an optional description.
- **Amount**: A monetary value associated with an Expense, expressed in the user's selected currency.
- **Category**: A user-selectable label used to classify an Expense (for example, Food, Transport, Utilities).
- **Category_Manager**: The component responsible for creating, listing, and validating Categories.
- **Expense_Store**: The component responsible for persisting and retrieving Expense records.
- **Daily_View**: A presentation of all Expenses recorded for a single calendar date, including the total for that date.
- **Summary_View**: A presentation that aggregates Expenses across a selected date range and groups totals by Category.
- **Date**: A calendar date (year, month, day) associated with an Expense.
- **Validator**: The component responsible for checking that Expense input meets required constraints before storage.

## Requirements

### Requirement 1: Add an Expense

**User Story:** As a user, I want to add an expense, so that I can record my daily spending.

#### Acceptance Criteria

1. WHEN a user submits an Expense with an Amount, a Date, and a Category, THE Expense_Tracker SHALL create and persist a new Expense record.
2. WHEN a user submits an Expense without specifying a Date, THE Expense_Tracker SHALL assign the current date to the Expense.
3. IF a user submits an Expense with an Amount less than or equal to zero, THEN THE Validator SHALL reject the Expense and return a descriptive error message.
4. IF a user submits an Expense without a Category, THEN THE Validator SHALL reject the Expense and return a descriptive error message.
5. WHERE a user provides a description, THE Expense_Tracker SHALL store the description with the Expense.
6. WHEN a new Expense is persisted, THE Expense_Store SHALL assign a unique identifier to the Expense.

### Requirement 2: View Expenses

**User Story:** As a user, I want to view my recorded expenses, so that I can review what I have spent.

#### Acceptance Criteria

1. WHEN a user opens the Daily_View for a given Date, THE Expense_Tracker SHALL display all Expenses recorded for that Date.
2. WHEN a user opens the Daily_View for a given Date, THE Expense_Tracker SHALL display the total Amount of all Expenses for that Date.
3. IF no Expenses exist for the selected Date, THEN THE Expense_Tracker SHALL display an empty-state message indicating no Expenses were recorded.
4. WHEN displaying an Expense, THE Expense_Tracker SHALL show the Amount, Date, Category, and description of the Expense.

### Requirement 3: Edit an Expense

**User Story:** As a user, I want to edit an existing expense, so that I can correct mistakes in my records.

#### Acceptance Criteria

1. WHEN a user submits changes to an existing Expense, THE Expense_Tracker SHALL update the persisted Expense record with the new values.
2. IF a user submits an edit that sets the Amount to a value less than or equal to zero, THEN THE Validator SHALL reject the edit and return a descriptive error message.
3. IF a user submits an edit for an Expense identifier that does not exist, THEN THE Expense_Tracker SHALL return a descriptive error message.
4. WHEN an Expense is updated, THE Expense_Store SHALL preserve the unique identifier of the Expense.

### Requirement 4: Delete an Expense

**User Story:** As a user, I want to delete an expense, so that I can remove records I no longer need.

#### Acceptance Criteria

1. WHEN a user requests deletion of an existing Expense, THE Expense_Tracker SHALL remove the Expense record from the Expense_Store.
2. IF a user requests deletion of an Expense identifier that does not exist, THEN THE Expense_Tracker SHALL return a descriptive error message.
3. WHEN an Expense is deleted, THE Expense_Tracker SHALL exclude the deleted Expense from all subsequent Daily_View and Summary_View results.

### Requirement 5: Categorize Expenses

**User Story:** As a user, I want to organize expenses into categories, so that I can understand where my money goes.

#### Acceptance Criteria

1. THE Category_Manager SHALL provide a default set of Categories at first use.
2. WHEN a user creates a new Category with a name, THE Category_Manager SHALL persist the new Category.
3. IF a user creates a Category with a name that matches an existing Category, THEN THE Category_Manager SHALL reject the creation and return a descriptive error message.
4. WHEN a user assigns a Category to an Expense, THE Expense_Tracker SHALL associate the selected Category with the Expense.
5. WHERE a Category is assigned to one or more Expenses, THE Category_Manager SHALL prevent deletion of that Category and return a descriptive error message.

### Requirement 6: View Spending Summary

**User Story:** As a user, I want to see a summary of my spending over time, so that I can track my spending patterns.

#### Acceptance Criteria

1. WHEN a user opens the Summary_View for a selected date range, THE Expense_Tracker SHALL display the total Amount of all Expenses within that date range.
2. WHEN a user opens the Summary_View for a selected date range, THE Expense_Tracker SHALL display the total Amount grouped by Category for that date range.
3. IF the selected date range contains no Expenses, THEN THE Expense_Tracker SHALL display an empty-state message indicating no Expenses were recorded for the range.
4. IF a user selects a date range where the start Date is later than the end Date, THEN THE Expense_Tracker SHALL return a descriptive error message.

### Requirement 7: Persist Expense Data

**User Story:** As a user, I want my expenses to be saved, so that my records remain available after I close the app.

#### Acceptance Criteria

1. WHEN an Expense is created, updated, or deleted, THE Expense_Store SHALL persist the change to durable storage.
2. WHEN the Expense_Tracker starts, THE Expense_Store SHALL load all previously persisted Expenses.
3. FOR ALL persisted Expenses, writing an Expense to the Expense_Store then reading it back SHALL produce an equivalent Expense record (round-trip property).
