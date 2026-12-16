import { defineBackground } from "wxt/utils/define-background";

import { forgetSettings, watchSettings } from "@/lib/services/settings.service";
import { startSleep } from "@/lib/services/sleep.service";
import { startTracker } from "@/lib/services/tracker.service";



export default defineBackground(() => {
  // First, so every other listener reads the new settings.
  watchSettings(forgetSettings);
  startTracker();
  startSleep();
});
