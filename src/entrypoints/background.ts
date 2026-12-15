import { defineBackground } from "wxt/utils/define-background";

import { startTracker } from "@/lib/services/tracker.service";



export default defineBackground(() => {
  startTracker();
});
