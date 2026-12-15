<p align="center">
  <img width="100" src="./assets/logo.png" alt="Tab Time logo">
</p>

<h1 align="center">Tab Time</h1>
<p align="center">Your browser tabs' history and analytics.</p>

<p align="center">
    <a href="https://github.com/eoussama/tabtime/blob/main/LICENSE" target="_blank"><img alt="License" src="https://img.shields.io/github/license/eoussama/tabtime" /></a>
    <a href="https://github.com/eoussama/tabtime/actions/workflows/ci.yml" target="_blank"><img alt="CI status" src="https://github.com/eoussama/tabtime/actions/workflows/ci.yml/badge.svg" /></a>
    <img alt="Latest tag" src="https://img.shields.io/github/v/tag/eoussama/tabtime" />
    <img alt="Code size" src="https://img.shields.io/github/languages/code-size/eoussama/tabtime" />
</p>

## Description

**Tab Time** is a browser extension for Microsoft Edge, Google Chrome and Mozilla Firefox that tells you how long each of your tabs has been open. It lets you search across them in a keystroke and shows your browsing activity as a year-long heatmap. Everything stays on your device.

## Features

- **Tab ages**: see how long every open tab has been open, updated live, with the oldest ones highlighted.
- **Tab card**: the popup leads with the age of the tab you are on and how it ranks among the others. Hover a tab in the list, or move to it with the arrow keys, to see its stats instead.
- **Search**: filter tabs by title or URL as you type, then jump to one with <kbd>Enter</kbd>.
- **Sorting**: recently visited (the default), oldest first, newest first or most visited.
- **Activity heatmap**: a year of opens and visits, one tile per day. Select a site to see its own heatmap.
- **Top sites**: your most visited and most opened sites.
- **Recently closed**: reopen tabs and windows you closed. Reopened tabs get their age back, and so do the tabs of a window reopened within 10 minutes.
- **Undo**: closing a tab from the popup shows a toast to bring it right back.
- **Survives restarts**: tabs restored after a browser restart keep their age.
- **Settings**: light, dark or system theme, and seven languages: English, French, Arabic, Spanish, German, Italian and Brazilian Portuguese. The language follows the browser's by default. Open them from the gear in the popup or from the browser's extension options.
- **Private by design**: your data never leaves your device, there are no accounts, and private windows are never tracked.

### Mouse and keyboard

| Mouse        | Action                                      |
| ------------ | ------------------------------------------- |
| Click        | Switch to the tab                           |
| Right-click  | Switch to the tab, like a click             |
| Middle-click | Close the tab                               |

| Key                                       | Action                                         |
| ----------------------------------------- | ---------------------------------------------- |
| <kbd>↑</kbd> / <kbd>↓</kbd>               | Move through the tab list                      |
| <kbd>Page Up</kbd> / <kbd>Page Down</kbd> | Move faster                                    |
| <kbd>Enter</kbd>                          | Switch to the selected tab                     |
| <kbd>Shift</kbd> + <kbd>Delete</kbd>      | Close the selected tab                         |
| <kbd>/</kbd>                              | Focus the search, from either view             |
| <kbd>Esc</kbd>                            | Clear the search                               |

## How ages are measured

Browsers do not tell extensions when a tab was opened, so Tab Time records it the moment a tab is created.

- Tabs that were already open when Tab Time was installed are dated from the last time you used them, which is the earliest Tab Time can be sure of. Their ages are marked with a `+`, meaning "at least".
- When the browser restarts, tabs get new identities. Tab Time matches restored tabs back to their records by address and position, so their age carries over.
- An **open** is counted when a site loads in a tab, either in a new tab or by navigating from another site. A **visit** is counted when you switch to a tab.

## Privacy

Tab Time only reads your tabs to measure how long they have been open. All data is kept in the extension's local storage on your device, and none of it is sent anywhere. See the [privacy policy](PRIVACY.md) for details.

The **Clear activity** button in the Activity view deletes the visit history. Removing the extension deletes everything.

## Support

Tab Time is free and open source. If you find it useful, you can [support its development](https://to.ouss.es/tip).

## Installation

Store listings are coming soon. In the meantime, you can build the extension and load it unpacked:

```bash
git clone https://github.com/eoussama/tabtime.git
cd tabtime
pnpm install
pnpm build:all
```

Then load the folder that matches your browser:

| Browser         | Folder                 | How to load                                                                                                   |
| --------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------- |
| Microsoft Edge  | `.output/edge-mv3`     | Open `edge://extensions`, turn on **Developer mode**, select **Load unpacked**                                |
| Google Chrome   | `.output/chrome-mv3`   | Open `chrome://extensions`, turn on **Developer mode**, select **Load unpacked**                              |
| Mozilla Firefox | `.output/firefox-mv2`  | Open `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on**, pick the folder's `manifest.json` |

## Development

Requires Node.js 24 and pnpm 12.

```bash
pnpm install
pnpm dev:edge       # Open Edge with the extension loaded and hot reload
```

### Scripts

| Script                                         | Description                                                      |
| ---------------------------------------------- | ---------------------------------------------------------------- |
| `pnpm dev` / `dev:edge` / `dev:firefox`        | Start a browser with the extension loaded, reloading on changes  |
| `pnpm build` / `build:edge` / `build:firefox`  | Build the extension for one browser into `.output/`              |
| `pnpm build:all`                               | Build for every browser                                          |
| `pnpm zip` / `zip:edge` / `zip:firefox` / `zip:all` | Package the extension for store submission                  |
| `pnpm typecheck`                               | Type check the TypeScript and Svelte sources                     |
| `pnpm lint` / `pnpm fix`                       | Lint the codebase with [`@eoussama/dx`](https://github.com/eoussama/dx), or fix it |
| `pnpm test` / `pnpm test:coverage`             | Run the unit tests, or with the coverage report (100% required)  |
| `pnpm test:e2e`                                | Run the end-to-end tests against the built extension             |
| `pnpm check`                                   | Run all of the above, as CI does                                 |

Built with [WXT](https://wxt.dev), [Svelte](https://svelte.dev), [Tailwind CSS](https://tailwindcss.com), [`@eoussama/core`](https://github.com/eoussama/core), and UI components from [shadcn-svelte](https://www.shadcn-svelte.com) on top of [Bits UI](https://bits-ui.com). For contributing guidelines, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
