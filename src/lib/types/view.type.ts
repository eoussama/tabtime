import type { TNullable } from "@eoussama/core";

import type { TDays, TSite } from "./activity.type.ts";



/**
 * @description
 * An open tab, as shown in the popup
 */
export type TTabView = {
  id: number;
  windowId: number;
  title: string;
  url: string;
  host: TNullable<string>;
  favicon: TNullable<string>;
  pinned: boolean;
  audible: boolean;
  active: boolean;
  openedAt: number;
  estimated: boolean;
  visits: number;
  lastVisitedAt: TNullable<number>;
};

/**
 * @description
 * Everything the popup shows, loaded in one go
 */
export type TSnapshot = {
  tabs: Array<TTabView>;
  currentTabId: TNullable<number>;
  activity: TDays;
  sites: Array<TSite>;
};

/**
 * @description
 * Order of the tab list
 */
export type TSortMode = "oldest" | "newest" | "recent" | "visits";

/**
 * @description
 * Popup screen
 */
export type TPopupView = "tabs" | "closed" | "activity" | "settings";

/**
 * @description
 * Site ranking
 */
export type TRanking = "visits" | "opened";

/**
 * @description
 * A tab in the recently closed list
 */
export type TClosedTab = {
  title: string;
  url: string;
  host: TNullable<string>;
  favicon: TNullable<string>;
};

/**
 * @description
 * A recently closed tab or window
 */
export type TClosedView
  = | {
    kind: "tab";
    sessionId: string;
    closedAt: number;
    tab: TClosedTab;

    /**
     * @description
     * How long the tab was open, when Tab Time tracked it
     */
    openFor: TNullable<number>;
  }
  | {
    kind: "window";
    sessionId: string;
    closedAt: number;
    tabs: Array<TClosedTab>;
  };
