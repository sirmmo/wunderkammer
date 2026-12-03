# Store art and text

What Wunderkammer's store pages use, on Wavedash and on itch.io. None of it is part of the game's
builds (`tools/wavedash.sh` and `tools/itch.sh` copy only the game's own folders).

| File | Size | What it shows |
|---|---|---|
| `cover.png` | 1920 × 1080 (16:9) | The cover: the title on a frontispiece plate, its only words, in a gilt frame on a claret damask wall hung salon-style with eighteen of the game's works (Bronzino, Bruegel, El Greco, Gerard David, Ogata Kōrin's irises, Moromasa's Danjūrō, Hilliard's miniature, an Egyptian shabti, Ptolemaic coins, maiolica, two vanitas still lifes…), above a walnut cabinet of eight lit niches (a Greek amphora, a nautilus cup, a flame-crested Japanese helmet, a clockwork celestial globe, a blue-and-white jar, a carved conch, the Diana and stag automaton, a suit of Japanese armour) with blank specimen tags. It fills the frame. |
| `itch-cover.png` | 630 × 500 | The same scene recomposed: five works, the plate, four niches. |
| `itch-banner.png` | 1920 × 600 (960 × 300 at 2×) | The page banner: the title plate on the claret wall, six works hung either side (Bronzino, Bruegel, Moromasa's Danjūrō, the shabti and a coin on the left; Gerard David, a vanitas, a still life, El Greco and two miniatures on the right). `itch-banner-960.png` is the same at 960 × 300. |
| `preview.webm` | 1280 × 720, 29 s, VP8, no sound, 3.2 MB | A scripted play of the live game. The first ten seconds: the title page, the game continued at its tenth work, two works dragged onto the plan (every place shows its points, the one under the pointer why), lines forming and a goal met (+14, +27). Then two more picks, El Greco's *View of Toledo* opened to its card (the Met's page, Wikidata), the last six picks, and the exhibition: 254 points, the cabinet outlined in gold, its best combinations. |
| `screenshot-1-offer.png` | 1920 × 1080 | The dealer's offer, eleven works hung: a Korean *Brahma* chosen, every empty place showing its points, the Rotunda's +27 under the pointer. |
| `screenshot-2-cabinet.png` | 1920 × 1080 | Late in the game, 208 points: Filippo Lippi's *Portrait of a Woman* about to make two lines, finish a room and meet a goal (+33); two goal cards met already. |
| `screenshot-3-card.png` | 1920 × 1080 | A work's card: El Greco, *View of Toledo*: maker (Wikidata, ULAN, VIAF), date, medium, the Met's accession and credit, "See it at The Metropolitan Museum of Art", "On Wikidata: Q883994", its tags, and the image and data credits. |
| `screenshot-4-end.png` | 1920 × 1080 | The exhibition: 254 points, "a wonder of the age", the score by neighbours, sequences, rooms, goals and vogue, and the cabinet with the best of it outlined in gold. |
| `screenshot-5-phone.png` | 1920 × 1080 | Three phone screens (390 × 844): a place tapped with "Hang it here · +21", the card of *View of Toledo*, the exhibition. |
| `listing.md` | | The store text: title, tagline, short and long description, credits and licence, and the classification for each store. |

## Where each goes

**Wavedash** (Developer Portal, the game's page):

- Cover art: `cover.png` (16:9, the title its only text, no letterboxing).
- Preview video: `preview.webm` (16:9, 5 s to 5 min, under 200 MB; Wavedash keeps the first 10
  seconds, without sound, and they hold the title page and the first two picks).
- Screenshots: `screenshot-1-offer.png` to `screenshot-5-phone.png`, in that order.
- Description: from `listing.md`, the tagline, the short description and the long description,
  then the credits and licence.
- Genre and tags: `listing.md`, "Wavedash".

**itch.io** (Edit game):

- Cover image: `itch-cover.png` (630 × 500).
- Banner: Edit theme → Banner image: `itch-banner.png` (itch.io shows it 960 wide; the 2× file stays sharp on high-density screens).
- Screenshots: the five `screenshot-*.png`. Optionally the trailer: itch.io takes a YouTube or
  Vimeo link, not a file, so `preview.webm` would have to be uploaded there first.
- Description: the long description and the credits and licence from `listing.md`; the short
  description goes in "Short description or tagline".
- Classification: `listing.md`, "itch.io": Kind of project HTML, genre, tags, Made with, inputs,
  accessibility, multiplayer.
- Uploads: the HTML5 build pushed by `tools/itch.sh` (butler, `sirmmo/wunderkammer:html5`), marked
  "This file will be played in the browser".
- Embed options: viewport 1280 × 720; "Fullscreen button" on; "Mobile friendly" on, orientation
  default; "Automatically start on page load" off (click to launch); no scrollbars.

## How they were made

From the live game (https://ingmmo.com/wunderkammer/, build `375969f`, 2 December 2026), with
Playwright (Chromium) in Docker, `mcr.microsoft.com/playwright:v1.49.1-noble`:

```sh
python3 -m http.server 8851 --bind 127.0.0.1 &      # the covers need the fonts and the images
docker run --rm --network host -v $PWD:/w -w /w mcr.microsoft.com/playwright:v1.49.1-noble sh -c '
  npm i --no-save playwright@1.49.1 >/dev/null &&
  node tools/store/render-art.mjs http://127.0.0.1:8851/ store &&   # cover.png, itch-cover.png
  node tools/store/stills.mjs store &&                              # the five screenshots
  node tools/store/video.mjs store/preview.webm'                    # the preview
```

- The covers are HTML compositions, `tools/store/art/cover.html` and `itch-cover.html`, with
  `scene.js` and `art.css`: the game's palette, its type (IM Fell English, from `fonts/`) and its
  works' pictures (`data/img/`). Nothing on them is text but the title.
- The screenshots and the video play a solo game on the seed `cabinet-2147`, the moves chosen by
  OpenCurator's own "planner" strategy (`vendor/opencurator/src/simulate.js`, loaded from the live
  page); it scores 254 against the target of 185. `tools/store/play.mjs` has what they share. The
  screenshots are 1600 × 900 at 1.2× (the phones 390 × 844 at 2×, with touch); the video is
  Playwright's own recording, with a drawn pointer.
- `BASE` and `SEED` (environment) point them at another copy of the game or another game.
