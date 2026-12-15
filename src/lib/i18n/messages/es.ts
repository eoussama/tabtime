import type { TDurationUnit } from "../format.ts";
import type { TMessages } from "./en.ts";

import { formatNumber, plural } from "../format.ts";



const L = "es";
const UNITS: Record<TDurationUnit, string> = { s: "s", m: "min", h: "h", d: "d", y: "a" };

/**
 * @description
 * Spanish messages
 */
export const es: TMessages = {
  viewTabs: "Pestañas",
  viewClosed: "Cerradas",
  viewActivity: "Actividad",
  settings: "Ajustes",
  loadFailed: "Tab Time no pudo leer tus pestañas. Intenta volver a abrir la ventana.",

  duration: (value, unit) => `${value}${UNITS[unit]}`,
  ago: duration => `hace ${duration}`,
  today: time => `hoy a las ${time}`,
  yesterday: time => `ayer a las ${time}`,
  onDay: (day, time) => `${day} a las ${time}`,

  searchPlaceholder: count => plural(L, count, { one: "Buscar en # pestaña", other: "Buscar en # pestañas" }),
  searchLabel: "Buscar pestañas",
  sortLabel: "Ordenar pestañas",
  sortRecent: "Visitadas recientemente",
  sortOldest: "Más antiguas primero",
  sortNewest: "Más recientes primero",
  sortVisits: "Más visitadas",
  noMatch: query => `Ninguna pestaña coincide con «${query}».`,
  noTabs: "No hay pestañas abiertas.",
  openTabs: "Pestañas abiertas",
  newTab: "Nueva pestaña",
  tagCurrent: "Actual",
  tagPinned: "Fijada",
  tagPlaying: "Sonando",
  closeTab: "Cerrar pestaña",
  closeTabNamed: title => `Cerrar ${title}`,
  hints: [
    { key: "Clic", text: "para cambiar" },
    { key: "Clic central", text: "para cerrar" },
    { key: "/", text: "para buscar" },
    { key: "↑ ↓", text: "para moverte" },
  ],

  currentTab: "Pestaña actual",
  hoveredTab: "Pestaña señalada",
  openFor: "Abierta desde hace",
  openForAtLeast: "Abierta desde hace al menos",
  opened: moment => `Abierta ${moment}`,
  openedBefore: moment => `Abierta como muy tarde ${moment}`,
  notVisited: "Aún sin visitar",
  visited: count => plural(L, count, { one: "Visitada una vez", other: "Visitada # veces" }),
  visitedLast: (count, moment) => plural(L, count, { one: `Visitada una vez, ${moment}`, other: `Visitada # veces, la última ${moment}` }),
  rank: (rank, count) => {
    if (count <= 1) {
      return { rank: "Única pestaña", among: "abierta" };
    }

    const among = plural(L, count, { other: "de # pestañas" });

    if (rank === 1) {
      return { rank: "La más antigua", among };
    }

    if (rank === count) {
      return { rank: "La más reciente", among };
    }

    return { rank: `${rank}.ª más antigua`, among };
  },

  closedNamed: title => `«${title}» cerrada`,
  undo: "Deshacer",
  undoFailed: "No se pudo volver a abrir la pestaña.",

  closedTitle: "Cerradas recientemente",
  closedEmpty: "Las pestañas y ventanas que cierres aparecerán aquí.",
  closedFailed: "No se pudieron cargar las pestañas cerradas recientemente.",
  closedWindow: count => plural(L, count, { one: "Ventana con # pestaña", other: "Ventana con # pestañas" }),
  closedWasOpen: duration => `Estuvo abierta ${duration}`,
  reopen: "Haz clic para volver a abrir",

  statOpenTabs: "Pestañas abiertas",
  statWindows: count => plural(L, count, { one: "en # ventana", other: "en # ventanas" }),
  statOldest: "La más antigua",
  statOldestHint: "abierta más tiempo",
  statMedian: "Edad mediana",
  statMedianHint: "la mitad son más nuevas",
  activityTitle: "Actividad del último año",
  totalVisits: "Visitas a pestañas",
  totalOpened: "Sitios abiertos",
  totalDays: "Días activos",
  heatmapLabel: (visits, opened, days) =>
    `Actividad del último año: ${formatNumber(L, visits)} visitas a pestañas y ${formatNumber(L, opened)} sitios abiertos en ${formatNumber(L, days)} días activos`,
  heatmapHint: "Pasa el cursor sobre un día para ver su actividad",
  heatmapEmpty: "Tu actividad aparecerá aquí mientras navegas.",
  less: "Menos",
  more: "Más",
  noActivity: "Sin actividad",
  dayActivity: (visits, opened) =>
    `${plural(L, visits, { one: "# visita a pestañas", other: "# visitas a pestañas" })}, ${plural(L, opened, { one: "# sitio abierto", other: "# sitios abiertos" })}`,
  sitesTitle: "Sitios",
  rankVisits: "Más visitados",
  rankOpened: "Más abiertos",
  noSites: "Aún no hay sitios.",
  siteVisits: count => plural(L, count, { one: "# visita a pestañas", other: "# visitas a pestañas" }),
  siteOpened: count => plural(L, count, { one: "Abierto una vez", other: "Abierto # veces" }),
  showSite: (count, host) => `${count}. Haz clic para ver ${host} en el mapa`,
  showAllSites: count => `${count}. Haz clic para volver a ver todos los sitios`,
  privacyNote: sites => plural(L, sites, { one: "Todo se queda en este dispositivo. # sitio registrado.", other: "Todo se queda en este dispositivo. # sitios registrados." }),
  clearActivity: "Borrar actividad",
  clearConfirm: "Haz clic de nuevo para borrar",

  appearance: "Apariencia",
  theme: "Tema",
  themeLight: "Claro",
  themeDark: "Oscuro",
  themeSystem: "Sistema",
  language: "Idioma",
  languageSystem: name => `Sistema (${name})`,
  about: "Acerca de",
  description: "El historial y las estadísticas de las pestañas de tu navegador.",
  version: version => `Versión ${version}`,
  linkDonate: "Donar",
  linkSource: "Código fuente",
  linkIssue: "Informar de un problema",
  linkPrivacy: "Política de privacidad",
  linkLicense: "Licencia MIT",
  madeBy: author => `Hecho por ${author}`,
  translationsNote: "Las traducciones distintas del inglés se hicieron con ayuda de una máquina. ¿Ves un error? Informa de un problema.",
};
