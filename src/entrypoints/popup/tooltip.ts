import { Tooltip } from "bits-ui";



/**
 * @description
 * One tooltip shared by the whole popup. Triggers pass their text as the payload,
 * so every tooltip looks the same, and a long tab list does not create a tooltip per row.
 */
export const tooltip = Tooltip.createTether<string>();
