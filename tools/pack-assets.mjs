// Packs the works' images and raw records into a few hundred files, for builds that may not hold
// one file per work (itch.io takes at most 1,000 files in an HTML5 game; the site and Wavedash are
// faster this way too):
//
//   node tools/pack-assets.mjs [data folder] [out folder]      (default: data, data/packs)
//
// The works are those of data/artworks-long.json (both sets) when it exists, else artworks.json.
// Works still in copyright have no image (`image: null`): only their records are packed.
// - images: data/img/<id>.webp, IMAGES_PER_PACK works to a pack, concatenated in the works' order
//   into img-<hash>.bin; the index gives each work its pack, offset and length;
// - raw records: data/raw/<id>.json, RAW_PER_PACK to a pack, as one JSON object { id: record }
//   in raw-<hash>.json;
// - index.json: { version, works, images: { id: [pack, offset, length] }, imagePacks: [names],
//   raw: { id: pack }, rawPacks: [names] }.
//
// A pack's name is the hash of its content, so a browser may keep it across builds. The same data
// always gives the same packs. The game (js/assets.js) loads a pack when one of its works is first
// needed; without data/packs/index.json it reads the single files, as in development.
// Plain Node (16 or later), no dependencies.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

export const IMAGES_PER_PACK = 12;
export const RAW_PER_PACK = 50;

const hash = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 12);

/** The works file with every work: artworks-long.json when there is one. */
export const worksFile = (dataDir) => join(dataDir, existsSync(join(dataDir, 'artworks-long.json')) ? 'artworks-long.json' : 'artworks.json');

export function packAssets(dataDir, outDir) {
  const doc = JSON.parse(readFileSync(worksFile(dataDir), 'utf8'));
  const ids = doc.works.map((w) => w.id).sort();
  const byId = new Map(doc.works.map((w) => [w.id, w]));
  const imaged = ids.filter((id) => byId.get(id).image);
  if (existsSync(outDir)) for (const f of readdirSync(outDir)) if (/^(img-|raw-)|^index\.json$/.test(f)) rmSync(join(outDir, f));
  mkdirSync(outDir, { recursive: true });
  const index = { version: 1, works: ids.length, images: {}, imagePacks: [], raw: {}, rawPacks: [] };
  let bytes = 0;
  for (let i = 0; i < imaged.length; i += IMAGES_PER_PACK) {
    const group = imaged.slice(i, i + IMAGES_PER_PACK);
    const parts = []; let off = 0;
    const p = index.imagePacks.length;
    for (const id of group) {
      const b = readFileSync(join(dataDir, byId.get(id).image));
      index.images[id] = [p, off, b.length];
      parts.push(b); off += b.length;
    }
    const buf = Buffer.concat(parts);
    const name = `img-${hash(buf)}.bin`;
    writeFileSync(join(outDir, name), buf);
    index.imagePacks.push(name);
    bytes += buf.length;
  }
  for (let i = 0; i < ids.length; i += RAW_PER_PACK) {
    const group = ids.slice(i, i + RAW_PER_PACK);
    const obj = {};
    for (const id of group) {
      const f = join(dataDir, 'raw', `${id}.json`);
      if (existsSync(f)) obj[id] = JSON.parse(readFileSync(f, 'utf8'));
    }
    const text = JSON.stringify(obj);
    const name = `raw-${hash(text)}.json`;
    const p = index.rawPacks.length;
    for (const id of Object.keys(obj)) index.raw[id] = p;
    writeFileSync(join(outDir, name), text);
    index.rawPacks.push(name);
    bytes += text.length;
  }
  writeFileSync(join(outDir, 'index.json'), JSON.stringify(index));
  return { works: ids.length, imagePacks: index.imagePacks.length, rawPacks: index.rawPacks.length, files: index.imagePacks.length + index.rawPacks.length + 1, bytes };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dataDir = process.argv[2] || 'data';
  const outDir = process.argv[3] || join(dataDir, 'packs');
  const r = packAssets(dataDir, outDir);
  console.log(`packed ${r.works} works into ${r.imagePacks} image packs and ${r.rawPacks} record packs (${r.files} files, ${(r.bytes / 1048576).toFixed(1)} MB) in ${outDir}`);
}
