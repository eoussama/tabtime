<p align="center">
  <img width="100" src="./assets/logo.png" alt="TabTime logo">
</p>

<h1 align="center">TabTime</h1>
<p align="center">Your browser tabs' history and analytics.</p>

<p align="center">
    <a href="https://github.com/eoussama/tabtime/blob/main/LICENSE" target="_blank"><img alt="License" src="https://img.shields.io/github/license/eoussama/tabtime" /></a>
    <a href="https://github.com/eoussama/tabtime/actions/workflows/ci.yml" target="_blank"><img alt="CI status" src="https://github.com/eoussama/tabtime/actions/workflows/ci.yml/badge.svg" /></a>
    <img alt="Latest tag" src="https://img.shields.io/github/v/tag/eoussama/tabtime" />
    <img alt="Code size" src="https://img.shields.io/github/languages/code-size/eoussama/tabtime" />
</p>

## Description

**TabTime** is a browser extension for Microsoft Edge, Google Chrome and Mozilla Firefox that tells you how long each of your tabs has been open, and how long you actually spend on each site. It lets you search, filter and tidy your tabs, shows your browsing as a heatmap and a timeline of each day, and can remind you of a tab or warn you when a site takes too much of your day. Everything stays on your device.

## Features

### Tabs

- **Tab ages**: see how long every open tab has been open, updated live, with the oldest ones highlighted.
- **Tab card**: the popup leads with the tab you are on: its age, when it was opened, its visits, how it ranks among the others, and the time spent on its site today. Hover a tab in the list, or move to it with the arrow keys, to see its details instead.
- **Search and filters**: find tabs by title or address as you type, and narrow the list to tabs you haven't visited for a while, duplicates, kept, pinned, playing, sleeping or with a reminder. Each filter shows its count, and empty ones stay out of the way.
- **Sorting**: recently visited (the default), oldest first, newest first or most visited.
- **Tidy up in one go**: close every tab you haven't visited for a while, or every extra copy of a page, in one click. Kept, pinned and current tabs, and tabs playing sound, are never closed this way, and Undo reopens the rest where they were, at their age.
- **Keep a tab open**: kept tabs can't be closed from TabTime, are skipped when tidying up or putting tabs to sleep, and are kept from being unloaded by the browser.
- **Sleep**: put a tab to sleep from its menu, or have tabs you haven't visited for a while put to sleep for you, to free memory.
- **Recently closed**: search and reopen tabs and windows you closed. Reopened tabs get their age back, and so do the tabs of a window reopened within 10 minutes.
- **Undo**: closing a tab from the popup shows a toast to bring it right back.
- **Survives restarts**: tabs restored after a browser restart keep their age.

### Time

- **Time on sites**: TabTime counts the time each website is actually in front of you, pausing when you step away. Tabs playing sound can keep counting.
- **Daily time limits**: give a site a daily limit from a tab's menu. When you reach it, a notification says so once a day, the toolbar button turns amber, and the tab card shows your time against the limit.
- **Reminders**: ask to be reminded of a tab in a few minutes or hours. The notification takes you back to it.
- **Toolbar button**: its tooltip tells the current tab's age, when it was opened, its visits and your time on its site today. The number on it shows the tab's age, your time on the site today or your open tab count, and can warn you when too many tabs are open.

### Activity

- **Heatmap**: your opens, visits and time on sites, one tile per day, twenty weeks at a time and back through the year. Select a site to see its own heatmap.
- **Day details**: click a day to see its time on sites, its visits, a timeline of the day colored by site, and each site's share.
- **This week**: time, visits and opens next to last week, with your top site and busiest day.
- **When you browse**: your time on sites by weekday and hour.
- **Open tabs per day**: the most tabs you had open each day over the last month.
- **Top sites**: ranked by time, visits or opens.

### Everything else

- **Settings**: theme, language, week start, when a tab counts as not visited, sleep, when time stops counting, how long timelines are kept, the toolbar number, the open tab warning, notifications and daily limits. Open them from the gear in the popup or as a full page from the browser's extension options.
- **Seven languages**: English, French, Arabic, Spanish, German, Italian and Brazilian Portuguese, following the browser's language by default.
- **Backups**: save your history and settings to a file and restore them, or export each site's days as a spreadsheet.
- **Private by design**: your data never leaves your device, there are no accounts, and private windows are never tracked.

### Mouse and keyboard

| Mouse        | Action                                      |
| ------------ | ------------------------------------------- |
| Click        | Switch to the tab                           |
| Right-click  | Switch to the tab, like a click             |
| Middle-click | Close the tab                               |

| Key                                       | Action                                         |
| ----------------------------------------- | ---------------------------------------------- |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>Y</kbd> | Open TabTime, anywhere in the browser    |
| <kbd>Alt</kbd> + <kbd>Q</kbd>             | Switch to the tab you used before this one     |
| <kbd>↑</kbd> / <kbd>↓</kbd>               | Move through the list                          |
| <kbd>Page Up</kbd> / <kbd>Page Down</kbd> | Move faster                                    |
| <kbd>Enter</kbd>                          | Switch to the selected tab, or reopen the selected closed one |
| <kbd>Shift</kbd> + <kbd>Delete</kbd>      | Close the selected tab                         |
| <kbd>/</kbd>                              | Focus the search, from any view                |
| <kbd>Esc</kbd>                            | Clear the search                               |
| <kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> | Move between days in the heatmap      |

Browsers let you change the two shortcuts that work anywhere; the settings show them and open the browser's page for it.

## How ages and time are measured

Browsers do not tell extensions when a tab was opened, so TabTime records it the moment a tab is created.

- Tabs that were already open when TabTime was installed are dated from the last time you used them, which is the earliest TabTime can be sure of. Their ages are marked with a `+`, meaning "at least".
- When the browser restarts, tabs get new identities. TabTime matches restored tabs back to their records by address and position, so their age carries over.
- An **open** is counted when a site loads in a tab, either in a new tab or by navigating from another site. A **visit** is counted when you switch to a tab.
- **Time on a site** counts while its tab is the active tab of the focused browser window and you are using the computer. It stops after a few minutes without mouse or keyboard, unless the tab plays sound, and it never counts private windows or pages that aren't websites.

## Privacy

TabTime only reads your tabs to measure how long they have been open and how long you spend on sites. All data is kept in the extension's local storage on your device, and none of it is sent anywhere. See the [privacy policy](PRIVACY.md) for details.

The **Clear activity** button in the Activity view deletes the history. Removing the extension deletes everything.

## Support

TabTime is free and open source. If you find it useful, you can [support its development](https://to.ouss.es/tip).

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
