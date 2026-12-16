import { defineBackground } from "wxt/utils/define-background";

import { startCommands } from "@/lib/services/commands.service";
import { startFocus } from "@/lib/services/focus.service";
import { startLimits } from "@/lib/services/limits.service";
import { forgetSettings, watchSettings } from "@/lib/services/settings.service";
import { startSleep } from "@/lib/services/sleep.service";
import { startToolbar } from "@/lib/services/toolbar.service";
import { startTracker } from "@/lib/services/tracker.service";



export default defineBackground(() => {
  // First, so every other listener reads the new settings.
  watchSettings(forgetSettings);
  startTracker();
  startSleep();
  startFocus();
  startToolbar();
  startLimits();
  startCommands();
});
