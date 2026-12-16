import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";



export default defineConfig({
  srcDir: "src",
  modules: ["@wxt-dev/module-svelte"],
  imports: false,
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: ({ browser }) => ({
    name: "__MSG_extName__",
    short_name: "__MSG_extName__",
    description: "__MSG_extDescription__",
    default_locale: "en",
    homepage_url: "https://github.com/eoussama/tabtime",
    permissions: ["tabs", "storage", "sessions", "alarms", "idle", "notifications"],
    action: {
      default_title: "TabTime",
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
      },
    }),
  }),
  zip: {
    includeSources: ["src", "public", "assets", "package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", "tsconfig.json", "components.json", "wxt.config.ts", "README.md", "LICENSE"],
  },
});
