// The dataset (built by OpenCurator's tools/dataset). data/artworks.json, the classic set that the
// quick game deals: every work has an image, a credit and a licence, a source link, one valid tag
// per facet, and was made by 1750. data/artworks-long.json, for the long campaign: the same classic
// works and the modern set, begun after 1750, whose works in copyright come with no image at all.
// Every work has a provenance. data/overrides.tsv holds the curated corrections the builder applies
// over its mapping; the balance caps are the builder's selection rule, so they are measured on the
// tags as the builder chose them, before those corrections.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const doc = JSON.parse(readFileSync(new URL('data/artworks.json', root), 'utf8'));
const long = JSON.parse(readFileSync(new URL('data/artworks-long.json', root), 'utf8'));
const modern = long.works.filter((w) => w.set === 'modern');
const FACETS = ['type', 'culture', 'era', 'place', 'subject', 'material'];
const FLAGS = ['colonial-era-acquisition', 'wartime-displacement', 'excavated', 'restituted', 'unknown-gaps'];
const OVERRIDES = readFileSync(new URL('data/overrides.tsv', root), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#')).slice(1)
  .map((l) => { const [id, field, value, was, source, reason] = l.split('\t'); return { id, field, value, was, source, reason }; });
/** A work's tags as the builder's balance chose them: the curated corrections of overrides.tsv undone. */
const selectedTags = (w) => {
  const t = { ...w.tags };
  for (const r of OVERRIDES) if (r.id === w.id && FACETS.includes(r.field)) t[r.field] = r.was;
  return t;
};

test('2,000 to 4,000 works, each id once', () => {
  assert.ok(doc.works.length >= 2000 && doc.works.length <= 4000, `${doc.works.length} works`);
  assert.equal(new Set(doc.works.map((w) => w.id)).size, doc.works.length);
});

test('the vocabulary: six facets, small and closed, ids in lower case', () => {
  assert.deepEqual(Object.keys(doc.vocabulary).filter((k) => FACETS.includes(k)).sort(), FACETS.slice().sort());
  for (const f of FACETS) {
    const ids = doc.vocabulary[f].map((v) => v[0]);
    assert.ok(ids.length >= 5 && ids.length <= 25, `${f}: ${ids.length} values`);
    assert.equal(new Set(ids).size, ids.length, `${f}: values repeat`);
    for (const id of ids) assert.match(id, /^[a-z0-9][a-z0-9-]*$/);
  }
});

test('every work: valid tags, a date by 1750, an image, a credit, a licence, a source', () => {
  const values = Object.fromEntries(FACETS.map((f) => [f, new Set(doc.vocabulary[f].map((v) => v[0]))]));
  const eras = doc.vocabulary.era;
  for (const w of doc.works) {
    for (const f of FACETS) assert.ok(values[f].has(w.tags[f]), `${w.id}: ${f} ${w.tags[f]}`);
    assert.ok(Number.isInteger(w.year) && Number.isInteger(w.year_end) && w.year_end <= 1750, `${w.id}: year ${w.year}-${w.year_end}`);
    const era = eras.find(([, , from, to]) => w.year >= from && w.year <= to);
    assert.equal(w.tags.era, era[0], `${w.id}: era of ${w.year}`);
    assert.ok(w.title && w.maker && w.date, `${w.id}: title, maker, date`);
    assert.ok(['met', 'aic', 'wikidata', 'rijksmuseum'].includes(w.source), `${w.id}: source ${w.source}`);
    assert.match(w.source_url, /^https:\/\//, `${w.id}: source_url`);
    assert.ok(w.image_credit && /public domain|cc0/i.test(w.image_licence), `${w.id}: image credit and licence`);
    assert.equal(w.image, `img/${w.id}.webp`);
    const file = new URL(`data/${w.image}`, root);
    assert.ok(existsSync(file), `${w.id}: no image file`);
  }
});

test('the images: small WebP files, none left over, under 100 MB in all', () => {
  const dir = new URL('data/img/', root);
  const files = readdirSync(dir);
  const ids = new Set(long.works.filter((w) => w.image).map((w) => `${w.id}.webp`));
  assert.deepEqual(files.filter((f) => !ids.has(f)), [], 'images without a work');
  let total = 0;
  for (const f of files) {
    const buf = readFileSync(new URL(f, dir));
    assert.equal(buf.subarray(8, 12).toString('latin1'), 'WEBP', f);
    total += statSync(new URL(f, dir)).size;
  }
  assert.ok(total < 100 * 1024 * 1024, `${(total / 1048576).toFixed(1)} MB`);
});

test('balance: no culture above 8%, no type above 15%, every value present', () => {
  const n = doc.works.length;
  for (const f of FACETS) {
    const count = new Map();
    for (const w of doc.works) count.set(w.tags[f], (count.get(w.tags[f]) || 0) + 1);
    for (const [v] of doc.vocabulary[f]) assert.ok((count.get(v) || 0) > 0, `${f} ${v}: no works`);
    count.clear();
    for (const w of doc.works) count.set(selectedTags(w)[f], (count.get(selectedTags(w)[f]) || 0) + 1);
    if (f === 'culture') for (const [v, c] of count) assert.ok(c / n <= 0.08 + 1e-9, `culture ${v}: ${c}`);
    if (f === 'type') for (const [v, c] of count) assert.ok(c / n <= 0.15 + 1e-9, `type ${v}: ${c}`);
  }
});

test('open data: identifiers, links back, the source\'s own record, the exports', () => {
  for (const w of doc.works) {
    for (const k of ['qid', 'maker_qid']) if (w[k]) assert.match(w[k], /^Q\d+$/, `${w.id}: ${k}`);
    for (const k of ['museum_url', 'image_page']) if (w[k]) assert.match(w[k], /^https?:\/\//, `${w.id}: ${k}`);
    for (const k of ['accession', 'source_medium', 'source_type', 'museum']) assert.equal(typeof w[k], 'string', `${w.id}: ${k}`);
    const raw = new URL(`data/raw/${w.id}.json`, root);
    assert.ok(existsSync(raw), `${w.id}: no raw record`);
    JSON.parse(readFileSync(raw, 'utf8'));
  }
  assert.ok(doc.works.filter((w) => w.qid).length > doc.works.length / 2, 'most works have a Wikidata QID');
  const json = JSON.parse(readFileSync(new URL('data/export/wunderkammer-artworks.json', root), 'utf8'));
  const rows = Array.isArray(json) ? json : json.works;
  assert.equal(rows.length, long.works.length, 'the exports hold both sets');
  // The CSV: a header and one record per work (quoted fields may hold line breaks).
  const csv = readFileSync(new URL('data/export/wunderkammer-artworks.csv', root), 'utf8');
  let records = 0; let quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (c === '"') quoted = !quoted;
    else if (c === '\n' && !quoted) records++;
  }
  if (!csv.endsWith('\n')) records++;
  assert.equal(records, long.works.length + 1);
  assert.match(csv.split(/\r?\n/)[0], /(^|,)id,/);
});

test('the credits file names every work', () => {
  const credits = readFileSync(new URL('data/CREDITS.md', root), 'utf8');
  for (const w of long.works) assert.ok(credits.includes(w.source_url), `${w.id} is not in CREDITS.md`);
});

test('the long file: the classic works as they are, then the modern set, with the vocabulary extended', () => {
  const classic = long.works.filter((w) => w.set === 'classic');
  assert.deepEqual(classic, doc.works, 'the classic works are the same in both files');
  assert.ok(doc.works.every((w) => w.set === 'classic'));
  for (const f of FACETS) {
    const base = doc.vocabulary[f];
    assert.deepEqual(long.vocabulary[f].slice(0, base.length), base, `${f}: the classic values come first, unchanged`);
  }
  assert.ok(modern.length >= 1000 && modern.length <= 2500, `${modern.length} modern works`);
  const values = Object.fromEntries(FACETS.map((f) => [f, new Set(long.vocabulary[f].map((v) => v[0]))]));
  for (const w of modern) {
    for (const f of FACETS) assert.ok(values[f].has(w.tags[f]), `${w.id}: ${f} ${w.tags[f]}`);
    assert.ok(w.year_start >= 1751 && w.year_start <= w.year && w.year <= w.year_end, `${w.id}: ${w.year_start}-${w.year_end}`);
    const era = long.vocabulary.era.find(([, , from, to]) => w.year >= from && w.year <= to);
    assert.equal(w.tags.era, era[0], `${w.id}: era of ${w.year}`);
    assert.ok(w.title && w.maker && w.date && w.museum, `${w.id}: title, maker, date, museum`);
    assert.match(w.source_url, /^https:\/\//, `${w.id}: source_url`);
    assert.ok(existsSync(new URL(`data/raw/${w.id}.json`, root)), `${w.id}: no raw record`);
  }
});

test('works in copyright: no image anywhere, rights and a reason, a link to the museum', () => {
  const dataOnly = modern.filter((w) => w.image === null);
  assert.ok(dataOnly.length >= 200, `${dataOnly.length} data-only works`);
  for (const w of dataOnly) {
    assert.equal(w.rights, 'in copyright', w.id);
    assert.ok(w.rights_reason.length > 20, `${w.id}: a reason`);
    for (const k of ['image_url', 'image_page', 'image_licence', 'image_credit']) assert.equal(w[k], '', `${w.id}: ${k}`);
    assert.ok(!existsSync(new URL(`data/img/${w.id}.webp`, root)), `${w.id}: an image file`);
    assert.ok(w.museum_url || w.source_url, `${w.id}: a page to see it`);
    const raw = readFileSync(new URL(`data/raw/${w.id}.json`, root), 'utf8');
    assert.ok(!/"(primaryImage|primaryImageSmall|image_id|P18)"/.test(raw), `${w.id}: the raw record links an image`);
  }
  for (const w of long.works.filter((x) => x.image)) {
    assert.equal(w.rights, 'public domain', w.id);
    assert.ok(w.image_credit && /public domain|cc0/i.test(w.image_licence), `${w.id}: image credit and licence`);
    assert.ok(existsSync(new URL(`data/${w.image}`, root)), `${w.id}: no image file`);
    assert.ok(w.year_end <= 1930, `${w.id}: an image of a work ended in ${w.year_end}`);
  }
});

test('provenance: every work has one; flags from the fixed list; claims with a source', () => {
  for (const w of long.works) {
    const p = w.provenance;
    assert.ok(p && typeof p.text === 'string' && typeof p.from === 'string' && Array.isArray(p.flags), `${w.id}: provenance`);
    for (const f of p.flags) assert.ok(FLAGS.includes(f), `${w.id}: flag ${f}`);
    if (p.claim !== null) assert.match(p.claim.url, /^https:\/\//, `${w.id}: claim url`);
    if (p.flags.length) assert.ok(p.text, `${w.id}: a flag with no text to support it`);
  }
});

test('the modern set\'s balance: no culture above 8%, no type above 15%, of the images and of the whole', () => {
  for (const list of [modern.filter((w) => w.image), long.works]) {
    const n = list.length;
    for (const f of ['culture', 'type']) {
      const count = new Map();
      for (const w of list) count.set(selectedTags(w)[f], (count.get(selectedTags(w)[f]) || 0) + 1);
      for (const [v, c] of count) assert.ok(c / n <= (f === 'culture' ? 0.08 : 0.15) + 1e-9, `${f} ${v}: ${c} of ${n}`);
    }
  }
});

test('the curated corrections of data/overrides.tsv are in both works files, each with its source and reason', () => {
  const byId = new Map(long.works.map((w) => [w.id, w]));
  const classic = new Map(doc.works.map((w) => [w.id, w]));
  assert.ok(OVERRIDES.length > 0);
  const seen = new Set();
  for (const r of OVERRIDES) {
    const key = `${r.id} ${r.field}`;
    assert.ok(!seen.has(key), `${key} twice`);
    seen.add(key);
    const w = byId.get(r.id);
    assert.ok(w, `${r.id}: not in the dataset`);
    assert.ok(r.source && r.reason, `${key}: a source and a reason`);
    assert.notEqual(r.value, r.was, `${key}: changes nothing`);
    const got = r.field === 'year' ? String(w.year) : w.tags[r.field];
    assert.equal(got, r.value, `${key}: not applied`);
    if (w.set === 'classic') assert.deepEqual(classic.get(r.id), w, `${r.id}: the same in both files`);
  }
});
