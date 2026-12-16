import type { TDurationUnit, TRankWords } from "../format.ts";

import { formatChange, formatNumber, plural } from "../format.ts";



const L = "en";
const UNITS: Record<TDurationUnit, string> = { s: "s", m: "m", h: "h", d: "d", y: "y" };
const ordinal = new Intl.PluralRules(L, { type: "ordinal" });
const ORDINALS: Partial<Record<Intl.LDMLPluralRule, string>> = { one: "st", two: "nd", few: "rd" };
const RANK_WORDS: TRankWords = { only: "Only tab", onlyAmong: "open", oldest: "Oldest", newest: "Newest", among: { other: "of # tabs" }, nth: rank => `${rank}${ORDINALS[ordinal.select(rank)] ?? "th"} oldest` };

/**
 * @description
 * English messages, the reference every other language follows
 */
export const en = {
  // Navigation
  viewTabs: "Tabs",
  viewClosed: "Closed",
  viewActivity: "Activity",
  settings: "Settings",
  loadFailed: "TabTime could not read your tabs. Try reopening the popup.",

  // Dates and durations
  units: UNITS,
  unitSeparator: "",
  ago: (duration: string): string => `${duration} ago`,
  today: (time: string): string => `today at ${time}`,
  yesterday: (time: string): string => `yesterday at ${time}`,
  onDay: (day: string, time: string): string => `${day} at ${time}`,

  // Tab list
  searchPlaceholder: (count: number): string => plural(L, count, { one: "Search # tab", other: "Search # tabs" }),
  searchLabel: "Search tabs",
  sortLabel: "Sort tabs",
  sortRecent: "Recently visited",
  sortOldest: "Oldest first",
  sortNewest: "Newest first",
  sortVisits: "Most visited",
  noMatch: (query: string): string => `No tabs match “${query}”.`,
  noTabs: "No open tabs.",
  openTabs: "Open tabs",
  newTab: "New tab",
  tagCurrent: "Current",
  tagPinned: "Pinned",
  tagPlaying: "Playing",
  closeTab: "Close tab",
  closeTabNamed: (title: string): string => `Close ${title}`,
  hints: { click: "Click", switch: "to switch", middleClick: "Middle-click", close: "to close", search: "to search", move: "to move", reopen: "to reopen" },

  // Tab card
  currentTab: "Current tab",
  hoveredTab: "Hovered tab",
  openFor: "Open for",
  openForAtLeast: "Open for at least",
  opened: (moment: string): string => `Opened ${moment}`,
  openedBefore: (moment: string): string => `Opened before ${moment}`,
  notVisited: "Not visited yet",
  visited: (count: number): string => plural(L, count, { one: "Visited once", other: "Visited # times" }),
  visitedLast: (count: number, moment: string): string => plural(L, count, { one: `Visited once, ${moment}`, other: `Visited # times, last ${moment}` }),
  rankWords: RANK_WORDS,

  // Undo
  closedNamed: (title: string): string => `Closed “${title}”`,
  undo: "Undo",
  undoFailed: "The tab could not be reopened.",

  // Recently closed
  closedTitle: "Recently closed",
  closedEmpty: "Tabs and windows you close will show up here.",
  closedFailed: "Recently closed tabs could not be loaded.",
  closedWindow: (count: number): string => plural(L, count, { one: "Window with # tab", other: "Window with # tabs" }),
  closedWasOpen: (duration: string): string => `Was open ${duration}`,
  reopenNamed: (name: string): string => `Reopen ${name}`,

  // Activity
  statOpenTabs: "Open tabs",
  statWindows: (count: number): string => plural(L, count, { one: "in # window", other: "in # windows" }),
  statOldest: "Oldest tab",
  statOldestHint: "open the longest",
  statMedian: "Median age",
  statMedianHint: "half are younger",
  activityTitle: "Activity by day",
  totalVisits: "Tab visits",
  totalOpened: "Sites opened",
  totalDays: "Active days",
  heatmapLabel: (visits: number, opened: number, days: number): string =>
    `Activity over these weeks: ${formatNumber(L, visits)} tab visits and ${formatNumber(L, opened)} sites opened on ${formatNumber(L, days)} active days`,
  heatmapHint: "Click a day to see it in detail",
  heatmapEmpty: "Your activity will show up here as you browse.",
  less: "Less",
  more: "More",
  noActivity: "No activity",
  dayActivity: (visits: number, opened: number): string =>
    `${plural(L, visits, { one: "# tab visit", other: "# tab visits" })}, ${plural(L, opened, { one: "# site opened", other: "# sites opened" })}`,
  sitesTitle: "Sites",
  rankVisits: "Most visited",
  rankOpened: "Most opened",
  noSites: "No sites yet.",
  siteVisits: (count: number): string => plural(L, count, { one: "# tab visit", other: "# tab visits" }),
  siteOpened: (count: number): string => plural(L, count, { one: "Opened once", other: "Opened # times" }),
  showSite: (count: string, host: string): string => `${count}. Click to show ${host} in the heatmap`,
  showAllSites: (count: string): string => `${count}. Click to show all sites again`,
  privacyNote: (sites: number): string => plural(L, sites, { one: "Everything stays on this device. # site tracked.", other: "Everything stays on this device. # sites tracked." }),
  clearActivity: "Clear activity",
  clearConfirm: "Click again to clear",
  clearFailed: "The activity could not be cleared.",
  // Filters
  filterLabel: "Filter tabs",
  filterAll: "All",
  filterForgotten: (days: number): string => plural(L, days, { one: "Not visited in # day", other: "Not visited in # days" }),
  filterDuplicates: "Duplicates",
  filterKept: "Kept",
  filterPinned: "Pinned",
  filterAudible: "Playing",
  filterSleeping: "Sleeping",
  filterReminders: "Reminders",
  noFiltered: "Nothing here right now.",
  tagSleeping: "Sleeping",
  closeForgotten: (count: number): string => plural(L, count, { one: "Close # tab", other: "Close # tabs" }),
  closeCopies: (count: number): string => plural(L, count, { one: "Close # extra copy", other: "Close # extra copies" }),
  bulkConfirm: "Click again to close",
  bulkUndoHint: "You can undo this right after.",
  bulkKeepsSome: "Kept, pinned and current tabs, and tabs playing sound, stay open.",
  bulkCopiesHint: "The oldest copy of each page stays open.",
  closedCount: (count: number): string => plural(L, count, { one: "Closed # tab", other: "Closed # tabs" }),
  reopenFailed: "Some tabs could not be reopened.",
  closedSearchPlaceholder: "Search closed tabs and windows",
  closedSearchLabel: "Search recently closed tabs and windows",
  closedFilterLabel: "Filter closed tabs and windows",
  closedFilterTabs: "Tabs",
  closedFilterWindows: "Windows",
  closedNoMatch: (query: string): string => `Nothing closed matches “${query}”.`,

  // Settings: tabs
  sectionTabs: "Tabs",
  settingForgotten: "Not visited filter",
  settingForgottenHint: "Tabs you haven't switched to for this long.",
  settingIgnoreHash: "Ignore # in duplicates",
  settingIgnoreHashHint: "Addresses that differ only after # are the same page.",
  spanMinutes: (count: number): string => plural(L, count, { one: "# minute", other: "# minutes" }),
  spanHours: (count: number): string => plural(L, count, { one: "# hour", other: "# hours" }),
  spanDays: (count: number): string => plural(L, count, { one: "# day", other: "# days" }),
  never: "Never",

  // Tab actions
  moreActions: "More actions",
  tabActions: (title: string): string => `More actions for ${title}`,
  keepTab: "Keep open",
  unkeepTab: "Stop keeping open",
  tagKept: "Kept",
  keptNoClose: "This tab is kept open. Stop keeping it to close it.",
  keepFailed: "The tab could not be changed.",
  sleepTab: "Put to sleep",
  sleepFailed: "The tab could not be put to sleep.",
  settingSleep: "Put tabs to sleep after",
  settingSleepHint: "Unloads tabs you haven't switched to for this long, to free memory. They reload when you switch back.",
  settingSleepPinned: "Put pinned tabs to sleep too",
  // Toolbar button
  toolbarToday: (host: string, time: string): string => `${time} on ${host} today`,
  toolbarTodayLimit: (host: string, time: string, limit: string): string => `${time} on ${host} today, of a ${limit} daily limit`,
  toolbarTooMany: (count: number, cap: number): string => plural(L, count, { one: `# tab open, more than ${formatNumber(L, cap)}`, other: `# tabs open, more than ${formatNumber(L, cap)}` }),
  sectionToolbar: "Toolbar button",
  settingBadge: "Number on the button",
  settingBadgeHint: "Its tooltip always tells the current tab's age, visits and time today.",
  badgeAge: "Age of the tab",
  badgeToday: "Time on the site today",
  badgeCount: "Open tabs",
  badgeOff: "Nothing",
  settingTabCap: "Warn when more tabs are open than",
  settingTabCapHint: "The number turns amber and shows how many are open.",
  // Time limits and reminders
  remindMe: "Remind me in",
  reminderCancel: "Cancel reminder",
  reminderSet: (time: string): string => `Reminder in ${time}`,
  tagReminder: (time: string): string => `in ${time}`,
  dailyLimitFor: (host: string): string => `Daily limit for ${host}`,
  limitRemove: "Remove limit",
  limitSaved: (host: string, time: string): string => `${host} is limited to ${time} a day`,
  custom: "Custom…",
  customMinutes: "Minutes",
  customHint: "From 1 to 1,440 minutes.",
  save: "Save",
  cancel: "Cancel",
  limitReachedTitle: (host: string): string => `Daily limit reached on ${host}`,
  limitReachedMessage: (time: string, limit: string): string => `You spent ${time} there today, and your limit is ${limit}.`,
  reminderMessage: "You asked TabTime to remind you of this tab. Click to switch to it.",
  sectionLimits: "Time limits and reminders",
  settingNotifications: "Show notifications",
  settingNotificationsHint: "When a site reaches its daily limit, and for reminders.",
  limitsTitle: "Daily limits",
  limitsEmpty: "Set a daily limit for a site from the menu of one of its tabs.",
  removeLimitNamed: (host: string): string => `Remove the limit for ${host}`,
  timeNotCounted: "Time is only counted on websites.",
  // Activity details
  totalTime: "Time on sites",
  heatmapEarlier: "Earlier weeks",
  heatmapLater: "Later weeks",
  dayToday: "Today",
  dayPrevious: "Previous day",
  dayNext: "Next day",
  daySummary: (time: string, visits: number, opened: number): string =>
    `${time} on sites · ${plural(L, visits, { one: "# tab visit", other: "# tab visits" })} · ${plural(L, opened, { one: "# site opened", other: "# sites opened" })}`,
  timelineLabel: (count: number): string => plural(L, count, { one: "The day's timeline, with # stretch on a site", other: "The day's timeline, with # stretches on sites" }),
  timelineNone: "No timeline for this day: time on sites was not counted yet.",
  timelineGone: (days: number): string => plural(L, days, { one: "Timelines are kept for # day, and this day is older.", other: "Timelines are kept for # days, and this day is older." }),
  dayEmpty: "Nothing happened on this day.",
  daySites: "By site",
  dayOrder: "In order",
  weekTitle: "This week",
  weekNoCompare: "Nothing last week",
  weekChange: (percent: number): string => `${formatChange(L, percent)} on last week`,
  weekTopSite: (host: string, amount: string): string => `Top site: ${host}, ${amount}`,
  weekBusiest: (day: string): string => `Busiest day: ${day}`,
  punchTitle: "When you browse",
  punchHint: (days: number): string => plural(L, days, { one: "Time on sites by weekday and hour, over # day", other: "Time on sites by weekday and hour, over # days" }),
  punchEmpty: "This fills in as TabTime counts your time on sites.",
  peakTitle: "Open tabs per day",
  peakMost: (count: number): string => plural(L, count, { one: "At most # tab", other: "At most # tabs" }),
  peakEmpty: "TabTime notes the most tabs you have open each day, from now on.",
  peakLabel: (days: number, max: number): string => `The most tabs open on each of the last ${formatNumber(L, days)} days, up to ${formatNumber(L, max)}`,
  peakDay: (count: number): string => plural(L, count, { one: "at most # tab open", other: "at most # tabs open" }),
  rankTime: "Most time",
  siteTime: (time: string): string => `${time} in total`,

  // Settings: time
  sectionTime: "Time",
  settingIdle: "Stop counting after",
  settingIdleHint: "This long without using the mouse or keyboard.",
  settingCountAudible: "Keep counting while a tab plays sound",
  settingCountAudibleHint: "So videos and calls count even when you sit back.",
  settingTimeline: "Keep the timeline for",
  settingTimelineHint: "The detail behind each day and When you browse.",
  settingWeekStart: "Weeks start on",
  weekAuto: (day: string): string => `Language default (${day})`,
  // Keyboard shortcuts
  sectionShortcuts: "Keyboard shortcuts",
  shortcutOpen: "Open TabTime",
  shortcutPrevious: "Switch to the previous tab",
  shortcutNone: "Not set",
  shortcutsChange: "Change shortcuts",
  shortcutsHint: "Your browser decides which keys are free, so a shortcut may need setting by hand.",

  // Settings
  appearance: "Appearance",
  theme: "Theme",
  themeLight: "Light",
  themeDark: "Dark",
  themeSystem: "System",
  language: "Language",
  languageSystem: (name: string): string => `System (${name})`,
  about: "About",
  description: "Your browser tabs' history and analytics.",
  version: (version: string): string => `Version ${version}`,
  linkDonate: "Donate",
  linkSource: "Source code",
  linkIssue: "Report an issue",
  linkPrivacy: "Privacy policy",
  linkLicense: "MIT License",
  madeBy: "Made by {author}",
  translationsNote: "Translations other than English were machine-assisted. Spotted a mistake? Report an issue.",
};

/**
 * @description
 * The messages every language provides
 */
export type TMessages = typeof en;
