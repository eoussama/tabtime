import type { TDurationUnit } from "../format.ts";
import type { TMessages } from "./en.ts";

import { formatNumber, plural } from "../format.ts";



const L = "it";
const UNITS: Record<TDurationUnit, string> = { s: "s", m: "min", h: "h", d: "g", y: "a" };

/**
 * @description
 * Italian messages
 */
export const it: TMessages = {
  viewTabs: "Schede",
  viewClosed: "Chiuse",
  viewActivity: "Attività",
  settings: "Impostazioni",
  loadFailed: "Tab Time non è riuscito a leggere le tue schede. Prova a riaprire la finestra.",

  duration: (value, unit) => `${value}${UNITS[unit]}`,
  ago: duration => `${duration} fa`,
  today: time => `oggi alle ${time}`,
  yesterday: time => `ieri alle ${time}`,
  onDay: (day, time) => `${day} alle ${time}`,

  searchPlaceholder: count => plural(L, count, { one: "Cerca in # scheda", other: "Cerca in # schede" }),
  searchLabel: "Cerca schede",
  sortLabel: "Ordina schede",
  sortRecent: "Visitate di recente",
  sortOldest: "Prima le più vecchie",
  sortNewest: "Prima le più recenti",
  sortVisits: "Più visitate",
  noMatch: query => `Nessuna scheda corrisponde a «${query}».`,
  noTabs: "Nessuna scheda aperta.",
  openTabs: "Schede aperte",
  newTab: "Nuova scheda",
  tagCurrent: "Attuale",
  tagPinned: "Fissata",
  tagPlaying: "In riproduzione",
  closeTab: "Chiudi scheda",
  closeTabNamed: title => `Chiudi ${title}`,
  hints: [
    { key: "Clic", text: "per passare" },
    { key: "Clic centrale", text: "per chiudere" },
    { key: "/", text: "per cercare" },
    { key: "↑ ↓", text: "per spostarti" },
  ],

  currentTab: "Scheda attuale",
  hoveredTab: "Scheda evidenziata",
  openFor: "Aperta da",
  openForAtLeast: "Aperta da almeno",
  opened: moment => `Aperta ${moment}`,
  openedBefore: moment => `Aperta al più tardi ${moment}`,
  notVisited: "Non ancora visitata",
  visited: count => plural(L, count, { one: "Visitata una volta", other: "Visitata # volte" }),
  visitedLast: (count, moment) => plural(L, count, { one: `Visitata una volta, ${moment}`, other: `Visitata # volte, l'ultima ${moment}` }),
  rank: (rank, count) => {
    if (count <= 1) {
      return { rank: "Unica scheda", among: "aperta" };
    }

    const among = plural(L, count, { other: "su # schede" });

    if (rank === 1) {
      return { rank: "La più vecchia", among };
    }

    if (rank === count) {
      return { rank: "La più recente", among };
    }

    return { rank: `${rank}ª più vecchia`, among };
  },

  closedNamed: title => `«${title}» chiusa`,
  undo: "Annulla",
  undoFailed: "Impossibile riaprire la scheda.",

  closedTitle: "Chiuse di recente",
  closedEmpty: "Le schede e le finestre che chiudi appariranno qui.",
  closedFailed: "Impossibile caricare le schede chiuse di recente.",
  closedWindow: count => plural(L, count, { one: "Finestra con # scheda", other: "Finestra con # schede" }),
  closedWasOpen: duration => `È rimasta aperta ${duration}`,
  reopen: "Fai clic per riaprire",

  statOpenTabs: "Schede aperte",
  statWindows: count => plural(L, count, { one: "in # finestra", other: "in # finestre" }),
  statOldest: "La più vecchia",
  statOldestHint: "aperta più a lungo",
  statMedian: "Età mediana",
  statMedianHint: "metà sono più recenti",
  activityTitle: "Attività dell'ultimo anno",
  totalVisits: "Visite alle schede",
  totalOpened: "Siti aperti",
  totalDays: "Giorni attivi",
  heatmapLabel: (visits, opened, days) =>
    `Attività dell'ultimo anno: ${formatNumber(L, visits)} visite alle schede e ${formatNumber(L, opened)} siti aperti in ${formatNumber(L, days)} giorni attivi`,
  heatmapHint: "Passa sopra un giorno per vederne l'attività",
  heatmapEmpty: "La tua attività apparirà qui mentre navighi.",
  less: "Meno",
  more: "Più",
  noActivity: "Nessuna attività",
  dayActivity: (visits, opened) =>
    `${plural(L, visits, { one: "# visita alle schede", other: "# visite alle schede" })}, ${plural(L, opened, { one: "# sito aperto", other: "# siti aperti" })}`,
  sitesTitle: "Siti",
  rankVisits: "Più visitati",
  rankOpened: "Più aperti",
  noSites: "Ancora nessun sito.",
  siteVisits: count => plural(L, count, { one: "# visita alle schede", other: "# visite alle schede" }),
  siteOpened: count => plural(L, count, { one: "Aperto una volta", other: "Aperto # volte" }),
  showSite: (count, host) => `${count}. Fai clic per vedere ${host} nella mappa`,
  showAllSites: count => `${count}. Fai clic per rivedere tutti i siti`,
  privacyNote: sites => plural(L, sites, { one: "Tutto resta su questo dispositivo. # sito monitorato.", other: "Tutto resta su questo dispositivo. # siti monitorati." }),
  clearActivity: "Cancella attività",
  clearConfirm: "Fai di nuovo clic per cancellare",

  appearance: "Aspetto",
  theme: "Tema",
  themeLight: "Chiaro",
  themeDark: "Scuro",
  themeSystem: "Sistema",
  language: "Lingua",
  languageSystem: name => `Sistema (${name})`,
  about: "Informazioni",
  description: "La cronologia e le statistiche delle schede del tuo browser.",
  version: version => `Versione ${version}`,
  linkDonate: "Fai una donazione",
  linkSource: "Codice sorgente",
  linkIssue: "Segnala un problema",
  linkPrivacy: "Informativa sulla privacy",
  linkLicense: "Licenza MIT",
  madeBy: author => `Creato da ${author}`,
  translationsNote: "Le traduzioni diverse dall'inglese sono state fatte con l'aiuto di una macchina. Hai trovato un errore? Segnala un problema.",
};
