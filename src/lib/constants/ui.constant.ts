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
export const RANKINGS = ["visits", "opened"] as const;

/**
 * @description
 * Theme settings, the first one being the default
 */
export const THEMES = ["system", "light", "dark"] as const;
