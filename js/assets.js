// The works' images and raw records, from packs (tools/pack-assets.mjs): a few hundred files
// instead of one per work, as itch.io requires and every build uses. data/packs/index.json says
// where each work is; a pack is fetched the first time one of its works is needed, and each image
// becomes a Blob URL sliced from it. Until then an image shows a blank placeholder that names its
// work, and is swapped when its pack arrives. Without the index (in development, before packing),
// the single files in data/img/ and data/raw/ are read instead. An excavated find (js/finds.js)
// brings its own small drawing, in its record.
import { findPlaceholderUrl, langOf } from './finds.js';

let index = null;
const urls = new Map();       // work id -> Blob URL
const packs = new Map();      // pack name -> promise of its bytes (or records)
const PH = 'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%201%201%22%3E%3C!--wk:';
/** An excavated find's drawing comes in its own record, as a PNG or WebP data URI (js/finds.js checks it). */
const inline = (w) => typeof w.image === 'string' && /^data:image\/(png|webp);base64,/.test(w.image);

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

/** An image's URL now: its Blob URL, or a placeholder while its pack loads (or the single file, unpacked).
 *  A work still in copyright (the long set's data-only works, `image: null`) never has an image:
 *  its URL is the engraved empty frame of noImageUrl(), so every <img> shows it as it is. */
export function imageUrl(w) {
  if (inline(w)) return w.image;
  if (!w.image) return w.excavation ? findPlaceholderUrl(langOf()) : noImageUrl(w);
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
  if (!index) return works.filter((w) => w.image && !inline(w)).map((w) => `data/${w.image}`);
  return ['data/packs/index.json', ...index.imagePacks.map((n) => `data/packs/${n}`), ...index.rawPacks.map((n) => `data/packs/${n}`)];
}

/**
 * A work's image URL once its image is there (its pack fetched), for drawing on a canvas or embedding
 * in a page: a Blob URL made from the pack's bytes (same origin, so a canvas drawn with it stays
 * clean), or the single file, unpacked.
 */
export async function imageReady(w) {
  if (inline(w)) return w.image;
  if (!w.image) return w.excavation ? findPlaceholderUrl(langOf()) : noImageUrl(w);
  if (!index || !index.images[w.id]) return `data/${w.image}`;
  if (!urls.has(w.id)) await loadImagePack(index.images[w.id][0]);
  return urls.get(w.id) || `data/${w.image}`;
}

// ------------------------------------------------------------------------------------- no image
// Works still in copyright come with their data and no image (DATA.md). In their place: an empty
// frame, engraved in gilt lines on the dark of the case, with "Image in copyright" and the museum
// that holds the work. noImageUrl() is that frame as an SVG data URL (for any <img>: cards, thumbs,
// lots), noImageHTML() the same frame in HTML and CSS (.no-image in style.css), with the game's type
// and a link to the museum's page, for the full card.

const NI_CACHE = new Map();
const xml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

/** Splits a name into at most two lines of about `n` characters. */
function twoLines(text, n = 24) {
  const words = String(text).split(/\s+/);
  const lines = [''];
  for (const w of words) {
    const cur = lines[lines.length - 1];
    if (cur && (cur + ' ' + w).length > n && lines.length < 2) lines.push(w);
    else lines[lines.length - 1] = cur ? `${cur} ${w}` : w;
  }
  if (lines[1] && lines[1].length > n + 4) lines[1] = lines[1].slice(0, n + 2).replace(/\s+\S*$/, '') + '…';
  return lines;
}

/** Where a work can be seen: its museum's name ("the museum" when unknown). */
export const museumOf = (w) => (w.museum && w.museum !== 'unknown' ? w.museum : 'the museum');

/** The empty engraved frame of a work in copyright, as an SVG data URL. */
export function noImageUrl(w) {
  const key = museumOf(w);
  if (NI_CACHE.has(key)) return NI_CACHE.get(key);
  const gilt = '#c9a456', pale = '#f2e7cd', dim = '#8b715a';
  const lines = twoLines(key);
  // Engraver's hatching inside the frame, a double rule, corner rosettes, and the cartouche.
  const hatch = Array.from({ length: 30 }, (_, i) => `<line x1="${-60 + i * 14}" y1="44" x2="${-60 + i * 14 + 120}" y2="316"/>`).join('');
  const corner = (x, y) => `<g transform="translate(${x} ${y})"><circle r="9"/><circle r="4"/><path d="M-9 0h18M0-9v18"/></g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 360">
<defs><clipPath id="c"><rect x="44" y="44" width="212" height="272"/></clipPath></defs>
<g fill="none" stroke="${gilt}" stroke-width="2"><rect x="16" y="16" width="268" height="328"/><rect x="26" y="26" width="248" height="308" stroke-width="1"/><rect x="44" y="44" width="212" height="272" stroke-width="1.4"/></g>
<g stroke="${gilt}" stroke-width="0.6" opacity="0.28" clip-path="url(#c)">${hatch}</g>
<g fill="none" stroke="${gilt}" stroke-width="1.2">${corner(35, 35)}${corner(265, 35)}${corner(35, 325)}${corner(265, 325)}</g>
<g><rect x="58" y="128" width="184" height="104" rx="6" fill="#22160f" stroke="${gilt}" stroke-width="1.2"/><rect x="63" y="133" width="174" height="94" rx="4" fill="none" stroke="${gilt}" stroke-width="0.5"/></g>
<g font-family="'IM Fell English', 'Fell', Georgia, 'Times New Roman', serif" text-anchor="middle">
<text x="150" y="160" fill="${pale}" font-size="13" letter-spacing="1.5" textLength="164" lengthAdjust="spacingAndGlyphs">IMAGE IN COPYRIGHT</text>
<text x="150" y="182" fill="${dim}" font-size="13" font-style="italic">see it at</text>
${lines.map((l, i) => `<text x="150" y="${202 + i * 17}" fill="${pale}" font-size="14.5" font-style="italic">${xml(l)}</text>`).join('')}
</g></svg>`;
  const url = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  NI_CACHE.set(key, url);
  return url;
}

/** The same frame in HTML (style.css: .no-image), with a link to the work's page at its museum. */
export function noImageHTML(w, esc = xml) {
  const page = w.museum_url || (w.source !== 'wikidata' ? w.source_url : '') || w.source_url;
  const museum = museumOf(w);
  return `<div class="no-image" role="img" aria-label="${esc(`Image in copyright: see it at ${museum}`)}">
  <div class="ni-cartouche">
    <span class="ni-label">Image in copyright</span>
    <span class="ni-at">see it at</span>
    ${page ? `<a class="ni-museum" href="${esc(page)}" target="_blank" rel="noopener">${esc(museum)} ↗</a>` : `<span class="ni-museum">${esc(museum)}</span>`}
  </div>
  ${w.rights_reason ? `<p class="ni-why">${esc(w.rights_reason)}</p>` : ''}
</div>`;
}
