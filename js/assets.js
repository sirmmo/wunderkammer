// The works' images and raw records, from packs (tools/pack-assets.mjs): a few hundred files
// instead of one per work, as itch.io requires and every build uses. data/packs/index.json says
// where each work is; a pack is fetched the first time one of its works is needed, and each image
// becomes a Blob URL sliced from it. Until then an image shows a blank placeholder that names its
// work, and is swapped when its pack arrives. Without the index (in development, before packing),
// the single files in data/img/ and data/raw/ are read instead.

let index = null;
const urls = new Map();       // work id -> Blob URL
const packs = new Map();      // pack name -> promise of its bytes (or records)
const PH = 'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%201%201%22%3E%3C!--wk:';

/** Reads the packs' index, if the build has one. */
export async function initAssets() {
  try {
    const res = await fetch('data/packs/index.json');
    if (res.ok) index = await res.json();
  } catch { index = null; }
  return !!index;
}

export const packed = () => !!index;

function fetchPack(name, kind) {
  if (!packs.has(name)) {
    const p = fetch(`data/packs/${name}`).then((r) => {
      if (!r.ok) throw new Error(`${name}: ${r.status}`);
      return kind === 'json' ? r.json() : r.arrayBuffer();
    });
    p.catch(() => packs.delete(name));
    packs.set(name, p);
  }
  return packs.get(name);
}

/** An image's URL now: its Blob URL, or a placeholder while its pack loads (or the single file, unpacked). */
export function imageUrl(w) {
  if (!index || !index.images[w.id]) return `data/${w.image}`;
  const u = urls.get(w.id);
  if (u) return u;
  loadImagePack(index.images[w.id][0]);
  return `${PH}${encodeURIComponent(w.id)}--%3E%3C/svg%3E`;
}

/** Fetches an image pack, makes a Blob URL for each of its works, and swaps their placeholders. */
async function loadImagePack(p) {
  const name = index.imagePacks[p];
  const first = !packs.has(name);
  let buf;
  try { buf = await fetchPack(name, 'bin'); } catch { return; }
  if (first) {
    for (const [id, [q, off, len]] of Object.entries(index.images)) {
      if (q !== p || urls.has(id)) continue;
      urls.set(id, URL.createObjectURL(new Blob([buf.slice(off, off + len)], { type: 'image/webp' })));
    }
  }
  for (const img of document.querySelectorAll(`img[src^="${PH}"]`)) {
    const m = /wk:(.+?)--/.exec(img.getAttribute('src'));
    const u = m && urls.get(decodeURIComponent(m[1]));
    if (u) img.src = u;
  }
}

/** A work's raw record, from its pack (or its single file). */
export async function rawRecord(id) {
  if (!index) {
    const res = await fetch(`data/raw/${encodeURIComponent(id)}.json`);
    if (!res.ok) throw new Error(res.status);
    return res.json();
  }
  if (index.raw[id] === undefined) throw new Error('no record');
  const recs = await fetchPack(index.rawPacks[index.raw[id]], 'json');
  return recs[id];
}

/** Every file a work's images and records come in, for offline play (the packs, or the single images). */
export function assetUrls(works) {
  if (!index) return works.map((w) => `data/${w.image}`);
  return ['data/packs/index.json', ...index.imagePacks.map((n) => `data/packs/${n}`), ...index.rawPacks.map((n) => `data/packs/${n}`)];
}

/**
 * A work's image URL once its image is there (its pack fetched), for drawing on a canvas or embedding
 * in a page: a Blob URL made from the pack's bytes (same origin, so a canvas drawn with it stays
 * clean), or the single file, unpacked.
 */
export async function imageReady(w) {
  if (!index || !index.images[w.id]) return `data/${w.image}`;
  if (!urls.has(w.id)) await loadImagePack(index.images[w.id][0]);
  return urls.get(w.id) || `data/${w.image}`;
}
