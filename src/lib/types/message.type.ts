import type { TTabRecord } from "./tab.type.ts";



/**
 * @description
 * A tab closed in bulk, with what is needed to open it again where it was, at its age
 */
export type TReopenTab = {
  url: string;
  windowId: number;
  index: number;
  pinned: boolean;
  record: Pick<TTabRecord, "openedAt" | "estimated" | "visits" | "lastVisitedAt">;
};

/**
 * @description
 * Message sent from the popup to the background
 */
export type TMessage
  = | { type: "clear-activity" }
    | { type: "restore-session"; sessionId: string }
    | { type: "reopen-tabs"; tabs: Array<TReopenTab> }
    | { type: "keep"; tabId: number; kept: boolean }
    | { type: "import-data"; data: unknown };

/**
 * @description
 * Response sent back by the background
 */
export type TMessageResponse = {
  ok: boolean;
};
