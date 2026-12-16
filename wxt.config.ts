import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";



export default defineConfig({
  srcDir: "src",
  modules: ["@wxt-dev/module-svelte"],
  imports: false,
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: ({ browser, manifestVersion }) => ({
    name: "__MSG_extName__",
    short_name: "__MSG_extName__",
    description: "__MSG_extDescription__",
    default_locale: "en",
    homepage_url: "https://github.com/eoussama/tabtime",
    // Chromium caps extension storage at 10 MB, which a year of timelines can pass. Firefox has no such cap.
    permissions: ["tabs", "storage", "sessions", "alarms", "idle", "notifications", ...(browser === "firefox" ? [] : ["unlimitedStorage"])],
    action: {
      default_title: "TabTime",
    },
    commands: {
      // Manifest V2, which Firefox builds use, names the popup shortcut after the browser action.
      [manifestVersion === 2 ? "_execute_browser_action" : "_execute_action"]: {
        suggested_key: { default: "Alt+Shift+Y" },
      },
      "previous-tab": {
        suggested_key: { default: "Alt+Q" },
        description: "__MSG_cmdPreviousTab__",
      },
    },
    ...(browser === "firefox" && {
      browser_specific_settings: {
        gecko: {
          id: "tabtime@ouss.es",
          // The first release that reads data_collection_permissions.
          strict_min_version: "140.0",
          data_collection_permissions: {
            required: ["none"],
          },
        },
        // Firefox for Android reads it from 142, so it needs its own minimum.
        gecko_android: {
          strict_min_version: "142.0",
        },
      },
    }),
  }),
  zip: {
    includeSources: ["src", "public", "assets", "package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", "tsconfig.json", "components.json", "wxt.config.ts", "README.md", "LICENSE"],
  },
});
