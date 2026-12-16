# TabTime branding

Store art and listing text for the Chrome Web Store, Microsoft Edge Add-ons and Firefox Add-ons. Everything here was made from the real extension: the popup captures are the built extension, filled with sample tabs and a few months of sample history.

## Files

| Folder | What | Size | Where it goes |
| --- | --- | --- | --- |
| `screenshots/` | Five store screenshots, each a headline next to the popup | 1280 × 800 | All three stores, in order 1 to 5 |
| `promo/small-tile-440x280.png` | Small promo tile | 440 × 280 | Chrome and Edge |
| `promo/marquee-1400x560.png` | Marquee promo tile | 1400 × 560 | Chrome (marquee) and Edge (large promo tile) |
| `icons/chrome-store-icon-128.png` | The logo at 96 × 96 inside a 16 pixel margin, as the Chrome Web Store asks | 128 × 128 | Chrome store icon |
| `icons/icon-300.png` | The logo | 300 × 300 | Edge store logo |
| `icons/icon-128.png`, `icon-512.png`, `icon-1024.png` | The logo | as named | Firefox, social cards, anywhere else |
| `icons/logo.svg` | The logo as a vector | | Source |
| `popup/` | The popup alone, light and dark | 840 × 1200 (2×) | The landing page, posts, extra Firefox screenshots |
| `trailer/tabtime-trailer-4k.mp4` | 45 second trailer with music and sound, H.264 and AAC | 3840 × 2160, 60 fps | YouTube (Chrome and Edge ask for a YouTube link). Upload this one: YouTube streams 4K uploads at a higher quality, even to 1080p viewers |
| `trailer/tabtime-trailer.mp4` | The same trailer, smaller | 1920 × 1080, 60 fps | The landing page, posts |
| `trailer/thumbnail.png` | The trailer's thumbnail | 1280 × 720 | YouTube |

The sample sites in the captures are plain letter icons on real addresses. No site's own logo appears.

### Trailer audio

All of it comes from [Mixkit](https://mixkit.co) and is free to use in web videos, YouTube and online ads. Neither license asks for credit. See [the licenses](https://mixkit.co/license/).

- Music: "Sun in Your Eyes" by Alejandro Magaña (A. M.), under the Mixkit Stock Music Free License. It may not be broadcast on TV or radio, put on a CD or DVD, or registered with a rights service such as YouTube Content ID. The trailer uses the track's first 38.5 seconds, then cuts on the beat to its ending.
- Sound effects, under the Mixkit Sound Effects Free License: "Ticking counter", "Quick zoom impact", "Air woosh", "Explainer video pops whoosh light pop", "Fast small sweep transition", "Interface hint notification", "Air zoom vacuum", "Magic sparkle whoosh", "Movie logo intro impact" and "Interface option select".

## Listing text

### Name

TabTime

### Short description

Chrome and Edge show up to 132 characters.

> How long has that tab been open? Tab ages, time on sites, daily limits and a heatmap of your browsing, all on your device.

### Category

Productivity (Chrome, Edge), Tabs (Firefox).

### Description

> TabTime shows how long each of your tabs has been open, and how you actually use them.
>
> TAB AGES
> • Every open tab with its age, updated live. The oldest ones stand out.
> • A card for the tab you are on: when it was opened, how often you went back to it, and your time on its site today.
> • Search your tabs with /, sort them by recent use, age or visits, and filter them: not visited lately, duplicates, kept, pinned, playing, sleeping.
>
> TIDY UP
> • Close every tab you have not visited in days, or every extra copy of a page, in one click. Undo brings them back, with their age.
> • Keep a tab open, so TabTime never closes it or puts it to sleep.
> • Put old tabs to sleep to free memory, by hand or after a time you choose.
> • Reopen recently closed tabs and windows, with their age.
>
> TIME ON SITES
> • TabTime counts the time each website is in front of you, and pauses when you step away.
> • Give a site a daily limit: a notification tells you when you reach it, and the toolbar button turns amber.
> • Ask to be reminded of a tab in a few minutes or hours.
>
> YOUR BROWSING, DAY BY DAY
> • A heatmap of your activity, back through the year.
> • The timeline of any day: which sites, when, and for how long.
> • A weekly recap, the hours you browse most, and how many tabs you keep open.
>
> PRIVATE BY DESIGN
> • Everything stays on your device. No account, no analytics, nothing sent anywhere.
> • Private windows are never tracked.
> • Back up your history to a file, restore it, or export it as a spreadsheet.
>
> Light and dark themes, and seven languages: English, French, Arabic, Spanish, German, Italian and Brazilian Portuguese.
>
> TabTime is free and open source: https://github.com/eoussama/tabtime

### Single purpose (Chrome)

> TabTime shows how long browser tabs have been open and how much time is spent on each site, and helps manage open tabs based on that.

### Permission justifications (Chrome, Edge)

| Permission | Why |
| --- | --- |
| `tabs` | Reads the address and title of open tabs to measure their age and show them in the list, and switches to, closes, reopens or puts to sleep a tab when the user asks. |
| `storage` | Keeps tab ages, the activity history and the settings on the device. |
| `unlimitedStorage` | A year of daily timelines can pass the 10 MB storage cap. |
| `sessions` | Lists recently closed tabs and windows, and reopens one when the user asks. |
| `alarms` | Checks once a minute which site is in front, puts old tabs to sleep, and times reminders and daily limits. |
| `idle` | Stops counting time on a site when the computer is not in use. |
| `notifications` | Tells the user when a site reaches its daily limit, and shows reminders. Can be turned off in the settings. |

### Data use

TabTime collects no data. Everything it records stays in the extension's storage on the user's device and is never sent anywhere. Privacy policy: https://tabtime.ouss.es/privacy

### Links

- Website: https://tabtime.ouss.es
- Support: https://github.com/eoussama/tabtime/issues
- Source: https://github.com/eoussama/tabtime
