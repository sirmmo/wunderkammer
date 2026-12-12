// The works' words as text. Some open-collection records carry markup in their titles: the Met's
// "Ceremonial Arrowhead (&lt;i&gt;Yanone&lt;/i&gt;)" has its italics escaped once. Every work is
// made clean once, when its engine is loaded or a find is registered (cleanEngine, cleanWork):
// entities decoded, tags dropped, so that every place a title is shown (cards, tooltips, the plan,
// the ledger, the exports) has plain text, escaped as any other text. The italic words of a title
// are kept apart (`title_parts`, [{ t, i }]), as text, for titleHTML() to set in italics where the
// page wants them. Raw data never reaches innerHTML.

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', eacute: 'é', egrave: 'è', agrave: 'à', ouml: 'ö', uuml: 'ü', auml: 'ä' };
const ITALIC = new Set(['i', 'em', 'cite', 'var', 'dfn']);
const FIELDS = ['title', 'maker', 'medium', 'date', 'museum', 'credit', 'source_type', 'source_culture', 'source_place', 'source_medium'];

/** Entities decoded (twice at most: some records are escaped twice). */
export function decodeEntities(s) {
  let out = String(s ?? '');
  for (let k = 0; k < 2 && /&(#\d+|#x[\da-f]+|[a-z]+);/i.test(out); k++) {
    out = out.replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, (m, e) => {
      if (e[0] === '#') {
        const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(n) && n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '';
      }
      return NAMED[e.toLowerCase()] ?? m;
    });
  }
  return out;
}

/** A text with markup as plain text and its parts: { text, parts: [{ t, i }] } (italics from <i>, <em>, <cite>). */
export function cleanText(s) {
  const raw = decodeEntities(s);
  const parts = [];
  let italic = 0;
  let at = 0;
  const push = (t) => {
    if (!t) return;
    const i = italic > 0;
    const last = parts[parts.length - 1];
    if (last && last.i === i) last.t += t; else parts.push({ t, i });
  };
  for (const m of raw.matchAll(/<\s*(\/?)\s*([a-z][a-z0-9]*)\b[^<>]*>/gi)) {
    push(raw.slice(at, m.index));
    at = m.index + m[0].length;
    const tag = m[2].toLowerCase();
    if (ITALIC.has(tag)) italic = Math.max(0, italic + (m[1] ? -1 : 1));
    else if (tag === 'br' || tag === 'p') push(' ');
  }
  push(raw.slice(at));
  for (const p of parts) p.t = p.t.replace(/[\s ]+/g, ' ');
  if (parts.length) { parts[0].t = parts[0].t.replace(/^ +/, ''); parts[parts.length - 1].t = parts[parts.length - 1].t.replace(/ +$/, ''); }
  const kept = parts.filter((p) => p.t);
  return { text: kept.map((p) => p.t).join(''), parts: kept };
}

/** A work made clean (in place): its words as plain text, its title's italics apart. Returns the work. */
export function cleanWork(w) {
  if (!w || w.clean) return w;
  for (const f of FIELDS) {
    const v = w[f];
    if (typeof v !== 'string' || !/[<&]/.test(v)) continue;
    const c = cleanText(v);
    w[f] = c.text;
    // (kept out of the work's own record: exports and saves see only the clean text)
    if (f === 'title' && c.parts.some((p) => p.i)) Object.defineProperty(w, 'title_parts', { value: c.parts, enumerable: false, configurable: true });
  }
  Object.defineProperty(w, 'clean', { value: true, enumerable: false });
  return w;
}

/** Every work an engine knows (its game's, its deck's, its campaign's), made clean. */
export function cleanEngine(engine) {
  for (const w of engine.game?.works || []) cleanWork(w);
  for (const w of engine.works?.values?.() || []) cleanWork(w);
  for (const w of engine.campaign?.works?.values?.() || []) cleanWork(w);
  return engine;
}

/** A work's title as safe HTML: every part escaped, the italic ones in <i>. */
export function titleHTML(w, esc) {
  if (!w.title_parts) return esc(w.title);
  return w.title_parts.map((p) => (p.i ? `<i>${esc(p.t)}</i>` : esc(p.t))).join('');
}
