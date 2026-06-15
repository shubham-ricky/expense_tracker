/**
 * Interactive command-line front-end for the Expense Tracker.
 *
 * Wires the durable, JSON-backed application (via `createExpenseTracker`) to a
 * simple REPL so the tracker can be used by hand. Expenses persist to a JSON
 * file between runs (Requirement 7).
 *
 * Commands:
 *   add <amount> <category> [description...]   Add an expense (dated today)
 *   list [YYYY-MM-DD]                           Daily view (defaults to today)
 *   summary <start> <end>                       Range summary by category
 *   edit <id> <amount> <category> [desc...]     Edit an existing expense
 *   delete <id>                                 Delete an expense
 *   categories                                  List known categories
 *   help                                        Show commands
 *   exit / quit                                 Leave the app
 */
import { createInterface } from "node:readline";
import { createExpenseTracker } from "./application/compose.js";
import { defaultClock } from "./application/expense-tracker.js";
import { InMemoryCategoryManager } from "./domain/category-manager.js";
import { JsonExpenseStore } from "./persistence/json-store.js";

/** Path to the durable store file; overridable via the first CLI argument. */
const STORE_PATH = process.argv[2] ?? "expenses.json";

// The factory wires the durable store, validator, and category manager and
// loads any previously persisted expenses on startup (Requirement 7.2).
const tracker = createExpenseTracker(STORE_PATH);

// A second handle on the same store/category manager so the CLI can list
// categories and render ids without reaching into the tracker internals.
const store = new JsonExpenseStore(STORE_PATH);
const categories = new InMemoryCategoryManager(store);

function printHelp(): void {
  console.log(`
Expense Tracker — commands:
  add <amount> <category> [description...]   Add an expense (dated today)
  list [YYYY-MM-DD]                          Show the daily view (default: today)
  summary <start> <end>                      Show a range summary by category
  edit <id> <amount> <category> [desc...]    Edit an existing expense
  delete <id>                                Delete an expense
  categories                                 List known categories
  help                                       Show this help
  exit | quit                                Leave the app
`);
}

function handleAdd(args: string[]): void {
  const [amountRaw, category, ...descParts] = args;
  if (amountRaw === undefined || category === undefined) {
    console.log('Usage: add <amount> <category> [description...]');
    return;
  }
  const amount = Number(amountRaw);
  const description = descParts.length > 0 ? descParts.join(" ") : undefined;

  const result = tracker.addExpense({ amount, category, description });
  if (result.ok) {
    const e = result.value;
    console.log(
      `Added ${e.id}: ${e.amount} ${e.category} on ${e.date}${e.description ? ` (${e.description})` : ""}`,
    );
  } else {
    console.log(`Error: ${result.error.message}`);
  }
}

function handleList(args: string[]): void {
  const date = args[0] ?? defaultClock();
  const view = tracker.getDailyView(date);
  console.log(`\nDaily view for ${view.date}:`);
  if (view.isEmpty) {
    console.log("  (no expenses recorded for this date)");
    return;
  }
  for (const e of view.expenses) {
    console.log(
      `  ${e.id}  ${e.amount}  ${e.category}${e.description ? `  — ${e.description}` : ""}`,
    );
  }
  console.log(`  Total: ${view.total}`);
}

function handleSummary(args: string[]): void {
  const [start, end] = args;
  if (start === undefined || end === undefined) {
    console.log("Usage: summary <start YYYY-MM-DD> <end YYYY-MM-DD>");
    return;
  }
  const result = tracker.getSummaryView({ start, end });
  if (!result.ok) {
    console.log(`Error: ${result.error.message}`);
    return;
  }
  const view = result.value;
  console.log(`\nSummary for ${start} to ${end}:`);
  if (view.isEmpty) {
    console.log("  (no expenses recorded for this range)");
    return;
  }
  for (const [category, total] of view.totalsByCategory) {
    console.log(`  ${category}: ${total}`);
  }
  console.log(`  Total: ${view.total}`);
}

function handleEdit(args: string[]): void {
  const [id, amountRaw, category, ...descParts] = args;
  if (id === undefined || amountRaw === undefined || category === undefined) {
    console.log("Usage: edit <id> <amount> <category> [description...]");
    return;
  }
  const amount = Number(amountRaw);
  const description = descParts.length > 0 ? descParts.join(" ") : undefined;

  const result = tracker.editExpense(id, { amount, category, description });
  if (result.ok) {
    const e = result.value;
    console.log(`Updated ${e.id}: ${e.amount} ${e.category} on ${e.date}`);
  } else {
    console.log(`Error: ${result.error.message}`);
  }
}

function handleDelete(args: string[]): void {
  const [id] = args;
  if (id === undefined) {
    console.log("Usage: delete <id>");
    return;
  }
  const result = tracker.deleteExpense(id);
  console.log(result.ok ? `Deleted ${id}` : `Error: ${result.error.message}`);
}

function handleCategories(): void {
  console.log(`Categories: ${categories.listCategories().join(", ")}`);
}

function dispatch(line: string): void {
  const [command, ...args] = line.trim().split(/\s+/).filter(Boolean);
  switch (command) {
    case undefined:
      return;
    case "add":
      return handleAdd(args);
    case "list":
      return handleList(args);
    case "summary":
      return handleSummary(args);
    case "edit":
      return handleEdit(args);
    case "delete":
      return handleDelete(args);
    case "categories":
      return handleCategories();
    case "help":
      return printHelp();
    default:
      console.log(`Unknown command: ${command}. Type "help" for commands.`);
  }
}

console.log(`Expense Tracker (data: ${STORE_PATH})`);
printHelp();

const rl = createInterface({ input: process.stdin, output: process.stdout });
rl.setPrompt("expense> ");
rl.prompt();

rl.on("line", (line) => {
  const trimmed = line.trim();
  if (trimmed === "exit" || trimmed === "quit") {
    rl.close();
    return;
  }
  dispatch(trimmed);
  rl.prompt();
});

rl.on("close", () => {
  console.log("Goodbye.");
  process.exit(0);
});
