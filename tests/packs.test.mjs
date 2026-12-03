// The packed assets (tools/pack-assets.mjs): every work's image and raw record is in a pack, byte
// for byte (both sets; works in copyright have no image), the same data gives the same packs, and a
// build stays far under itch.io's 1,000 files.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { packAssets } from '../tools/pack-assets.mjs';

const data = new URL('../data/', import.meta.url).pathname;
const doc = JSON.parse(readFileSync(join(data, 'artworks-long.json'), 'utf8'));

test('every image and record is packed, exactly; the packs are few and named by content', () => {
  const out = mkdtempSync(join(tmpdir(), 'wk-packs-'));
  try {
    const r = packAssets(data, out);
    const files = readdirSync(out);
    assert.equal(files.length, r.files);
    assert.ok(r.files < 400, `${r.files} files`);
    const index = JSON.parse(readFileSync(join(out, 'index.json'), 'utf8'));
    const bins = new Map(index.imagePacks.map((n) => [n, readFileSync(join(out, n))]));
    const recs = new Map(index.rawPacks.map((n) => [n, JSON.parse(readFileSync(join(out, n), 'utf8'))]));
    for (const w of doc.works) {
      if (!w.image) {
        assert.equal(index.images[w.id], undefined, `${w.id}: a work in copyright has no image`);
        assert.deepEqual(recs.get(index.rawPacks[index.raw[w.id]])[w.id], JSON.parse(readFileSync(join(data, 'raw', `${w.id}.json`), 'utf8')), w.id);
        continue;
      }
      const [p, off, len] = index.images[w.id];
      assert.ok(readFileSync(join(data, w.image)).equals(bins.get(index.imagePacks[p]).subarray(off, off + len)), w.id);
      assert.deepEqual(recs.get(index.rawPacks[index.raw[w.id]])[w.id], JSON.parse(readFileSync(join(data, 'raw', `${w.id}.json`), 'utf8')), w.id);
    }
    const again = mkdtempSync(join(tmpdir(), 'wk-packs-'));
    packAssets(data, again);
    assert.deepEqual(readdirSync(again).sort(), files.sort());
    rmSync(again, { recursive: true });
  } finally {
    rmSync(out, { recursive: true });
  }
});
