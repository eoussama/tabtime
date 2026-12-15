import type { TDurationUnit } from "../format.ts";

import { formatNumber, plural } from "../format.ts";



const L = "en";
const UNITS: Record<TDurationUnit, string> = { s: "s", m: "m", h: "h", d: "d", y: "y" };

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
  loadFailed: "Tab Time could not read your tabs. Try reopening the popup.",

  // Dates and durations
  duration: (value: number, unit: TDurationUnit): string => `${value}${UNITS[unit]}`,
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
  hints: [
    { key: "Click", text: "to switch" },
    { key: "Middle-click", text: "to close" },
    { key: "/", text: "to search" },
    { key: "↑ ↓", text: "to move" },
  ],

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
  rank: (rank: number, count: number): { rank: string; among: string } => {
    if (count <= 1) {
      return { rank: "Only tab", among: "open" };
    }

    const among = plural(L, count, { other: "of # tabs" });

    if (rank === 1) {
      return { rank: "Oldest", among };
    }

    if (rank === count) {
      return { rank: "Newest", among };
    }

    const suffix = new Intl.PluralRules(L, { type: "ordinal" }).select(rank);
    const ordinal = `${rank}${({ one: "st", two: "nd", few: "rd" } as Partial<Record<Intl.LDMLPluralRule, string>>)[suffix] ?? "th"}`;

    return { rank: `${ordinal} oldest`, among };
  },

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
  reopen: "Click to reopen",

  // Activity
  statOpenTabs: "Open tabs",
  statWindows: (count: number): string => plural(L, count, { one: "in # window", other: "in # windows" }),
  statOldest: "Oldest tab",
  statOldestHint: "open the longest",
  statMedian: "Median age",
  statMedianHint: "half are younger",
  activityTitle: "Activity in the last year",
  totalVisits: "Tab visits",
  totalOpened: "Sites opened",
  totalDays: "Active days",
  heatmapLabel: (visits: number, opened: number, days: number): string =>
    `Activity over the last year: ${formatNumber(L, visits)} tab visits and ${formatNumber(L, opened)} sites opened on ${formatNumber(L, days)} active days`,
  heatmapHint: "Hover a day to see its activity",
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
  madeBy: (author: string): string => `Made by ${author}`,
  translationsNote: "Translations other than English were machine-assisted. Spotted a mistake? Report an issue.",
};

/**
 * @description
 * The messages every language provides
 */
export type TMessages = typeof en;
