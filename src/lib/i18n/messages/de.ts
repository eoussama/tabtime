import type { TDurationUnit } from "../format.ts";
import type { TMessages } from "./en.ts";

import { formatNumber, plural } from "../format.ts";



const L = "de";
const UNITS: Record<TDurationUnit, string> = { s: "s", m: "min", h: "h", d: "T", y: "J" };

/**
 * @description
 * German messages
 */
export const de: TMessages = {
  viewTabs: "Tabs",
  viewClosed: "Geschlossen",
  viewActivity: "Aktivität",
  settings: "Einstellungen",
  loadFailed: "Tab Time konnte deine Tabs nicht lesen. Öffne das Fenster erneut.",

  duration: (value, unit) => `${value}${UNITS[unit]}`,
  ago: duration => `vor ${duration}`,
  today: time => `heute um ${time}`,
  yesterday: time => `gestern um ${time}`,
  onDay: (day, time) => `${day} um ${time}`,

  searchPlaceholder: count => plural(L, count, { one: "# Tab durchsuchen", other: "# Tabs durchsuchen" }),
  searchLabel: "Tabs durchsuchen",
  sortLabel: "Tabs sortieren",
  sortRecent: "Zuletzt besucht",
  sortOldest: "Älteste zuerst",
  sortNewest: "Neueste zuerst",
  sortVisits: "Meistbesucht",
  noMatch: query => `Keine Tabs passen zu „${query}“.`,
  noTabs: "Keine offenen Tabs.",
  openTabs: "Offene Tabs",
  newTab: "Neuer Tab",
  tagCurrent: "Aktuell",
  tagPinned: "Angeheftet",
  tagPlaying: "Spielt ab",
  closeTab: "Tab schließen",
  closeTabNamed: title => `${title} schließen`,
  hints: [
    { key: "Klick", text: "zum Wechseln" },
    { key: "Mittelklick", text: "zum Schließen" },
    { key: "/", text: "zum Suchen" },
    { key: "↑ ↓", text: "zum Bewegen" },
  ],

  currentTab: "Aktueller Tab",
  hoveredTab: "Markierter Tab",
  openFor: "Offen seit",
  openForAtLeast: "Offen seit mindestens",
  opened: moment => `Geöffnet ${moment}`,
  openedBefore: moment => `Spätestens geöffnet ${moment}`,
  notVisited: "Noch nicht besucht",
  visited: count => plural(L, count, { one: "Einmal besucht", other: "# Mal besucht" }),
  visitedLast: (count, moment) => plural(L, count, { one: `Einmal besucht, ${moment}`, other: `# Mal besucht, zuletzt ${moment}` }),
  rank: (rank, count) => {
    if (count <= 1) {
      return { rank: "Einziger Tab", among: "offen" };
    }

    const among = plural(L, count, { other: "von # Tabs" });

    if (rank === 1) {
      return { rank: "Ältester", among };
    }

    if (rank === count) {
      return { rank: "Neuester", among };
    }

    return { rank: `${rank}. ältester`, among };
  },

  closedNamed: title => `„${title}“ geschlossen`,
  undo: "Rückgängig",
  undoFailed: "Der Tab konnte nicht wieder geöffnet werden.",

  closedTitle: "Kürzlich geschlossen",
  closedEmpty: "Tabs und Fenster, die du schließt, erscheinen hier.",
  closedFailed: "Kürzlich geschlossene Tabs konnten nicht geladen werden.",
  closedWindow: count => plural(L, count, { one: "Fenster mit # Tab", other: "Fenster mit # Tabs" }),
  closedWasOpen: duration => `War ${duration} offen`,
  reopen: "Zum erneuten Öffnen klicken",

  statOpenTabs: "Offene Tabs",
  statWindows: count => plural(L, count, { one: "in # Fenster", other: "in # Fenstern" }),
  statOldest: "Ältester Tab",
  statOldestHint: "am längsten offen",
  statMedian: "Medianalter",
  statMedianHint: "die Hälfte ist jünger",
  activityTitle: "Aktivität im letzten Jahr",
  totalVisits: "Tab-Besuche",
  totalOpened: "Geöffnete Seiten",
  totalDays: "Aktive Tage",
  heatmapLabel: (visits, opened, days) =>
    `Aktivität im letzten Jahr: ${formatNumber(L, visits)} Tab-Besuche und ${formatNumber(L, opened)} geöffnete Seiten an ${formatNumber(L, days)} aktiven Tagen`,
  heatmapHint: "Fahre über einen Tag, um seine Aktivität zu sehen",
  heatmapEmpty: "Deine Aktivität erscheint hier, während du surfst.",
  less: "Weniger",
  more: "Mehr",
  noActivity: "Keine Aktivität",
  dayActivity: (visits, opened) =>
    `${plural(L, visits, { one: "# Tab-Besuch", other: "# Tab-Besuche" })}, ${plural(L, opened, { one: "# Seite geöffnet", other: "# Seiten geöffnet" })}`,
  sitesTitle: "Seiten",
  rankVisits: "Meistbesucht",
  rankOpened: "Meistgeöffnet",
  noSites: "Noch keine Seiten.",
  siteVisits: count => plural(L, count, { one: "# Tab-Besuch", other: "# Tab-Besuche" }),
  siteOpened: count => plural(L, count, { one: "Einmal geöffnet", other: "# Mal geöffnet" }),
  showSite: (count, host) => `${count}. Klicke, um ${host} in der Karte zu zeigen`,
  showAllSites: count => `${count}. Klicke, um wieder alle Seiten zu zeigen`,
  privacyNote: sites => plural(L, sites, { one: "Alles bleibt auf diesem Gerät. # Seite erfasst.", other: "Alles bleibt auf diesem Gerät. # Seiten erfasst." }),
  clearActivity: "Aktivität löschen",
  clearConfirm: "Zum Löschen erneut klicken",

  appearance: "Darstellung",
  theme: "Design",
  themeLight: "Hell",
  themeDark: "Dunkel",
  themeSystem: "System",
  language: "Sprache",
  languageSystem: name => `System (${name})`,
  about: "Über",
  description: "Verlauf und Statistiken deiner Browser-Tabs.",
  version: version => `Version ${version}`,
  linkDonate: "Spenden",
  linkSource: "Quellcode",
  linkIssue: "Problem melden",
  linkPrivacy: "Datenschutzerklärung",
  linkLicense: "MIT-Lizenz",
  madeBy: author => `Erstellt von ${author}`,
  translationsNote: "Übersetzungen außer Englisch wurden maschinell unterstützt. Fehler entdeckt? Melde ein Problem.",
};
