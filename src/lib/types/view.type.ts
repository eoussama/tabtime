import type { TNullable } from "@eoussama/core";
import type { MAIN_VIEWS, RANKINGS, SORT_MODES } from "../constants/ui.constant.ts";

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
  openedAt: number;
  estimated: boolean;
  visits: number;
  lastVisitedAt: TNullable<number>;
};

/**
 * @description
 * The open tabs, loaded when the popup opens
 */
export type TSnapshot = {
  tabs: Array<TTabView>;
  currentTabId: TNullable<number>;
};

/**
 * @description
 * The activity history and the sites, loaded by the Activity view
 */
export type TActivityData = {
  activity: TDays;
  sites: Array<TSite>;
};

/**
 * @description
 * Order of the tab list
 */
export type TSortMode = (typeof SORT_MODES)[number];

/**
 * @description
 * Popup screen
 */
export type TPopupView = (typeof MAIN_VIEWS)[number] | "settings";

/**
 * @description
 * Site ranking
 */
export type TRanking = (typeof RANKINGS)[number];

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
