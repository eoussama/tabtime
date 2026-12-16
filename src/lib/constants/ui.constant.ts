/**
 * @description
 * The popup views the popup can reopen on; Settings is never remembered
 */
export const MAIN_VIEWS = ["tabs", "closed", "activity"] as const;

/**
 * @description
 * Orders of the tab list, the first one being the default
 */
export const SORT_MODES = ["recent", "oldest", "newest", "visits"] as const;

/**
 * @description
 * Ways to rank sites
 */
export const RANKINGS = ["time", "visits", "opened"] as const;

/**
 * @description
 * Filters of the open tabs, the first one keeping them all
 */
export const TAB_FILTERS = ["all", "forgotten", "duplicates", "kept", "pinned", "audible", "sleeping", "reminders"] as const;

/**
 * @description
 * Filters of the recently closed tabs and windows, the first one keeping them all
 */
export const CLOSED_FILTERS = ["all", "tabs", "windows"] as const;

/**
 * @description
 * Theme settings, the first one being the default
 */
export const THEMES = ["system", "light", "dark"] as const;
