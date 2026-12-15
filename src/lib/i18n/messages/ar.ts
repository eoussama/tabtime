import type { TDurationUnit } from "../format.ts";
import type { TMessages } from "./en.ts";

import { formatNumber, plural } from "../format.ts";



const L = "ar";
const UNITS: Record<TDurationUnit, string> = { s: "ث", m: "د", h: "س", d: "ي", y: "سنة" };

/**
 * @description
 * Arabic messages. Arabic has six plural forms: zero, one, two, few, many and other.
 */
export const ar: TMessages = {
  viewTabs: "التبويبات",
  viewClosed: "المغلقة",
  viewActivity: "النشاط",
  settings: "الإعدادات",
  loadFailed: "تعذّر على Tab Time قراءة التبويبات. حاول فتح النافذة من جديد.",

  duration: (value, unit) => `${value} ${UNITS[unit]}`,
  ago: duration => `منذ ${duration}`,
  today: time => `اليوم في ${time}`,
  yesterday: time => `أمس في ${time}`,
  onDay: (day, time) => `${day} في ${time}`,

  searchPlaceholder: count => plural(L, count, {
    one: "البحث في تبويب واحد",
    two: "البحث في تبويبين",
    few: "البحث في # تبويبات",
    many: "البحث في # تبويبًا",
    other: "البحث في # تبويب",
  }),
  searchLabel: "البحث في التبويبات",
  sortLabel: "ترتيب التبويبات",
  sortRecent: "الأحدث زيارة",
  sortOldest: "الأقدم أولًا",
  sortNewest: "الأحدث أولًا",
  sortVisits: "الأكثر زيارة",
  noMatch: query => `لا توجد تبويبات تطابق «${query}».`,
  noTabs: "لا توجد تبويبات مفتوحة.",
  openTabs: "التبويبات المفتوحة",
  newTab: "تبويب جديد",
  tagCurrent: "الحالي",
  tagPinned: "مثبّت",
  tagPlaying: "قيد التشغيل",
  closeTab: "إغلاق التبويب",
  closeTabNamed: title => `إغلاق ${title}`,
  hints: [
    { key: "نقرة", text: "للتبديل" },
    { key: "نقرة وسطى", text: "للإغلاق" },
    { key: "/", text: "للبحث" },
    { key: "↑ ↓", text: "للتنقل" },
  ],

  currentTab: "التبويب الحالي",
  hoveredTab: "التبويب المحدد",
  openFor: "مفتوح منذ",
  openForAtLeast: "مفتوح منذ ما لا يقل عن",
  opened: moment => `فُتح ${moment}`,
  openedBefore: moment => `فُتح قبل ${moment}`,
  notVisited: "لم تتم زيارته بعد",
  visited: count => plural(L, count, {
    one: "تمت زيارته مرة واحدة",
    two: "تمت زيارته مرتين",
    few: "تمت زيارته # مرات",
    other: "تمت زيارته # مرة",
  }),
  visitedLast: (count, moment) => `${plural(L, count, {
    one: "تمت زيارته مرة واحدة",
    two: "تمت زيارته مرتين",
    few: "تمت زيارته # مرات",
    other: "تمت زيارته # مرة",
  })}، آخرها ${moment}`,
  rank: (rank, count) => {
    if (count <= 1) {
      return { rank: "التبويب الوحيد", among: "المفتوح" };
    }

    const among = plural(L, count, {
      two: "من أصل تبويبين",
      few: "من أصل # تبويبات",
      many: "من أصل # تبويبًا",
      other: "من أصل # تبويب",
    });

    if (rank === 1) {
      return { rank: "الأقدم", among };
    }

    if (rank === count) {
      return { rank: "الأحدث", among };
    }

    return { rank: `الأقدم رقم ${formatNumber(L, rank)}`, among };
  },

  closedNamed: title => `تم إغلاق «${title}»`,
  undo: "تراجع",
  undoFailed: "تعذّرت إعادة فتح التبويب.",

  closedTitle: "المغلقة مؤخرًا",
  closedEmpty: "ستظهر هنا التبويبات والنوافذ التي تغلقها.",
  closedFailed: "تعذّر تحميل التبويبات المغلقة مؤخرًا.",
  closedWindow: count => plural(L, count, {
    one: "نافذة بها تبويب واحد",
    two: "نافذة بها تبويبان",
    few: "نافذة بها # تبويبات",
    many: "نافذة بها # تبويبًا",
    other: "نافذة بها # تبويب",
  }),
  closedWasOpen: duration => `ظل مفتوحًا ${duration}`,
  reopen: "انقر لإعادة الفتح",

  statOpenTabs: "التبويبات المفتوحة",
  statWindows: count => plural(L, count, {
    one: "في نافذة واحدة",
    two: "في نافذتين",
    few: "في # نوافذ",
    other: "في # نافذة",
  }),
  statOldest: "الأقدم",
  statOldestHint: "مفتوح لأطول مدة",
  statMedian: "العمر الوسيط",
  statMedianHint: "نصفها أحدث",
  activityTitle: "النشاط خلال العام الماضي",
  totalVisits: "زيارات التبويبات",
  totalOpened: "المواقع المفتوحة",
  totalDays: "الأيام النشطة",
  heatmapLabel: (visits, opened, days) =>
    `النشاط خلال العام الماضي: ${formatNumber(L, visits)} زيارة للتبويبات و${formatNumber(L, opened)} موقعًا مفتوحًا خلال ${formatNumber(L, days)} يومًا نشطًا`,
  heatmapHint: "مرّر فوق يوم لرؤية نشاطه",
  heatmapEmpty: "سيظهر نشاطك هنا أثناء التصفح.",
  less: "أقل",
  more: "أكثر",
  noActivity: "لا يوجد نشاط",
  dayActivity: (visits, opened) => `${plural(L, visits, {
    zero: "لا زيارات",
    one: "زيارة واحدة",
    two: "زيارتان",
    few: "# زيارات",
    other: "# زيارة",
  })}، ${plural(L, opened, {
    zero: "لا مواقع مفتوحة",
    one: "موقع واحد مفتوح",
    two: "موقعان مفتوحان",
    few: "# مواقع مفتوحة",
    many: "# موقعًا مفتوحًا",
    other: "# موقع مفتوح",
  })}`,
  sitesTitle: "المواقع",
  rankVisits: "الأكثر زيارة",
  rankOpened: "الأكثر فتحًا",
  noSites: "لا توجد مواقع بعد.",
  siteVisits: count => plural(L, count, {
    zero: "لا زيارات",
    one: "زيارة واحدة",
    two: "زيارتان",
    few: "# زيارات",
    other: "# زيارة",
  }),
  siteOpened: count => plural(L, count, {
    one: "فُتح مرة واحدة",
    two: "فُتح مرتين",
    few: "فُتح # مرات",
    other: "فُتح # مرة",
  }),
  showSite: (count, host) => `${count}. انقر لعرض ${host} في الخريطة`,
  showAllSites: count => `${count}. انقر لعرض كل المواقع مجددًا`,
  privacyNote: sites => `كل شيء يبقى على هذا الجهاز. ${plural(L, sites, {
    zero: "لا مواقع متتبَّعة.",
    one: "موقع واحد متتبَّع.",
    two: "موقعان متتبَّعان.",
    few: "# مواقع متتبَّعة.",
    many: "# موقعًا متتبَّعًا.",
    other: "# موقع متتبَّع.",
  })}`,
  clearActivity: "مسح النشاط",
  clearConfirm: "انقر مجددًا للمسح",

  appearance: "المظهر",
  theme: "السمة",
  themeLight: "فاتح",
  themeDark: "داكن",
  themeSystem: "النظام",
  language: "اللغة",
  languageSystem: name => `النظام (${name})`,
  about: "حول",
  description: "سجل تبويبات متصفحك وإحصاءاتها.",
  version: version => `الإصدار ${version}`,
  linkDonate: "تبرّع",
  linkSource: "الشيفرة المصدرية",
  linkIssue: "الإبلاغ عن مشكلة",
  linkPrivacy: "سياسة الخصوصية",
  linkLicense: "ترخيص MIT",
  madeBy: author => `من إنشاء ${author}`,
  translationsNote: "تُرجمت اللغات غير الإنجليزية بمساعدة آلية. هل وجدت خطأ؟ أبلغ عن مشكلة.",
};
