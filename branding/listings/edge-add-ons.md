# Microsoft Edge Add-ons

Everything to fill in on [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/), page by page. Paths are relative to `branding/`.

## Package

Run `pnpm zip:edge` and upload `.output/tabtime-<version>-edge.zip`.

## Availability

| Field | What to enter |
| --- | --- |
| Visibility | **Public** |
| Markets | All markets, the default |

## Properties

| Field | What to enter |
| --- | --- |
| Category | **Productivity** |
| Privacy policy | Required: **Yes**. URL: https://tabtime.ouss.es/privacy/ |
| Website | https://tabtime.ouss.es |
| Support contact | https://github.com/eoussama/tabtime/issues |
| Mature content | Unticked |

## Privacy

The same answers as for Chrome:

- **Single purpose:** "TabTime shows how long browser tabs have been open and how much time is spent on each site, and helps manage open tabs based on that."
- **Permission justifications:** the table in [chrome-web-store.md](chrome-web-store.md#permission-justifications).
- **Remote code:** No.
- **Data usage:** tick **Web history** only, for the same reasons as on Chrome.
- **Certifications:** tick all three.

## Store listings

Edge makes one listing per language in the package, and each needs its own description. Fill in all seven.

| Field | What to enter |
| --- | --- |
| Extension name | Comes from the package: **TabTime**. |
| Short description | Comes from the package, and can't be edited here: "Your browser tabs' history and analytics.", translated in each language. |
| Description | The matching file from [descriptions/](descriptions/): `en.md`, `fr.md`, `ar.md`, `es.md`, `de.md`, `it.md`, `pt-BR.md`. Between 250 and 10,000 characters. |
| Extension logo | `icons/icon-300.png` |
| Small promotional tile | `promo/small-tile-440x280.png` |
| Large promotional tile | `promo/marquee-1400x560.png` |
| Screenshots | `screenshots/1-tab-ages.png` to `screenshots/5-private.png`. Up to 6, 1280 × 800. |
| YouTube video URL | https://youtu.be/N_UM1Z9FsPU. Edge requires ads to be off on the video. |
| Search terms | `tab manager`, `tab age`, `time tracker`, `duplicate tabs`, `tab cleaner`, `website time limit`, `browsing heatmap`. Edge allows 7 terms of up to 30 characters, and 21 words in all; these use 15. Users don't see them. |

## Notes for certification

Under 2,000 characters:

> TabTime needs no account or setup. To try it, open a few tabs and click the TabTime button in the toolbar: the popup lists every tab with its age. The Activity view fills in as sites are used. Everything is stored on the device and nothing is sent anywhere; the only network activity is the popup loading site icons from the sites themselves. Source code: https://github.com/eoussama/tabtime
