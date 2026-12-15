import type { TDurationUnit } from "../format.ts";
import type { TMessages } from "./en.ts";

import { formatNumber, plural } from "../format.ts";



const L = "fr";
const UNITS: Record<TDurationUnit, string> = { s: "s", m: "min", h: "h", d: "j", y: "a" };

/**
 * @description
 * French messages
 */
export const fr: TMessages = {
  viewTabs: "Onglets",
  viewClosed: "Fermés",
  viewActivity: "Activité",
  settings: "Paramètres",
  loadFailed: "Tab Time n'a pas pu lire vos onglets. Essayez de rouvrir la fenêtre.",

  duration: (value, unit) => `${value}${UNITS[unit]}`,
  ago: duration => `il y a ${duration}`,
  today: time => `aujourd'hui à ${time}`,
  yesterday: time => `hier à ${time}`,
  onDay: (day, time) => `${day} à ${time}`,

  searchPlaceholder: count => plural(L, count, { one: "Rechercher dans # onglet", other: "Rechercher dans # onglets" }),
  searchLabel: "Rechercher des onglets",
  sortLabel: "Trier les onglets",
  sortRecent: "Visités récemment",
  sortOldest: "Plus anciens d'abord",
  sortNewest: "Plus récents d'abord",
  sortVisits: "Plus visités",
  noMatch: query => `Aucun onglet ne correspond à « ${query} ».`,
  noTabs: "Aucun onglet ouvert.",
  openTabs: "Onglets ouverts",
  newTab: "Nouvel onglet",
  tagCurrent: "Actuel",
  tagPinned: "Épinglé",
  tagPlaying: "Lecture",
  closeTab: "Fermer l'onglet",
  closeTabNamed: title => `Fermer ${title}`,
  hints: [
    { key: "Clic", text: "pour basculer" },
    { key: "Clic molette", text: "pour fermer" },
    { key: "/", text: "pour chercher" },
    { key: "↑ ↓", text: "pour naviguer" },
  ],

  currentTab: "Onglet actuel",
  hoveredTab: "Onglet survolé",
  openFor: "Ouvert depuis",
  openForAtLeast: "Ouvert depuis au moins",
  opened: moment => `Ouvert ${moment}`,
  openedBefore: moment => `Ouvert au plus tard ${moment}`,
  notVisited: "Pas encore visité",
  visited: count => plural(L, count, { one: "Visité une fois", other: "Visité # fois" }),
  visitedLast: (count, moment) => plural(L, count, { one: `Visité une fois, ${moment}`, other: `Visité # fois, dernière fois ${moment}` }),
  rank: (rank, count) => {
    if (count <= 1) {
      return { rank: "Seul onglet", among: "ouvert" };
    }

    const among = plural(L, count, { other: "sur # onglets" });

    if (rank === 1) {
      return { rank: "Le plus ancien", among };
    }

    if (rank === count) {
      return { rank: "Le plus récent", among };
    }

    return { rank: `${rank}e plus ancien`, among };
  },

  closedNamed: title => `« ${title} » fermé`,
  undo: "Annuler",
  undoFailed: "Impossible de rouvrir l'onglet.",

  closedTitle: "Fermés récemment",
  closedEmpty: "Les onglets et fenêtres que vous fermez apparaîtront ici.",
  closedFailed: "Impossible de charger les onglets fermés récemment.",
  closedWindow: count => plural(L, count, { one: "Fenêtre avec # onglet", other: "Fenêtre avec # onglets" }),
  closedWasOpen: duration => `Ouvert pendant ${duration}`,
  reopen: "Cliquez pour rouvrir",

  statOpenTabs: "Onglets ouverts",
  statWindows: count => plural(L, count, { one: "dans # fenêtre", other: "dans # fenêtres" }),
  statOldest: "Le plus ancien",
  statOldestHint: "ouvert le plus longtemps",
  statMedian: "Âge médian",
  statMedianHint: "la moitié sont plus récents",
  activityTitle: "Activité sur la dernière année",
  totalVisits: "Visites d'onglets",
  totalOpened: "Sites ouverts",
  totalDays: "Jours actifs",
  heatmapLabel: (visits, opened, days) =>
    `Activité sur la dernière année : ${formatNumber(L, visits)} visites d'onglets et ${formatNumber(L, opened)} sites ouverts sur ${formatNumber(L, days)} jours actifs`,
  heatmapHint: "Survolez un jour pour voir son activité",
  heatmapEmpty: "Votre activité apparaîtra ici au fil de votre navigation.",
  less: "Moins",
  more: "Plus",
  noActivity: "Aucune activité",
  dayActivity: (visits, opened) =>
    `${plural(L, visits, { one: "# visite d'onglet", other: "# visites d'onglets" })}, ${plural(L, opened, { one: "# site ouvert", other: "# sites ouverts" })}`,
  sitesTitle: "Sites",
  rankVisits: "Plus visités",
  rankOpened: "Plus ouverts",
  noSites: "Aucun site pour l'instant.",
  siteVisits: count => plural(L, count, { one: "# visite d'onglet", other: "# visites d'onglets" }),
  siteOpened: count => plural(L, count, { one: "Ouvert une fois", other: "Ouvert # fois" }),
  showSite: (count, host) => `${count}. Cliquez pour afficher ${host} dans la carte`,
  showAllSites: count => `${count}. Cliquez pour réafficher tous les sites`,
  privacyNote: sites => plural(L, sites, { one: "Tout reste sur cet appareil. # site suivi.", other: "Tout reste sur cet appareil. # sites suivis." }),
  clearActivity: "Effacer l'activité",
  clearConfirm: "Cliquez à nouveau pour effacer",

  appearance: "Apparence",
  theme: "Thème",
  themeLight: "Clair",
  themeDark: "Sombre",
  themeSystem: "Système",
  language: "Langue",
  languageSystem: name => `Système (${name})`,
  about: "À propos",
  description: "L'historique et les statistiques des onglets de votre navigateur.",
  version: version => `Version ${version}`,
  linkDonate: "Faire un don",
  linkSource: "Code source",
  linkIssue: "Signaler un problème",
  linkPrivacy: "Politique de confidentialité",
  linkLicense: "Licence MIT",
  madeBy: author => `Créé par ${author}`,
  translationsNote: "Les traductions autres que l'anglais ont été faites avec l'aide d'une machine. Une erreur ? Signalez un problème.",
};
