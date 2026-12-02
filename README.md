# Wunderkammer

*or, The Cabinet of Curiosities made a Museum.* A game of collecting, set in the 1740s, when
princes' cabinets of curiosities were becoming the first public museums. Draft real works from
the world's open collections, every one made by 1750, and hang them in the five rooms of your
cabinet. Works that share a culture, an age, a kind, a region, a subject or a material shine
beside each other.

Play: https://ingmmo.com/wunderkammer/ · Engine: [OpenCurator](https://ingmmo.com/opencurator/)
([sirmmo/opencurator](https://github.com/sirmmo/opencurator))

## How to play

Alone, against a target; or two to four curators on one device, passing it between turns behind a
curtain. A game is four rounds of five picks, and fills the cabinet's twenty places.

- **The draft.** Each round, every curator is dealt a hand of seven works. Take one and hang it on
  an empty place of your cabinet, then pass the rest on: to the left in the first round, to the
  right in the next, and so on; after five picks the last two are sold off. Alone, a fresh hand of
  four comes for every pick, and the other three are sold.
- **Neighbours.** Two works side by side (not across a corner) score a point for each tag they
  share: kind, age, region, subject, material; a shared **culture** is worth two. The **Rotunda**,
  the two places in the middle of the Grand Gallery, doubles every edge that touches it.
- **Sequences.** Three works in a straight line sharing a tag score 2; four, 5; five, 8. Each tag
  counts on its own.
- **Rooms.** The cabinet has five rooms: the Cabinet of Naturalia, the Antique Room, the Library,
  the Print Room, and the Grand Gallery between them. A finished room scores its best theme: all
  one culture (4 a work), one subject across three ages (4), all from one region (3), all of one
  kind (3), one material from three cultures (3), one subject (2), one age (2), no two of a kind
  (1), no two from the same region (1).
- **Goal cards.** Three are dealt face up from twenty-nine ("An East Asian gallery", "The Grand
  Tour", "A corridor of portraits", "A walk through time"...); every curator who meets one scores it.
- **The Salon.** The taste of the day moves between rounds (in GlassBox, on the world's regions):
  antiquity is the rage since Herculaneum, chinoiserie spreads, and the works everyone hangs raise
  their own tags. At the end, the three tags most in vogue score a point for every work carrying one.
- **Rehanging.** A hung work stays put, but once a game you may exchange two.
- **Ties** go to more goal points, then rooms, then sequences, then neighbours, then the earlier seat.

Choose a card, then a place: every empty place shows what the work would bring there, and the one
you point at shows why (the neighbours it matches, the lines and rooms it completes, the goals it
advances). On a desktop you can also drag a card onto the plan; on a phone, tap a place to see
it, then tap again (or "Hang it here"). Open any work, in the hand, on the plan or at the end, for
its full card: a bigger image, its maker, date, medium, museum, a link to its source, and the
credit for its image.

The game is saved after every move (its seed and its moves) and can be continued; the same seed
deals the same game.

## The works

2,000 real works, every one made by 1750, from collections that give their data to everyone
under CC0 and whose images are in the public domain: [The Metropolitan Museum of
Art](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access) (1,119 works),
the [Art Institute of Chicago](https://www.artic.edu/open-access/open-access-images) (534),
[Wikidata](https://www.wikidata.org/) and [Wikimedia Commons](https://commons.wikimedia.org/)
(301) and the [Rijksmuseum](https://data.rijksmuseum.nl/) (46). Thanks to them, and to the
people who catalogue, photograph and describe their collections and give the result away.

The set is balanced so that combinations are interesting, not all European paintings: twelve
kinds (from paintings and coins to astrolabes, nautilus cups and armour), 23 cultures (no one
above 8 %), six ages from Antiquity to 1750, twelve world regions, ten subjects and fourteen
materials. Every work carries its real-world references: its museum and the object's page there,
its accession number, its Wikidata item (for 1,146 works), its maker's Wikidata, ULAN and VIAF
identifiers when known, the source's own description next to our tags, and the source's whole
record, shown in the game under "Open data".

**Open data.** The dataset is also published in its own right, under CC0:
[`data/export/wunderkammer-artworks.csv`](data/export/wunderkammer-artworks.csv) and
[`data/export/wunderkammer-artworks.json`](data/export/wunderkammer-artworks.json), one row per
work with every field and a citation line. It is built by
[OpenCurator's dataset builder](https://github.com/sirmmo/opencurator/tree/main/tools/dataset),
which can extend it incrementally; see [DATA.md](DATA.md) for the fields, sources, licences, how to
cite it and how to grow it, and [the data page](https://ingmmo.com/opencurator/data.html) for the
vocabulary and its mapping.

Every work's card names its source and links to it; `data/CREDITS.md` lists them all. The data's
licences are in [DATA.md](DATA.md).

## The engine

Wunderkammer is a game folder (`game/`) on [OpenCurator](https://github.com/sirmmo/opencurator),
copied into `vendor/opencurator/` by `tools/vendor-opencurator.sh` (its version is in
`vendor/opencurator/VERSION`). `game/game.toml` says everything: the six facets and their weights,
the floor plan, the Rotunda, the draft, the sequences, the nine room themes, the twenty-nine goal
cards, the ties, the solo target and its ranks, the world's twelve regions with the routes between
them, the taste; `game/params.toml` has every number; `game/taste.gbx` the GlassBox rules of the
Salon. The page (`index.html`, `style.css`, `js/`) only shows the engine's state and sends the
player's commands.

```sh
npm test                                              # the data, the game folder, whole games, replays, balance
npm run check                                         # load the game folder
node vendor/opencurator/tools/simulate.mjs game --games 200 --set culture_weight=3
python3 -m http.server 8000                           # then open http://localhost:8000/
```

The balance (what each part of the score is worth to a good player, how often each goal is met)
is measured with OpenCurator's simulator: see
[Measuring](https://ingmmo.com/opencurator/measuring.html).

## Builds

- **Every build** is assembled by `sh tools/assemble.sh <folder>`: the page, code, game folder and
  data, with the works' images and raw records **packed** by `tools/pack-assets.mjs` (Node) into
  about two hundred files (images twelve works to a pack, records fifty), instead of one file per
  work: itch.io takes at most 1,000 files, and the build has about 260. The page (`js/assets.js`)
  fetches a pack when one of its works is first needed and slices each image into a Blob URL;
  without `data/packs/` (in development, before `node tools/pack-assets.mjs`) it reads
  `data/img/` and `data/raw/` directly. The open-data exports stay as they are.
- **Web**: `.github/workflows/pages.yml` tests, then assembles and deploys the site to GitHub
  Pages (https://ingmmo.com/wunderkammer/), stamping `sw.js` with the commit. The page is an
  installable app that plays offline: the code, rules and data are kept when it is installed; each
  work's pack of images is kept the first time it is fetched (packs are named by their content, so
  they outlive a deploy), and the menu can keep them all (about 29 MB).
- **Wavedash**: `sh tools/wavedash.sh` (and the Wavedash workflow, by hand) builds `_wavedash/`
  without `sw.js`, checks it (every path it names is in it; at most 900 files, `MAX_FILES`) and
  pushes it; set `game_id` in `wavedash.toml` (now `SET-ME`) or the repository
  variable `WAVEDASH_GAME_ID_WUNDERKAMMER`, and the secret `WAVEDASH_TOKEN`.
- **itch.io**: `sh tools/itch.sh` (and the Itch workflow, by hand) pushes the same build to
  `sirmmo/wunderkammer:html5` with butler; the page must exist first, and the secret
  `BUTLER_API_KEY` must be set.

## Roadmap

This is the first of three phases ([OpenCurator's roadmap](https://ingmmo.com/opencurator/roadmap.html)):

1. **The simple game** (this): rounds, a draft, rooms where tags combine; solo and pass-and-play.
2. **The long campaign, 1750 to 1850**: a museum's century. Quality brings visitors and money;
   expeditions (GlassBox agents on the graph of regions already in `game.toml`) bring new works,
   each found where it was made and only once it exists; space is limited and every new wing costs
   more; works are exhibited, stored, loaned or sold; real events (the British Museum opens in 1759,
   the Louvre in 1793) or a timeline from the seed; provenance and reputation, spoils and
   repatriation.
3. **Online play** on the Lilienstern room server: each curator's commands, replayed by everyone.

## Licence

The code is under GPL-3.0-or-later (`LICENSE`). The data's metadata is CC0 from its sources, and
its images are in the public domain as their sources mark them: see [DATA.md](DATA.md). The type is
IM Fell English, English SC and DW Pica by Igino Marini, under the SIL Open Font License
(`fonts/OFL.txt`).
