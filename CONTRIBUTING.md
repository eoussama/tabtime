# Contributing to TabTime

Thank you for your interest in contributing to **TabTime**! We appreciate your help in making the project better.

Before you start contributing, please take a moment to review this guide, which outlines the process for contributing and the community guidelines we follow.

## Code of Conduct

We have a [Code of Conduct](CODE_OF_CONDUCT.md) that we expect all contributors to adhere to. Please read it and make sure you understand and follow it in all your interactions within our project.

## Getting Started

- If you are new to our project, please review our [README](README.md) for an overview of the project and how to get started.

- Check our [Issues](https://github.com/eoussama/tabtime/issues) to find tasks that need assistance or to report any bugs or feature requests.

- For security vulnerabilities, do **not** open an issue. Follow the [Security Policy](SECURITY.md) instead.

## Development Setup

You need Node.js 24 and pnpm 12.

```bash
pnpm install        # also generates the WXT types
pnpm dev:edge       # or pnpm dev for Chrome, pnpm dev:firefox for Firefox
```

The dev command opens a browser with the extension loaded and reloads it when you save.

### Project Structure

```text
src/
├─ entrypoints/
│  ├─ background.ts       Starts the background services
│  ├─ popup/              The popup, in Svelte
│  └─ options/            The full settings page, reusing the popup's settings
└─ lib/
   ├─ components/ui/      UI components from shadcn-svelte
   ├─ constants/          Shared constants
   ├─ helpers/            Pure functions, covered by unit tests
   ├─ i18n/               Languages and their messages
   ├─ services/           Code that talks to the browser APIs: the tab tracker, time on sites,
   │                      the toolbar button, limits and reminders, sleep, shortcuts and backups
   ├─ state/              Settings as the popup and the options page see them
   ├─ styles/             The theme
   ├─ types/              Shared types
   └─ utils.ts            The cn helper the UI components use
test/unit/                Unit tests, run with Vitest
test/e2e/                 End-to-end tests, run with Playwright
public/icon/              Extension icons
public/_locales/          The extension's name and description in each language
assets/                   Logo sources
```

### Guidelines

- **Keep it fast.** The popup reads storage directly and renders in one pass. Avoid round trips to the background, network requests and heavy dependencies.
- **Keep logic pure.** Put decisions in `src/lib/helpers/` and keep `src/lib/services/` as thin wrappers around browser APIs, so the logic can be tested without a browser.
- **Serialize storage writes.** The background reads, changes and writes storage in a single queue, `run()` in `src/lib/services/background.service.ts`. New background handlers must go through it.
- **Read settings from storage.** Settings live in extension storage so the background can read them; the background reads them through `getSettings()`, which keeps them until they change.
- **Check what comes from outside.** Messages to the background and backup files are read with the `parse*` helpers, which keep only valid values.
- **Support every browser.** Test changes on Edge, Chrome and Firefox when they touch browser APIs.
- **Write logical styles.** Use `ps`/`pe`, `ms`/`me`, `start`/`end` and `text-start` rather than left and right, so the layout mirrors in Arabic.
- **Follow the conventions.** Name files `*.helper.ts`, `*.service.ts`, `*.type.ts` and `*.constant.ts`, prefix types with `T`, and document exports with JSDoc.
- **Keep tooltips shared.** Use the tether in `src/entrypoints/popup/tooltip.ts` with `Tooltip.Trigger` rather than a `title` attribute or a new tooltip root, so every tooltip looks the same and long lists stay fast.

### UI Components

The components in `src/lib/components/ui/` come from [shadcn-svelte](https://www.shadcn-svelte.com), built on [Bits UI](https://bits-ui.com). Add one with the shadcn-svelte CLI, which reads `components.json`:

```bash
pnpm exec shadcn-svelte add <component> --no-deps
pnpm fix
```

`--no-deps` keeps the CLI from changing `package.json`; add any dependency it lists yourself. `pnpm fix` brings the files in line with the project's style.

The theme lives in `src/entrypoints/popup/app.css`: the shadcn-svelte neutral palette, with the logo's green kept for activity and the current tab. Dark mode follows the system setting through a media query, since extension pages cannot run the inline script a class toggle needs.

A few components were changed after adding them. Keep these changes when updating a component:

- `button`, `badge`, `tabs-list` and `toggle` import `tailwind-variants/lite`, which leaves out a second copy of tailwind-merge (`cn` already merges classes).
- `select-item`, the `dropdown-menu` items and `switch` use a pointer cursor.
- Left and right classes are replaced with logical ones (`ps`/`pe`, `rounded-s`/`rounded-e`, `start`/`end`), so the components mirror in Arabic.

### Tests

- **Unit tests** live in `test/unit/` and run with [Vitest](https://vitest.dev). WXT's plugin replaces the extension API with an in-memory fake browser, reset before every test, so the background and the services are tested without a browser. Parts the fake browser lacks, such as `sessions`, `idle`, `commands` and `tabs.onReplaced`, are mocked in the tests.
- **Coverage** must stay at 100% of lines, branches, functions and statements for everything except the vendored components in `src/lib/components/` and the `main.ts` files that only mount the interface. `pnpm test:coverage` fails below that.
- **Mutation tests** check that the unit tests would notice a bug: [Stryker](https://stryker-mutator.io) changes the logic in `src/lib/helpers/`, `src/lib/services/`, `src/lib/state/` and the formatting code, one small change at a time, and runs the unit tests against each. A change the tests miss "survives" and points at a missing assertion. Run `pnpm test:mutation`; it takes a while, so it is not part of `pnpm check` or CI. The report is written to `reports/mutation/index.html`, and a re-run only retests what changed since the last one (`.stryker-tmp/`). Read survivors with care: some change nothing observable, such as a log message. Those are marked in the code with a `// Stryker disable` comment that says why, so a clean run means every remaining mutant is either caught or explained; keep it that way when adding code. Edit `stryker.config.json` to change what is mutated or the score thresholds.
- **End-to-end tests** live in `test/e2e/` and run with [Playwright](https://playwright.dev) against the built extension in `.output/chrome-mv3`, so build first. They open real tabs on a small local server and drive the popup. They use Playwright's Chromium (`pnpm exec playwright install chromium`); set `E2E_CHANNEL=msedge` to use an installed Edge instead.

### Translations

Every piece of text in the interface comes from `src/lib/i18n/messages/`. English (`en.ts`) is the reference: the other languages are typed against it, so a missing or misshaped message fails the type check, and the tests check that every message produces text.

- Catalogs hold words, not logic: the rank words, the duration units, the hints. Shared code in `src/lib/i18n/format.ts` turns them into text, so every language follows the same rules.
- Messages that depend on a number use `plural()`, which follows the language's plural rules through `Intl.PluralRules`. Arabic has six forms, French, Spanish, Italian and Portuguese have three.
- Sentences around a link or a name use a placeholder such as `{author}`, so each language can put it where its grammar wants.
- Durations use short units from each language, so the age chips stay compact.
- Dates and numbers are formatted with the chosen language through `fmt` in `src/lib/state/settings.svelte.ts`.

To add a language:

1. Add it to `LOCALES` and `LANGUAGE_NAMES` in `src/lib/i18n/locales.ts`, and to `RTL_LOCALES` if it reads right to left.
2. Copy `messages/en.ts`, translate it, and register it in `src/lib/i18n/catalogs.ts`.
3. Add `public/_locales/<code>/messages.json` with the extension's description; the browser uses underscores, as in `pt_BR`.
4. Run `pnpm check`, and look at the popup in the new language, in particular the header and the age chips.

Corrections to the existing translations are very welcome.

## How to Contribute

1. Fork the repository to your GitHub account.

2. Create a new branch for your contribution:

   ```bash
   git checkout -b feat/your-feature-name
   ```

3. Make your changes, keeping each commit focused on a single concern.

4. Make sure everything passes:

   ```bash
   pnpm check
   ```

5. Commit your changes with a clear, descriptive message:

   ```bash
   git commit -m "feat: add your feature"
   ```

6. Push the branch to your fork:

   ```bash
   git push origin feat/your-feature-name
   ```

7. Open a pull request against the `main` branch and fill out the pull request template.

## Pull Request Guidelines

- Link the issue your pull request addresses, if any.
- Keep pull requests small and focused; split unrelated changes into separate pull requests.
- Update the documentation and the [changelog](CHANGELOG.md) when your change affects behavior or usage.
- Be responsive to review feedback.
