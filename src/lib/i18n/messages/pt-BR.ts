import type { TDurationUnit } from "../format.ts";
import type { TMessages } from "./en.ts";

import { formatNumber, plural } from "../format.ts";



const L = "pt-BR";
const UNITS: Record<TDurationUnit, string> = { s: "s", m: "min", h: "h", d: "d", y: "a" };

/**
 * @description
 * Brazilian Portuguese messages
 */
export const ptBR: TMessages = {
  viewTabs: "Abas",
  viewClosed: "Fechadas",
  viewActivity: "Atividade",
  settings: "Configurações",
  loadFailed: "O Tab Time não conseguiu ler suas abas. Tente abrir a janela de novo.",

  duration: (value, unit) => `${value}${UNITS[unit]}`,
  ago: duration => `há ${duration}`,
  today: time => `hoje às ${time}`,
  yesterday: time => `ontem às ${time}`,
  onDay: (day, time) => `${day} às ${time}`,

  searchPlaceholder: count => plural(L, count, { one: "Pesquisar em # aba", other: "Pesquisar em # abas" }),
  searchLabel: "Pesquisar abas",
  sortLabel: "Ordenar abas",
  sortRecent: "Visitadas recentemente",
  sortOldest: "Mais antigas primeiro",
  sortNewest: "Mais recentes primeiro",
  sortVisits: "Mais visitadas",
  noMatch: query => `Nenhuma aba corresponde a “${query}”.`,
  noTabs: "Nenhuma aba aberta.",
  openTabs: "Abas abertas",
  newTab: "Nova aba",
  tagCurrent: "Atual",
  tagPinned: "Fixada",
  tagPlaying: "Tocando",
  closeTab: "Fechar aba",
  closeTabNamed: title => `Fechar ${title}`,
  hints: [
    { key: "Clique", text: "para alternar" },
    { key: "Clique do meio", text: "para fechar" },
    { key: "/", text: "para pesquisar" },
    { key: "↑ ↓", text: "para navegar" },
  ],

  currentTab: "Aba atual",
  hoveredTab: "Aba destacada",
  openFor: "Aberta há",
  openForAtLeast: "Aberta há pelo menos",
  opened: moment => `Aberta ${moment}`,
  openedBefore: moment => `Aberta no mais tardar ${moment}`,
  notVisited: "Ainda não visitada",
  visited: count => plural(L, count, { one: "Visitada uma vez", other: "Visitada # vezes" }),
  visitedLast: (count, moment) => plural(L, count, { one: `Visitada uma vez, ${moment}`, other: `Visitada # vezes, a última ${moment}` }),
  rank: (rank, count) => {
    if (count <= 1) {
      return { rank: "Única aba", among: "aberta" };
    }

    const among = plural(L, count, { other: "de # abas" });

    if (rank === 1) {
      return { rank: "A mais antiga", among };
    }

    if (rank === count) {
      return { rank: "A mais recente", among };
    }

    return { rank: `${rank}ª mais antiga`, among };
  },

  closedNamed: title => `“${title}” fechada`,
  undo: "Desfazer",
  undoFailed: "Não foi possível reabrir a aba.",

  closedTitle: "Fechadas recentemente",
  closedEmpty: "As abas e janelas que você fechar aparecerão aqui.",
  closedFailed: "Não foi possível carregar as abas fechadas recentemente.",
  closedWindow: count => plural(L, count, { one: "Janela com # aba", other: "Janela com # abas" }),
  closedWasOpen: duration => `Ficou aberta ${duration}`,
  reopen: "Clique para reabrir",

  statOpenTabs: "Abas abertas",
  statWindows: count => plural(L, count, { one: "em # janela", other: "em # janelas" }),
  statOldest: "Mais antiga",
  statOldestHint: "aberta há mais tempo",
  statMedian: "Idade mediana",
  statMedianHint: "metade é mais nova",
  activityTitle: "Atividade no último ano",
  totalVisits: "Visitas às abas",
  totalOpened: "Sites abertos",
  totalDays: "Dias ativos",
  heatmapLabel: (visits, opened, days) =>
    `Atividade no último ano: ${formatNumber(L, visits)} visitas às abas e ${formatNumber(L, opened)} sites abertos em ${formatNumber(L, days)} dias ativos`,
  heatmapHint: "Passe o mouse sobre um dia para ver a atividade",
  heatmapEmpty: "Sua atividade aparecerá aqui conforme você navega.",
  less: "Menos",
  more: "Mais",
  noActivity: "Nenhuma atividade",
  dayActivity: (visits, opened) =>
    `${plural(L, visits, { one: "# visita às abas", other: "# visitas às abas" })}, ${plural(L, opened, { one: "# site aberto", other: "# sites abertos" })}`,
  sitesTitle: "Sites",
  rankVisits: "Mais visitados",
  rankOpened: "Mais abertos",
  noSites: "Nenhum site ainda.",
  siteVisits: count => plural(L, count, { one: "# visita às abas", other: "# visitas às abas" }),
  siteOpened: count => plural(L, count, { one: "Aberto uma vez", other: "Aberto # vezes" }),
  showSite: (count, host) => `${count}. Clique para ver ${host} no mapa`,
  showAllSites: count => `${count}. Clique para ver todos os sites de novo`,
  privacyNote: sites => plural(L, sites, { one: "Tudo fica neste dispositivo. # site registrado.", other: "Tudo fica neste dispositivo. # sites registrados." }),
  clearActivity: "Limpar atividade",
  clearConfirm: "Clique de novo para limpar",

  appearance: "Aparência",
  theme: "Tema",
  themeLight: "Claro",
  themeDark: "Escuro",
  themeSystem: "Sistema",
  language: "Idioma",
  languageSystem: name => `Sistema (${name})`,
  about: "Sobre",
  description: "O histórico e as estatísticas das abas do seu navegador.",
  version: version => `Versão ${version}`,
  linkDonate: "Doar",
  linkSource: "Código-fonte",
  linkIssue: "Relatar um problema",
  linkPrivacy: "Política de privacidade",
  linkLicense: "Licença MIT",
  madeBy: author => `Feito por ${author}`,
  translationsNote: "As traduções além do inglês foram feitas com ajuda de máquina. Encontrou um erro? Relate um problema.",
};
