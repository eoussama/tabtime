# Chrome Web Store

Everything to fill in on the [Chrome Web Store developer dashboard](https://chrome.google.com/webstore/devconsole), tab by tab. Paths are relative to `branding/`.

## Package

Run `pnpm zip` and upload `.output/tabtime-<version>-chrome.zip`.

## Store listing

| Field | What to enter |
| --- | --- |
| Title | Comes from the package: **TabTime**. |
| Summary | Comes from the package, and can't be edited here: "Your browser tabs' history and analytics." To change it, edit `extDescription` in `public/_locales/*/messages.json`, in all seven languages, at most 132 characters. |
| Description | Paste [descriptions/en.md](descriptions/en.md). Up to 16,000 characters. |
| Category | **Workflow & Planning**. Chrome's categories no longer include "Productivity". |
| Language | English. The other six languages come from the package; paste the matching file from [descriptions/](descriptions/) into each. |
| Store icon | `icons/chrome-store-icon-128.png` |
| Screenshots | `screenshots/1-tab-ages.png` to `screenshots/5-private.png`, in that order. Up to 5, 1280 × 800. |
| Small promo tile | `promo/small-tile-440x280.png` |
| Marquee promo tile | `promo/marquee-1400x560.png` |
| Global promo video | https://youtu.be/N_UM1Z9FsPU |
| Official URL | `tabtime.ouss.es`, once the domain is verified in Google Search Console. Leave it empty until then. |
| Homepage URL | https://tabtime.ouss.es |
| Support URL | https://github.com/eoussama/tabtime/issues |
| Mature content | Off |

## Privacy practices

### Single purpose description

> TabTime shows how long browser tabs have been open and how much time is spent on each site, and helps manage open tabs based on that.

### Permission justifications

Each box takes up to 1,000 characters.

| Permission | Justification |
| --- | --- |
| `tabs` | Reads the address and title of open tabs to measure their age and show them in the list, and switches to, closes, reopens or puts to sleep a tab when the user asks. |
| `storage` | Keeps tab ages, the activity history and the settings on the device. |
| `unlimitedStorage` | A year of daily timelines can pass the 10 MB storage cap. |
| `sessions` | Lists recently closed tabs and windows, and reopens one when the user asks. |
| `alarms` | Checks once a minute which site is in front, puts old tabs to sleep, and times reminders and daily limits. |
| `idle` | Stops counting time on a site when the computer is not in use. |
| `notifications` | Tells the user when a site reaches its daily limit, and shows reminders. Can be turned off in the settings. |

### Remote code

**No, I am not using remote code.**

### Data usage

Tick **Web history** only. Chrome defines it as the pages a user visited with their titles and times of visit, and TabTime keeps tab addresses, visit times and time on each site. It keeps them only on the device, but Chrome asks for data handled locally to be declared too ([user data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), question 3).

Leave the other eight categories unticked. TabTime reads page titles to list tabs but does not store them, and its use of `idle` learns only whether the user is active, idle or locked, not clicks or keystrokes.

Tick all three certifications:

- I do not sell user data to third parties
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- I do not use or transfer user data to determine creditworthiness or for lending purposes

### Privacy policy URL

https://tabtime.ouss.es/privacy/

## Distribution

Visibility **Public**, in **All regions**.

## Test instructions

None needed: TabTime has no account or setup. Open a few tabs and click the toolbar button.
