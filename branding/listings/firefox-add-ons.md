# Firefox Add-ons

Everything to fill in on the [Add-on Developer Hub](https://addons.mozilla.org/developers/), in the order the forms ask. Paths are relative to `branding/`.

## Package and source code

Run `pnpm zip:firefox`. It makes two files in `.output/`:

- `tabtime-<version>-firefox.zip`: the add-on, to upload first.
- `tabtime-<version>-sources.zip`: the source code. Firefox asks for it because the code is bundled by a build tool. Upload it when the form asks whether the add-on is built from source; it must rebuild into exactly the uploaded add-on.

The manifest already declares that TabTime collects no data (`data_collection_permissions` with `required: ["none"]`), which Firefox requires of new add-ons. That is why it needs Firefox 140 or later on desktop, and 142 or later on Android (`gecko_android` in `wxt.config.ts`).

The validator warns about an unsafe assignment to `innerHTML` in `chunks/SettingsView-*.js`. That is Svelte's own runtime, which turns the compiler's fixed template strings into DOM; the add-on has no `{@html}` or `innerHTML` of its own. The reviewer notes below say so.

## Describe the add-on

| Field | What to enter |
| --- | --- |
| Name | **TabTime** |
| Add-on URL | `tabtime` |
| Summary | See below. Up to 250 characters, no links. |
| Description | Paste [descriptions/en.md](descriptions/en.md). Add the other languages from [descriptions/](descriptions/) as localized descriptions. |
| This add-on is experimental | Unticked |
| Requires payment, non-free services or software, or additional hardware | Unticked |
| Categories | **Tabs** |
| Support email | hi@ouss.es |
| Support website | https://github.com/eoussama/tabtime/issues |
| License | **MIT License** |
| This add-on has a privacy policy | Ticked, then paste the text of [PRIVACY.md](../../PRIVACY.md). Firefox doesn't require one when nothing leaves the device, but showing it costs nothing. |

### Summary

> How long has that tab been open? TabTime shows the age of every tab and the time you spend on each site, with daily limits, reminders and a heatmap of your browsing. Everything stays on your device.

### Notes for reviewers

The versions below are package.json's `engines` and `packageManager`; check them before each release.

> TabTime is built with WXT (Vite and Svelte), so its code is bundled. The attached source rebuilds it:
>
> Requirements: Node.js 24 and pnpm 12.21.0, the version pinned in package.json's packageManager field. Any operating system works, including Ubuntu 24.04 on ARM64.
>
> Commands, from the root of the source archive:
> 1. corepack enable
> 2. pnpm install --frozen-lockfile
> 3. pnpm build:firefox
>
> The built add-on is in .output/firefox-mv2/.
>
> The validator's "unsafe assignment to innerHTML" warning, in chunks/SettingsView-*.js, comes from Svelte's runtime: it builds DOM from the compiler's fixed template strings. The source has no {@html} and no innerHTML, and no dependency uses {@html}.
>
> To test: no account or setup is needed. Open a few tabs and click the TabTime button in the toolbar; the popup lists every tab with its age. Everything is stored on the device and nothing is sent anywhere; the only network activity is the popup loading site icons from the sites themselves.

## After submitting, on the add-on's edit page

| Field | What to enter |
| --- | --- |
| Homepage | https://tabtime.ouss.es |
| Contributions URL | https://github.com/sponsors/eoussama. Firefox only accepts a few services here (GitHub Sponsors, Ko-fi, Buy Me a Coffee, Patreon, PayPal, Liberapay, Open Collective and a few more), so the tip link at to.ouss.es won't be accepted. |
| Tags | None. Firefox only offers a fixed list, and none of its tags describes TabTime. |
| Icon | Comes from the package. |
| Screenshots | The five in `screenshots/`, in order, with the captions below. |

### Screenshot captions

1. `1-tab-ages.png`: Every open tab with its age, and the tab you are on at the top.
2. `2-tidy-up.png`: Close every extra copy of a page, or every tab you haven't visited in days, in one click.
3. `3-your-day.png`: The timeline of any day: which sites, when, and for how long.
4. `4-limits.png`: Give a site a daily limit, and get a nudge when you reach it.
5. `5-private.png`: Everything stays on your device.
