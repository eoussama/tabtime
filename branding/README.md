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

## Store listings

Everything each store's submission form asks for, filled in, is in [listings/](listings/):

| Store | File | Package |
| --- | --- | --- |
| Chrome Web Store | [chrome-web-store.md](listings/chrome-web-store.md) | `pnpm zip` |
| Microsoft Edge Add-ons | [edge-add-ons.md](listings/edge-add-ons.md) | `pnpm zip:edge` |
| Firefox Add-ons | [firefox-add-ons.md](listings/firefox-add-ons.md) | `pnpm zip:firefox`, with the source archive |

The long description, in all seven languages of the extension, is in [listings/descriptions/](listings/descriptions/). The short description comes from the extension itself (`extDescription` in `public/_locales`), so the stores show it as it is there.

Links used across the listings:

- Website: https://tabtime.ouss.es
- Privacy policy: https://tabtime.ouss.es/privacy/
- Trailer: https://youtu.be/N_UM1Z9FsPU
- Support: https://github.com/eoussama/tabtime/issues
- Stores, once live: https://to.ouss.es/tabtime/chrome, https://to.ouss.es/tabtime/edge and https://to.ouss.es/tabtime/firefox
- Source: https://to.ouss.es/tabtime/source
