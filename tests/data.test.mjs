// The dataset (data/artworks.json, built by OpenCurator's tools/dataset): every work has an image,
// a credit and a licence, a source link, one valid tag per facet, and was made by 1750.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const doc = JSON.parse(readFileSync(new URL('data/artworks.json', root), 'utf8'));
const FACETS = ['type', 'culture', 'era', 'place', 'subject', 'material'];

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
  const ids = new Set(doc.works.map((w) => `${w.id}.webp`));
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
  assert.equal(rows.length, doc.works.length);
  // The CSV: a header and one record per work (quoted fields may hold line breaks).
  const csv = readFileSync(new URL('data/export/wunderkammer-artworks.csv', root), 'utf8');
  let records = 0; let quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (c === '"') quoted = !quoted;
    else if (c === '\n' && !quoted) records++;
  }
  if (!csv.endsWith('\n')) records++;
  assert.equal(records, doc.works.length + 1);
  assert.match(csv.split(/\r?\n/)[0], /(^|,)id,/);
});

test('the credits file names every work', () => {
  const credits = readFileSync(new URL('data/CREDITS.md', root), 'utf8');
  for (const w of doc.works) assert.ok(credits.includes(w.source_url), `${w.id} is not in CREDITS.md`);
});
