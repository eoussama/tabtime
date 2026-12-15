/**
 * @description
 * Message sent from the popup to the background
 */
export type TMessage
  = | { type: "clear-activity" }
    | { type: "restore-session"; sessionId: string };

/**
 * @description
 * Response sent back by the background
 */
export type TMessageResponse = {
  ok: boolean;
};
