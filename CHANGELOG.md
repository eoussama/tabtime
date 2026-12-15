# Changelog

## 0.1.0

First release.

### Features

- Tab ages: how long each open tab has been open, updated live, with ages colored by how old a tab is.
- Tab card: the age of the current tab, when it was opened, how often and when it was last visited, and how it ranks among open tabs. Hovering a tab in the list shows its stats instead.
- Search across open tabs by title or URL, with keyboard navigation.
- Click or right-click a tab to switch to it, and middle-click to close it. Press <kbd>/</kbd> to jump to the search.
- Sorting by recently visited (the default), oldest, newest and most visited.
- Activity heatmap of the last year, with its total tab visits, sites opened and active days, for all sites or a single one.
- Most visited and most opened sites.
- Restored tabs keep their age across browser restarts, matched by address and position.
- Tabs open before the extension was installed get an age estimated from when they were last used, marked as "at least".
- Clear the activity history from the popup. History older than a year is pruned automatically.
- Recently closed tabs and windows, which can be reopened; reopened tabs get their age back.
- Undo closing a tab from the toast that follows.
- Settings, in the popup and in the browser's extension options: light, dark or system theme, and the language.
- Seven languages: English, French, Arabic (right to left), Spanish, German, Italian and Brazilian Portuguese, following the browser's language by default. The name and description in the browser are translated too.
- About section with the version, links to the source, issues, privacy policy and license, and a donation link.
- Support for Microsoft Edge, Google Chrome and Mozilla Firefox.

### Internal

- Built with WXT and Svelte 5, using `@eoussama/core`.
- UI built from shadcn-svelte components, on Tailwind CSS 4 and Bits UI, with light and dark themes that follow the system.
- Lint with `@eoussama/dx` and type check with `svelte-check`.
- Unit tests with Vitest and WXT's fake browser, at 100% coverage, and end-to-end tests with Playwright against the built extension.
- CI type checks, lints, runs both test suites and packages the extension for every browser.
