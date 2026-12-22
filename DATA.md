# The data

Wunderkammer's works are real objects in public collections, in two sets. The **classic set**,
2,000 works every one made by 1750, is what the quick game deals and the first campaign
(1750–1850) collects. The **modern set**, 1,482 works begun after 1750, is for the long campaign,
from 1750 to the present: 1,100 made by about 1925 come with public-domain images, and
382 later works, still in copyright, come as **data-only** records: everything but the
image. Their data comes from sources that release it under **CC0**, and every image is in the
**public domain** as its source marks it. Every work, of both sets, carries a **provenance**. This
file says where everything comes from, what each field means, how to cite the dataset and each
work, and how to rebuild or extend it.

## Licences

- **The metadata** (titles, makers, dates, media, credit lines, identifiers, tags) is CC0, as its
  sources publish it: The Metropolitan Museum of Art Open Access (CC0), the Art Institute of
  Chicago API (CC0 data), Wikidata (CC0) and the Rijksmuseum data services (CC0). Our own
  additions (the tags, the normalisation, the selection) are released under CC0 as well. You may
  use the dataset and its exports for anything, without asking; crediting the sources is courteous
  and asked for below.
- **The images** (`data/img/*.webp`, small copies of about 320 px) are of works in the public
  domain, and each keeps the status its source gives it, in `image_licence`: `CC0` (The Met's Open
  Access images, the AIC's public-domain images), `Public domain` (Wikimedia Commons files whose
  licence is a public-domain mark or tag; files under any other licence were refused) or
  `Public Domain Mark` (the Rijksmuseum). `image_credit` and `image_page` say where each came from.
- **An image only past 70 years.** A modern work gets an image only if its source marks it public
  domain *and* its maker, when known, died at least 70 full years ago (in 2026: in 1955 or
  earlier), so that no image here is of a work still protected in life-plus-70 countries.
- **Works in copyright** have no image here, at all: not a thumbnail, not a link to one in their
  raw records. `image` is `null`, `rights` is `in copyright`, and `rights_reason` says why (the
  maker died in such a year, so the work is protected until 70 years after; or the museum does not
  mark it public domain). The game shows an empty engraved frame, "Image in copyright · see it at"
  the museum, with the link to the museum's own page.
- **The code** that builds it (OpenCurator's `tools/dataset/`) and the game are under
  GPL-3.0-or-later.

## Sources

| Source | Classic | Modern, images | Modern, data-only | What is taken |
|---|---:|---:|---:|---|
| [The Metropolitan Museum of Art](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access) Open Access API and CSV | 1,119 | 587 | 248 | objects with `isPublicDomain` true and an image; data-only: highlights, timeline works and works on view that it does not mark public domain (the CSV's data is CC0) |
| [Art Institute of Chicago](https://api.artic.edu/docs/) API | 534 | 299 | 90 | artworks with `is_public_domain` true, images by IIIF; data-only: boosted works and works on view that it does not mark public domain |
| [Wikidata](https://www.wikidata.org/) (SPARQL) with [Wikimedia Commons](https://commons.wikimedia.org/) | 301 | 151 | 44 | items with an inception by 1750 (classic) or 1751–1925 (modern) and a Commons image whose licence is public domain; data-only: items from 1926 in modern and contemporary art museums, and photographs, posters, design and installations |
| [Rijksmuseum](https://data.rijksmuseum.nl/) data services (keyless search API and Linked Art records) | 46 | 63 | 0 | objects with a IIIF image and the Public Domain Mark |

The builder asks politely: one request at a time or a few, with pauses (three seconds between
requests to Wikidata's API, whose anonymous limit is low, and any `Retry-After` obeyed), a generic
User-Agent that names the tool and nobody (`OpenCurator-dataset/0.2 (open-source museum game dataset
builder)`), and every response kept in a cache outside the repository.

## Files

| File | |
|---|---|
| `data/artworks.json` | the classic set, what the quick game and the first campaign load: `{ version, built, vocabulary, sources, works }`, one work per line, with the classic vocabulary |
| `data/artworks-long.json` | both sets, for the long campaign: the same classic works, then the modern set, with the long vocabulary (each facet's classic values followed by the additions) |
| `data/img/<id>.webp` | each work's image, about 320 px on the long side (3,100 files, 37.7 MB in all, 12.5 KB on average; works in copyright have none) |
| `data/raw/<id>.json` | the source's own published record of the work (the Met's object record, the AIC's artwork record, the Rijksmuseum's Linked Art record, a Wikidata item's statements), loaded by the game only when a card's "Open data" is opened |
| `data/export/wunderkammer-artworks.csv` | **the open-data export**: one row per work of both sets, every field below, UTF-8, RFC 4180, a header row |
| `data/export/wunderkammer-artworks.json` | the same, as a JSON array |
| `data/CREDITS.md` | the institutions, then one line per work with its source link and image credit |
| `data/stats.json` | counts per facet value and per source, coverage of the references, sizes |
| `data/overrides.tsv` | the curated corrections to the tags, each with its source and reason (see *Curated corrections*) |
| `data/packs/` | (built, not kept in the repository) the images and raw records of both sets packed for the game's builds by `tools/pack-assets.mjs`: `img-<hash>.bin` (twelve images each; works in copyright have none), `raw-<hash>.json` (fifty records each), `index.json` (each work's pack, offset and length) |

## Fields

| Field | |
|---|---|
| `id` | `met-…`, `aic-…`, `wd-Q…`, `rijks-…`: the source and its own id |
| `title`, `maker`, `date` | as the source writes them (`maker` is `unknown` when there is none) |
| `year`, `year_start`, `year_end` | integers, negative before the common era; `year` sets the age; in the classic set `year_end` is never after 1750, in the modern set `year_start` is never before 1751 |
| `tags` | one value per facet: `type`, `culture`, `era`, `place`, `subject`, `material` (in the exports: `tag_type`…) |
| `medium` | the source's medium text, shortened to 120 characters |
| `museum`, `museum_url` | the holding institution, and its page for the object when the source is another (e.g. a Wikidata work's "described at URL") |
| `accession` | the institution's accession or inventory number (1,960 works) |
| `credit` | the museum's credit line |
| `source`, `source_url` | `met`, `aic`, `wikidata` or `rijksmuseum`, and the record's page there |
| `qid` | the work's Wikidata item (1,146 works): from the Met's data, or found by Wikidata's P3634 (Met object ID), P4610 (ARTIC artwork ID), P217 with P195 (Rijksmuseum inventory number) |
| `maker_qid`, `maker_ulan`, `maker_viaf` | the maker's Wikidata item (578), Getty ULAN (494) and VIAF (533) identifiers, when known |
| `image`, `image_url`, `image_page`, `image_licence`, `image_credit` | the local file, the URL it was made from, the image's page, its licence as the source states it, and its credit; for a work in copyright `image` is `null` and the rest empty |
| `set` | `classic` (made by 1750) or `modern` (begun after 1750) |
| `rights`, `rights_reason` | `public domain` (every work with an image), or `in copyright` with the reason the work has no image |
| `provenance` | `{ text, from, flags, claim }`: the source's provenance, verbatim and short (or its credit line when it publishes none; `from` says which), flags from a fixed list (`colonial-era-acquisition`, `wartime-displacement`, `excavated`, `restituted`, `unknown-gaps`) set only when that text says so, and a known restitution claim with its source URL, or `null`; in the exports `provenance_text`, `provenance_from`, `provenance_flags`, `provenance_claim`, `provenance_claim_url` |
| `source_place`, `source_culture`, `source_medium`, `source_type` | the source's own words before our normalisation, so the mapping can be checked |
| `citation` | (exports only) the line to cite the work with |

The six facets and their small fixed vocabularies, and how each source's values map onto them, are
documented on [OpenCurator's data page](https://ingmmo.com/opencurator/data.html), with the counts.
The modern set adds, only in `artworks-long.json`: the kinds Photograph, Poster and Furniture &
design; the cultures American, Native North American, Latin American, Russian & Soviet and Oceanic &
Australian; six ages (Enlightenment & Revolution 1751–1815, 19th century 1816–1879, Turn of the
century 1880–1913, Wars & interwar 1914–1944, Postwar 1945–1974, Contemporary 1975–); the regions
North America and Oceania (a new continent); the subject Abstraction; the materials Photographic
print and Plastics & synthetics.

## The two sets in the game

The quick game deals only the classic set: `game/game.toml` loads `data/artworks.json`, which holds
the classic works with the classic vocabulary exactly as before the modern set was added, so every
deal, every score and the recorded fingerprints are unchanged (`tests/quick.test.mjs`), and the
first campaign (1750–1850), which reads the same file, draws no modern work either. The long
campaign loads `data/artworks-long.json` instead (`[works] file` in its game folder); it then needs
the two new regions, `north-america` and `oceania`, as `[[place]]`s with their routes (the
`place_edges` under `long` in OpenCurator's `vocabulary.json`), and the continent map to cover
them.

## In the game

A work in copyright shows, in place of its image, an empty engraved frame, "Image in copyright ·
see it at" its museum (`noImageUrl` in `js/assets.js` for any `<img>`, `noImageHTML` and
`.no-image` in `style.css` for the full card, with the link and the reason). Every card's full view
shows the image, the label (date, medium, museum, accession, credit line),
**"See it at <institution>"** (the object's page), **"On Wikidata"** (the QID, when there is one),
the maker's Wikidata, ULAN and VIAF links, the source's own place, culture and medium texts next
to the tags, the image's source and licence, and an **Open data** section listing every field of
the source's record. The end of each game lists the works with the rest of the cabinet.

## Excavated finds (imported, not in the dataset)

Finds imported from an ArchaeoDig find register (README.md, *Excavated finds from ArchaeoDig*) are
kept only in the player's browser and never enter the files above. They are game objects: their
data and the drawings ArchaeoDig renders are released by ArchaeoDig under **CC0 1.0**, and many
come from fictional or imaginative reconstructions of real sites (`excavation.fictional`, shown on
the card). Each is a work with the fields above (`id` beginning `dig-`, `source` `archaeodig`,
`set` `excavated`, `rights` `public domain`, `image` a PNG or WebP data URI, `provenance.flags`
`["excavated"]`, no claim), with the classic vocabulary's tags, plus an `excavation` object: `game`,
`site`, `site_name`, `fictional`, `wikidata`, `osm`, `trench`, `us`, `us_type`,
`us_interpretation`, `find`, `bag`, `category`, `coords` (`[x, y, z]` in metres, or `null` when it
came from the sieve), `recovered` (`in-situ` or `sieve`), `date_range` (`[start, end]`, negative
before the common era), `excavator`, `seed`, `fingerprint`, `deposit`. `js/finds.js` checks and
normalises them. Finds brought in from an OpenDorf realm (README.md, *From an OpenDorf realm*) are
the same registers, read from the browser's `opendorf.finds` instead of a file; their sites are
imaginary ruins of an imaginary realm (`fictional`), and their registers carry `opendorf: { realm,
dig }`.

## How to cite

A work (the `citation` column of the exports):

> *Sugar Caster with Cover (one of a pair)*, Meissen Porcelain Manufactory, c. 1737. Art Institute
> of Chicago, 1984.1229a-b. Data: Art Institute of Chicago (CC0), via the
> Wunderkammer/OpenCurator dataset, https://www.artic.edu/artworks/135830

The dataset:

> *Wunderkammer artworks dataset*, built 2026-12-02 with the OpenCurator dataset builder from The
> Metropolitan Museum of Art, the Art Institute of Chicago, Wikidata and Wikimedia Commons, and the
> Rijksmuseum. CC0. https://github.com/sirmmo/wunderkammer (data/export/).

## Rebuilding and extending

The builder is OpenCurator's `tools/dataset/` (Node 22 and `sharp`). It keeps every downloaded
response and original image in a cache (outside any repository), and a rerun reuses the cache and
the WebP files already in `data/img/`. It is **incremental**: it keeps every work of the current
`data/artworks.json` that still maps, and adds new ones up to `--target`, keeping the balance caps
(no culture above 8 % of the set, no type above 15 %), so the works already in the game do not
change.

```sh
cd ../opencurator/tools/dataset
npm install                                                                       # once: sharp
node build.mjs --cache <cache> --out ../../../wunderkammer/data --target 3000     # grow to 3,000 works
node build.mjs --cache <cache> --out ../../../wunderkammer/data --target 3000 --new-images fast   # quicker: no new Met images (its API allows about one request a second)
node build.mjs --set long --cache <cache> --out ../../../wunderkammer/data        # the modern set: 1,100 works with images, 400 data-only
node check.mjs ../../../wunderkammer/data/artworks.json                          # validate both files
node --test mapping.test.mjs provenance.test.mjs
```

The modern set is built after the classic one, with `--set long` (`--target` for the works with
images, `--data-target` for the data-only ones): it keeps the classic works as `artworks.json` has
them (adding their provenance) and writes both files.

`--stage fetch|map|select|write` reruns one stage, `--fresh` selects from scratch, `--offline`
fails on any cache miss instead of using the network. With the same cache and the same `--built`
date, the output is the same byte for byte. Without a cache, a full rebuild downloads from all
four sources again and takes about an hour. After extending it, run `npm test` here: it checks
every work's image, credit, licence, raw record, tags and dates, the exports, and the balance.

## Curated corrections

The tags are made by rules, so some are wrong. `data/overrides.tsv` lists corrections a curator made
by checking a work against its museum's own record: one row per work and field (`id`, `field`,
`value`, `was` (what the rules gave), `source`, `reason`). The builder applies them over its mapping
in the map and write stages, so every rebuild keeps them, and `--stage relabel` rewrites every file
above from the published works with them, without the cache or the network:

```sh
node build.mjs --stage relabel --out ../../../wunderkammer/data   # in OpenCurator's tools/dataset
```

Only tags (and a work's representative `year`, which sets its age) are corrected: titles, makers and
dates stay in the museum's own words. A row whose `was` the rules no longer give is reported, so it
can be dropped when the mapping has caught up.

The first 66 rows (22 Dec 2026) come from the curation of the tabletop edition, which checked 135
works, with the Met's and the AIC's APIs (wunderkammer-tavolo, commit fce2520, `data/overrides.tsv`
and `CURATION.md`): 38 subjects, 14 cultures, 8 kinds, 3 regions, 1 material, and one age with its
year. Left out of them: 17 rows that only shorten a title, maker or date to fit a printed card, and
one kind (a worked-shell nose ornament as a Natural specimen) that follows the deck's own grouping
rather than the dataset's.

The balance caps (no culture above 8 %, no type above 15 %) are the builder's selection rule and are
measured on its own tags. The corrections move a few works past them: German & Central European is
163 of the 2,000 classic works (8.2 %) and 283 of all 3,482 (8.1 %), and Sculpture is 305 of the
classic works (15.3 %).

## Gaps

- The Met publishes no provenance in its open data, so its works' provenance is their credit line;
  the flags are only as good as the sources' texts, and most works have none. A flag is a hint for
  the game's rules, not a finding about the work.
- Data-only works come from what the sources mark: the Met's and the AIC's own copyright status,
  Wikidata's `P6216` when it is there, else the maker's date of death. A few may in fact be in the
  public domain in some countries; none is shown with an image.

- Natural specimens are few (35): the sources hold few naturalia dated by 1750 with public-domain
  images. African (61) and Korean (58) works, and musical instruments (61), are thinner than the
  rest.
- Costa Rica and Panama are mapped to "Aztec & Maya" (the Mesoamerican culture tag); colonial works
  made in Mexico, Peru and the Philippines after the conquest map to "Spanish & Portuguese"; Tibet
  and Nepal to "Indian & Mughal" and South Asia.
- The tags are made by rules from the sources' words (documented with the mapping), not by a
  curator: some will be arguable. Corrections are welcome as issues; accepted ones go into
  `data/overrides.tsv`.
