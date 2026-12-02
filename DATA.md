# The data

Wunderkammer's 2,000 works are real objects in public collections, every one made by 1750. Their
data comes from sources that release it under **CC0**, and their images are in the **public
domain** as their sources mark them. This file says where everything comes from, what each field
means, how to cite the dataset and each work, and how to rebuild or extend it.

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
- **The code** that builds it (OpenCurator's `tools/dataset/`) and the game are under
  GPL-3.0-or-later.

## Sources

| Source | Works | What is taken |
|---|---:|---|
| [The Metropolitan Museum of Art](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access) Open Access API and CSV | 1,119 | objects with `isPublicDomain` true and an image |
| [Art Institute of Chicago](https://api.artic.edu/docs/) API | 534 | artworks with `is_public_domain` true; images by IIIF |
| [Wikidata](https://www.wikidata.org/) (SPARQL) with [Wikimedia Commons](https://commons.wikimedia.org/) | 301 | items with an inception by 1750 and a Commons image whose licence is public domain |
| [Rijksmuseum](https://data.rijksmuseum.nl/) data services (keyless search API and Linked Art records) | 46 | objects with a IIIF image |

The builder asks politely: one request at a time or a few, with pauses, and a User-Agent that names
the project (`OpenCurator-dataset/0.1 (https://github.com/sirmmo/opencurator; ...)`), and keeps
every response in a cache outside the repository.

## Files

| File | |
|---|---|
| `data/artworks.json` | what the game loads: `{ version, built, vocabulary, sources, works }`, one work per line |
| `data/img/<id>.webp` | each work's image, about 320 px on the long side (24.7 MB in all, 12.7 KB on average) |
| `data/raw/<id>.json` | the source's own published record of the work (the Met's object record, the AIC's artwork record, the Rijksmuseum's Linked Art record, a Wikidata item's statements), loaded by the game only when a card's "Open data" is opened |
| `data/export/wunderkammer-artworks.csv` | **the open-data export**: one row per work, every field below, UTF-8, RFC 4180, a header row |
| `data/export/wunderkammer-artworks.json` | the same, as a JSON array |
| `data/CREDITS.md` | the institutions, then one line per work with its source link and image credit |
| `data/stats.json` | counts per facet value and per source, coverage of the references, sizes |
| `data/packs/` | (built, not kept in the repository) the images and raw records packed for the game's builds by `tools/pack-assets.mjs`: `img-<hash>.bin` (twelve images each), `raw-<hash>.json` (fifty records each), `index.json` (each work's pack, offset and length) |

## Fields

| Field | |
|---|---|
| `id` | `met-…`, `aic-…`, `wd-Q…`, `rijks-…`: the source and its own id |
| `title`, `maker`, `date` | as the source writes them (`maker` is `unknown` when there is none) |
| `year`, `year_start`, `year_end` | integers, negative before the common era; `year` sets the age; `year_end` is never after 1750 |
| `tags` | one value per facet: `type`, `culture`, `era`, `place`, `subject`, `material` (in the exports: `tag_type`…) |
| `medium` | the source's medium text, shortened to 120 characters |
| `museum`, `museum_url` | the holding institution, and its page for the object when the source is another (e.g. a Wikidata work's "described at URL") |
| `accession` | the institution's accession or inventory number (1,960 works) |
| `credit` | the museum's credit line |
| `source`, `source_url` | `met`, `aic`, `wikidata` or `rijksmuseum`, and the record's page there |
| `qid` | the work's Wikidata item (1,146 works): from the Met's data, or found by Wikidata's P3634 (Met object ID), P4610 (ARTIC artwork ID), P217 with P195 (Rijksmuseum inventory number) |
| `maker_qid`, `maker_ulan`, `maker_viaf` | the maker's Wikidata item (578), Getty ULAN (494) and VIAF (533) identifiers, when known |
| `image`, `image_url`, `image_page`, `image_licence`, `image_credit` | the local file, the URL it was made from, the image's page, its licence as the source states it, and its credit |
| `source_place`, `source_culture`, `source_medium`, `source_type` | the source's own words before our normalisation, so the mapping can be checked |
| `citation` | (exports only) the line to cite the work with |

The six facets and their small fixed vocabularies, and how each source's values map onto them, are
documented on [OpenCurator's data page](https://ingmmo.com/opencurator/data.html), with the counts.

## In the game

Every card's full view shows the image, the label (date, medium, museum, accession, credit line),
**"See it at <institution>"** (the object's page), **"On Wikidata"** (the QID, when there is one),
the maker's Wikidata, ULAN and VIAF links, the source's own place, culture and medium texts next
to the tags, the image's source and licence, and an **Open data** section listing every field of
the source's record. The end of each game lists the works with the rest of the cabinet.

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
node check.mjs ../../../wunderkammer/data/artworks.json                          # validate it
node --test mapping.test.mjs
```

`--stage fetch|map|select|write` reruns one stage, `--fresh` selects from scratch, `--offline`
fails on any cache miss instead of using the network. With the same cache and the same `--built`
date, the output is the same byte for byte. Without a cache, a full rebuild downloads from all
four sources again and takes about an hour. After extending it, run `npm test` here: it checks
every work's image, credit, licence, raw record, tags and dates, the exports, and the balance.

## Gaps

- Natural specimens are few (35): the sources hold few naturalia dated by 1750 with public-domain
  images. African (61) and Korean (58) works, and musical instruments (61), are thinner than the
  rest.
- Costa Rica and Panama are mapped to "Aztec & Maya" (the Mesoamerican culture tag); colonial works
  made in Mexico, Peru and the Philippines after the conquest map to "Spanish & Portuguese"; Tibet
  and Nepal to "Indian & Mughal" and South Asia.
- The tags are made by rules from the sources' words (documented with the mapping), not by a
  curator: some will be arguable. Corrections are welcome as issues.
