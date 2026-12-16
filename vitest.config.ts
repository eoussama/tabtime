import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vitest/config";
import { WxtVitest } from "wxt/testing/vitest-plugin";



export default defineConfig({
  plugins: [
    // Mocks the extension API with an in-memory fake browser and applies the WXT config.
    WxtVitest(),
    // Compiles the runes in .svelte.ts modules and the .svelte files of UI libraries.
    svelte(),
  ],
  // Load the browser builds of Svelte and its libraries, as the extension does.
  resolve: { conditions: ["browser"] },
  test: {
    environment: "happy-dom",
    include: ["test/unit/**/*.test.ts"],
    setupFiles: ["test/unit/setup.ts"],
    // The first import of the interface libraries can be slow when several test processes start at once, as in mutation testing.
    testTimeout: 30_000,
    restoreMocks: true,
    unstubGlobals: true,
    server: {
      deps: {
        inline: ["bits-ui", "svelte-toolbelt", "runed"],
      },
    },
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: [
        // Vendored shadcn-svelte components; the end-to-end tests exercise them.
        "src/lib/components/**",
        // Type declarations only.
        "src/lib/types/**",
        // Entry points that only mount the interface; the end-to-end tests run them.
        "src/entrypoints/**/main.ts",
      ],
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100,
      },
    },
  },
});
