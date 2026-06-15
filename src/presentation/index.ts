/**
 * Presentation layer barrel.
 *
 * The presentation layer builds view models: the Daily_View (expenses and
 * total for a single date) and the Summary_View (range totals grouped by
 * category).
 */
export { buildDailyView } from "./daily-view.js";
export type { DailyView } from "./daily-view.js";
export { buildSummaryView } from "./summary-view.js";
export type { SummaryView } from "./summary-view.js";
