// Exporting a collection: from the end of a game (your cabinet, or any other at the table) and from
// the campaign (the museum's holdings, hung, stored and lent). OpenCurator makes the data
// (vendor/opencurator/src/export.js: CSV, JSON, an IIIF collection); this file makes the look: a
// catalogue to print, laid out as an eighteenth-century sale catalogue in the game's IM Fell type,
// and a picture of the cabinet's plan. Every file is made here, in the page, from what is already
// loaded (the works' images come from the packs, same origin, so the canvas stays clean), and saved
// through a Blob link named after the cabinet and the date. Where a game site's frame does not let a
// page save files, the dialog offers the same file in a new tab.
import { titleHTML } from './titles.js';
import { collectionRows, collectionJson, toCsv, iiifCollection, exportName, ownFacets, objectPage, citation } from '../vendor/opencurator/src/export.js';
import { imageReady } from './assets.js';
import { el, esc, roman, fmtDate } from './util.js';
import { CABINETS, SHAPE_PATHS, crestSvg } from './cabinets.js';

/** Where the IIIF ids are made (they name the manifests; the file holds them). */
const IIIF_BASE = 'https://ingmmo.com/wunderkammer/iiif/';
const FONTS = { fell: 'fonts/im-fell-english.woff2', fellItalic: 'fonts/im-fell-english-italic.woff2', sc: 'fonts/im-fell-english-sc.woff2', pica: 'fonts/im-fell-dw-pica.woff2', picaItalic: 'fonts/im-fell-dw-pica-italic.woff2' };
const today = () => new Date().toISOString().slice(0, 10);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ORD = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
const NUMS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const word = (n) => NUMS[n] || String(n);

/** Whether the page runs in another site's frame (itch.io, Wavedash), where saving a file may be refused. */
const framed = () => { try { return window.top !== window.self; } catch { return true; } };

/** Reads a Blob or a URL as a data: URL (to embed fonts and plates in the catalogue). */
async function dataUrl(src) {
  const blob = src instanceof Blob ? src : await (await fetch(src)).blob();
  return new Promise((ok, fail) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = fail; r.readAsDataURL(blob); });
}
const loadImage = (url) => new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = url; });

export function initExport(page) {
  const { engine } = page;
  const sources = engine.game.sources || {};
  const tags = ownFacets(engine.world);
  let current = null;
  let last = null;   // the last file made: { blob, name, view }

  // ----------------------------------------------------------------------------------- the dialog

  function dialog() {
    let d = document.getElementById('export-dialog');
    if (d) return d;
    d = el('dialog', { id: 'export-dialog', class: 'menu-dialog export-dialog', 'aria-labelledby': 'export-title' });
    d.innerHTML = `<form method="dialog"><button class="close" aria-label="Close">×</button></form>
      <p class="eyebrow">Export</p>
      <h2 id="export-title"></h2>
      <p class="hint" id="export-sub"></p>
      <div class="export-list">
        <button type="button" class="export-opt" data-f="catalogue"><b>A catalogue to print</b><small>As a sale catalogue of the 1740s: a title page, each room's works with their plates, the sources. Print it, or save it as a PDF.</small></button>
        <button type="button" class="export-opt" data-f="png"><b>A picture of the cabinet</b><small>The plan with its works, the name and the score, as a PNG to share.</small></button>
        <button type="button" class="export-opt" data-f="csv"><b>A spreadsheet (CSV)</b><small>One row per work: where it hangs, and its full open-data record. Opens in any spreadsheet.</small></button>
        <button type="button" class="export-opt" data-f="json"><b>The data (JSON)</b><small>The cabinet and every work's record, for programs.</small></button>
        <button type="button" class="export-opt" data-f="iiif"><b>An IIIF collection</b><small>A IIIF Presentation 3 collection of the works' manifests, for viewers such as Mirador; the images come from the museums' own IIIF servers.</small></button>
      </div>
      <label class="o-field export-paper">Paper for the catalogue
        <select id="export-paper"><option value="A4">A4</option><option value="letter">US Letter</option></select>
      </label>
      <p class="export-done" id="export-done" role="status" aria-live="polite"></p>`;
    d.addEventListener('click', (e) => {
      if (e.target === d) { d.close(); return; }
      const b = e.target.closest('[data-f]');
      if (b) make(b.dataset.f, b);
    });
    document.body.append(d);
    try { if (/^en-US$/i.test(navigator.language)) d.querySelector('#export-paper').value = 'letter'; } catch { /* */ }
    return d;
  }

  /** Opens the export menu for a cabinet (see quickCabinet in main.js, exportMuseum in campaign.js). */
  function open(cab) {
    if (!cab) return;
    current = { ...cab, date: today() };
    const d = dialog();
    d.querySelector('#export-title').textContent = cab.own && cab.kind === 'quick' ? 'Your cabinet' : cab.name;
    d.querySelector('#export-sub').textContent = `${cab.name}${cab.city ? `, ${cab.city}` : ''} · ${cab.works.length} works · ${scoreText(cab)} · seed ${cab.seed}`;
    d.querySelector('#export-done').replaceChildren();
    if (!d.open) d.showModal();
  }

  const scoreText = (cab) => (cab.kind === 'campaign' ? `${cab.scoreName === 'standing' ? 'a standing of' : 'a quality of'} ${cab.score}` : `${cab.score} points`);
  const meta = (cab) => ({ name: cab.name, city: cab.city || '', seed: cab.seed, score: cab.score, date: cab.date });

  async function make(f, btn) {
    const cab = current;
    const done = document.getElementById('export-done');
    btn.disabled = true;
    done.textContent = 'Making it…';
    try {
      let file;
      if (f === 'csv') file = { blob: new Blob([toCsv(collectionRows({ works: cab.works, sources, cabinet: meta(cab), tags: cab.engine ? ownFacets(cab.engine.world) : tags }))], { type: 'text/csv;charset=utf-8' }), name: exportName(meta(cab), 'csv'), view: 'text/plain;charset=utf-8' };
      else if (f === 'json') file = { blob: new Blob([JSON.stringify({ game: 'Wunderkammer', kind: cab.kind, ...collectionJson({ works: cab.works, sources, cabinet: meta(cab), tags: cab.engine ? ownFacets(cab.engine.world) : tags, generator: 'Wunderkammer (OpenCurator)' }) }, null, 2)], { type: 'application/json' }), name: exportName(meta(cab), 'json'), view: 'text/plain;charset=utf-8' };
      else if (f === 'iiif') file = { blob: new Blob([JSON.stringify(await iiif(cab), null, 2)], { type: 'application/ld+json;profile="http://iiif.io/api/presentation/3/context.json"' }), name: exportName(meta(cab), 'iiif.json'), view: 'text/plain;charset=utf-8' };
      else if (f === 'png') file = { blob: await picture(cab), name: exportName(meta(cab), 'png') };
      else if (f === 'catalogue') {
        const paper = document.getElementById('export-paper').value;
        const html = await catalogue(cab, { paper });
        file = { blob: new Blob([html], { type: 'text/html;charset=utf-8' }), name: exportName(meta(cab), 'html'), html };
      }
      last = file;
      if (f === 'catalogue') {
        printHtml(file.html);
        done.replaceChildren(`The catalogue is ready: choose “Save as PDF” in the print dialog for a PDF. `, action('Save the page', () => save(file)), ' ', action('Open it in a new tab', () => view(file)));
      } else {
        save(file);
        done.replaceChildren(`Sent to the browser as ${file.name}. `, framed() ? 'If this game site\'s frame kept it from saving, ' : 'Nothing saved? ', action('open it in a new tab', () => view(file)), '.');
      }
    } catch (e) {
      console.error(e);
      done.textContent = `It could not be made: ${e.message}`;
    } finally {
      btn.disabled = false;
    }
  }

  const action = (text, fn) => { const b = el('button', { type: 'button', class: 'linkish' }, text); b.addEventListener('click', fn); return b; };

  /** Saves a file through a Blob link (the browser's download). */
  function save(file) {
    const url = URL.createObjectURL(file.blob);
    const a = el('a', { href: url, download: file.name, hidden: true });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 120000);
  }

  /** The same file in a new tab (a page or a picture shows; data shows as text), for frames that refuse downloads. */
  function view(file) {
    const blob = file.view ? new Blob([file.blob], { type: file.view }) : file.blob;
    const url = URL.createObjectURL(blob);
    const w = window.open(url, '_blank', 'noopener');
    if (!w) page.toast('The browser did not open a new tab: allow pop-ups for this page, or play the game on its own page.', 5200);
    setTimeout(() => URL.revokeObjectURL(url), 300000);
  }

  /** Prints a page from a hidden frame (the browser's print dialog, where "Save as PDF" is). */
  function printHtml(html) {
    document.getElementById('export-print')?.remove();
    const f = el('iframe', { id: 'export-print', title: 'The catalogue, to print', style: 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0' });
    f.srcdoc = html;
    f.addEventListener('load', async () => {
      try { await f.contentDocument.fonts.ready; await Promise.all([...f.contentDocument.images].map((i) => i.decode().catch(() => null))); } catch { /* */ }
      try { f.contentWindow.focus(); f.contentWindow.print(); } catch { view(last); }
    }, { once: true });
    document.body.append(f);
  }

  // ----------------------------------------------------------------------------------- IIIF

  async function iiif(cab) {
    const sizes = {};
    await Promise.all(cab.works.map(async (x) => {
      try { const i = await loadImage(await imageReady(x.work)); sizes[x.work.id] = { width: 1000, height: Math.round((1000 * i.naturalHeight) / Math.max(1, i.naturalWidth)) }; } catch { /* the default size */ }
    }));
    return iiifCollection({ works: cab.works, sources, cabinet: meta(cab), base: IIIF_BASE, sizes });
  }

  // ----------------------------------------------------------------------------------- the picture

  /** The cabinet's plan with its works, its name and score, on a canvas: a PNG. */
  async function picture(cab) {
    await document.fonts.load('48px Fell').catch(() => null);
    await document.fonts.load('28px "Fell SC"').catch(() => null);
    const G = cab.grid;
    const W = 1400;
    const pad = 70;
    const cell = Math.floor(Math.min(190, (W - 2 * pad) / G.width));
    const planW = cell * G.width;
    const planH = cell * G.height;
    const head = 250;
    const H = head + planH + 150;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    // Laid paper, a gilt rule.
    g.fillStyle = '#f2e7cd'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(139,113,90,0.12)'; g.lineWidth = 1;
    for (let y = 0; y < H; y += 9) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke(); }
    const gilt = g.createLinearGradient(0, 0, W, H);
    for (const [o, c] of [[0, '#6f4f17'], [0.22, '#d9bb6a'], [0.45, '#9b7426'], [0.62, '#f0d88f'], [0.8, '#a17a2b'], [1, '#6a4a14']]) gilt.addColorStop(o, c);
    g.strokeStyle = gilt; g.lineWidth = 10; g.strokeRect(18, 18, W - 36, H - 36);
    g.strokeStyle = '#57402f'; g.lineWidth = 1.5; g.strokeRect(32, 32, W - 64, H - 64);
    // The crest and the name.
    const cx = W / 2;
    if (cab.crest !== null && cab.crest !== undefined) drawCrest(g, cab.crest, cx - 36, 52, 72);
    else { g.fillStyle = '#7c1f28'; g.beginPath(); g.arc(cx, 90, 34, 0, Math.PI * 2); g.fill(); g.fillStyle = '#f3dfb0'; g.font = '44px Fell, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('W', cx, 92); }
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#2a1a12';
    fitText(g, cab.name, 'Fell, Georgia, serif', 58, W - 2 * pad, cx, 188);
    g.fillStyle = '#57402f';
    const sub = [cab.city, scoreText(cab), cab.place && cab.of > 1 ? `${ORD(cab.place)} of ${cab.of}` : null, cab.kind === 'campaign' && cab.year ? `anno ${roman(cab.year)}` : null].filter(Boolean).join('  ·  ');
    fitText(g, sub, '"Fell SC", Fell, Georgia, serif', 30, W - 2 * pad, cx, 230);
    // The plan.
    const x0 = (W - planW) / 2; const y0 = head + 10;
    g.fillStyle = '#efe1bf'; g.fillRect(x0 - 14, y0 - 14, planW + 28, planH + 28);
    const imgs = new Map();
    await Promise.all(cab.works.filter((x) => x.cell !== undefined).map(async (x) => { try { imgs.set(x.cell, await loadImage(await imageReady(x.work))); } catch { /* an empty frame */ } }));
    for (const c of G.cells) {
      const x = x0 + c.x * cell; const y = y0 + c.y * cell;
      // The floor, a pale board with a faint line; a work in a gilt frame inset on it.
      g.fillStyle = c.spot >= 0 ? '#f0e2bf' : '#f7eedb'; g.fillRect(x, y, cell, cell);
      g.strokeStyle = 'rgba(59,38,26,0.18)'; g.lineWidth = 1; g.setLineDash([5, 4]); g.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1); g.setLineDash([]);
      const id = cab.cells[c.i];
      if (!id) continue;
      const m = Math.round(cell * 0.09);
      const fr = Math.max(5, Math.round(cell * 0.045));
      g.fillStyle = 'rgba(40,20,10,0.25)'; g.fillRect(x + m + 3, y + m + 4, cell - 2 * m, cell - 2 * m);
      g.fillStyle = gilt; g.fillRect(x + m, y + m, cell - 2 * m, cell - 2 * m);
      g.fillStyle = '#22160f'; g.fillRect(x + m + fr, y + m + fr, cell - 2 * m - 2 * fr, cell - 2 * m - 2 * fr);
      const im = imgs.get(c.i);
      if (im) {
        const bw = cell - 2 * m - 2 * fr - 4; const bh = bw;
        const k = Math.min(bw / im.naturalWidth, bh / im.naturalHeight);
        const w = im.naturalWidth * k; const h = im.naturalHeight * k;
        g.drawImage(im, x + m + fr + 2 + (bw - w) / 2, y + m + fr + 2 + (bh - h) / 2, w, h);
      }
    }
    // Walls between rooms, and round the plan.
    g.strokeStyle = '#3b261a'; g.lineCap = 'square';
    const at = (cx2, cy2) => (cx2 < 0 || cy2 < 0 || cx2 >= G.width || cy2 >= G.height ? -1 : G.at[cy2 * G.width + cx2]);
    for (const c of G.cells) {
      const x = x0 + c.x * cell; const y = y0 + c.y * cell;
      for (const [dx, dy, ax, ay, bx, by] of [[0, -1, 0, 0, 1, 0], [1, 0, 1, 0, 1, 1], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1]]) {
        const n = at(c.x + dx, c.y + dy);
        const wall = n < 0 || G.cells[n].room !== c.room || !G.neighbours[c.i].includes(n);
        if (!wall) continue;
        g.lineWidth = n < 0 ? 9 : 7;
        g.beginPath(); g.moveTo(x + ax * cell, y + ay * cell); g.lineTo(x + bx * cell, y + by * cell); g.stroke();
      }
    }
    // The rooms' names, on their top walls.
    g.font = '22px "Fell SC", Fell, Georgia, serif';
    for (const r of G.rooms) {
      const cs = r.cells.map((i) => G.cells[i]);
      const top = Math.min(...cs.map((c) => c.y));
      const row = cs.filter((c) => c.y === top);
      const mx = x0 + ((Math.min(...row.map((c) => c.x)) + Math.max(...row.map((c) => c.x)) + 1) / 2) * cell;
      const label = r.name.replace(/^The /, '');
      const tw = g.measureText(label).width + 16;
      g.fillStyle = '#efe1bf'; g.fillRect(mx - tw / 2, y0 + top * cell - 13, tw, 24);
      g.fillStyle = '#57402f'; g.fillText(label, mx, y0 + top * cell + 6);
    }
    // The foot.
    g.fillStyle = '#8b715a';
    g.font = 'italic 24px Pica, Fell, Georgia, serif';
    g.fillText(`${cab.works.length} works from the world's open collections · seed ${cab.seed} · ${cab.date}`, cx, H - 92);
    g.font = '26px "Fell SC", Fell, Georgia, serif'; g.fillStyle = '#7c1f28';
    g.fillText('Wunderkammer', cx, H - 56);
    return new Promise((ok, fail) => cv.toBlob((b) => (b ? ok(b) : fail(new Error('the picture could not be drawn'))), 'image/png'));
  }

  function fitText(g, text, family, size, max, x, y) {
    let s = size;
    do { g.font = `${s}px ${family}`; s -= 2; } while (g.measureText(text).width > max && s > 14);
    g.fillText(text, x, y);
  }

  function drawCrest(g, seat, x, y, w) {
    const c = CABINETS[seat] || CABINETS[0];
    const k = w / 100;
    g.save();
    g.translate(x, y); g.scale(k, k);
    const p = new Path2D(SHAPE_PATHS[c.shape]);
    g.fillStyle = c.colour; g.fill(p);
    g.strokeStyle = '#d9bb6a'; g.lineWidth = 4; g.stroke(p);
    g.fillStyle = '#fbefd6'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = `${c.crest.length > 1 ? 34 : 46}px "Fell SC", Fell, Georgia, serif`;
    g.fillText(c.crest, 50, c.shape === 'lozenge' || c.shape === 'oval' ? 70 : 62);
    g.restore();
  }

  // ----------------------------------------------------------------------------------- the catalogue

  async function catalogue(cab, { paper = 'A4' } = {}) {
    const fonts = {};
    await Promise.all(Object.entries(FONTS).map(async ([k, u]) => { try { fonts[k] = await dataUrl(u); } catch { fonts[k] = ''; } }));
    const plates = {};
    await Promise.all(cab.works.map(async (x) => { try { plates[x.work.id] = await dataUrl(await imageReady(x.work)); } catch { plates[x.work.id] = ''; } }));
    return catalogueHtml(cab, { fonts, plates, paper, sources });
  }

  return { open, picture, catalogue, iiif, get last() { return last; }, catalogueHtml: (cab, o) => catalogueHtml(cab, { sources, ...o }) };
}

/** The catalogue's page as HTML: a title page, the rooms' works with their plates, the sources and licences. */
export function catalogueHtml(cab, { fonts = {}, plates = {}, paper = 'A4', sources = {} }) {
  const d = new Date(`${cab.date}T12:00:00`);
  const printed = Number.isNaN(d.getTime()) ? cab.date : `the ${ORD(d.getDate())} of ${MONTHS[d.getMonth()]}, ${roman(d.getFullYear())}`;
  const font = (name, url, style = 'normal') => (url ? `@font-face { font-family: '${name}'; src: url('${url}') format('woff2'); font-style: ${style}; }` : '');
  // The works by room, in the order of the plan; then the storeroom and the loans.
  const groups = [];
  const byRoom = new Map();
  cab.works.forEach((x, i) => {
    const k = x.room || (x.status === 'hung' ? 'The cabinet' : 'Elsewhere');
    if (!byRoom.has(k)) { byRoom.set(k, []); groups.push(k); }
    byRoom.get(k).push({ ...x, no: i + 1 });
  });
  const maker = (w) => (w.maker === 'unknown' ? 'Maker unknown' : w.maker);
  const link = (href, text = href) => `<a href="${esc(href)}">${esc(text)}</a>`;
  const entry = (x) => {
    const w = x.work;
    const page = objectPage(w);
    return `<article class="lot">
      <figure class="plate">${plates[w.id] ? `<img src="${plates[w.id]}" alt="${esc(w.title)}">` : '<span class="noplate">no plate</span>'}<figcaption>Plate ${roman(x.no)}</figcaption></figure>
      <div class="lot-text">
        <p class="lot-no">No. ${x.no}.</p>
        <h3>${titleHTML(w, esc)}</h3>
        <p class="by">${esc(maker(w))}<span class="date">, ${esc(fmtDate(w))}</span>.</p>
        ${w.medium ? `<p class="medium">${esc(w.medium)}.</p>` : ''}
        <p class="held">${esc(w.museum || 'Museum unknown')}${w.accession ? `, ${esc(w.accession)}` : ''}${x.status === 'hung' && x.place ? ` <span class="where">(place ${x.place})</span>` : x.status !== 'hung' ? ` <span class="where">(${esc(x.status)})</span>` : ''}.</p>
        <p class="refs">${page ? `<span>See it at ${link(page, w.museum && w.museum !== 'unknown' ? w.museum : 'the museum')}: <span class="url">${esc(page)}</span></span>` : ''}${w.qid ? `<span>Wikidata ${link(`https://www.wikidata.org/wiki/${w.qid}`, w.qid)}</span>` : ''}<span>${w.image ? `Image: ${esc(w.image_licence)}` : 'Image in copyright: not reproduced'}</span></p>
      </div>
    </article>`;
  };
  const credits = cab.works.map((x, i) => `<li><b>${i + 1}.</b> <i>${esc(x.work.title)}</i>. ${x.work.image ? `Image: ${x.work.image_page ? link(x.work.image_page, x.work.image_credit) : esc(x.work.image_credit)} (${esc(x.work.image_licence)}).` : `No image: in copyright${x.work.rights_reason ? ` (${esc(x.work.rights_reason)})` : ''}.`} ${esc(citation(x.work, sources))}</li>`).join('');
  const used = [...new Set(cab.works.map((x) => x.work.source))];
  const crest = cab.crest !== null && cab.crest !== undefined ? crestSvg(cab.crest, 84) : '<span class="mark">W</span>';
  const roomsN = groups.filter((g) => byRoom.get(g).some((x) => x.status === 'hung')).length;
  const what = cab.kind === 'campaign' ? 'Museum' : 'Cabinet of Curiosities';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>A Catalogue of ${esc(cab.name)}</title>
<style>
${font('Fell', fonts.fell)}${font('Fell', fonts.fellItalic, 'italic')}${font('Fell SC', fonts.sc)}${font('Pica', fonts.pica)}${font('Pica', fonts.picaItalic, 'italic')}
@page { size: ${paper === 'letter' ? 'letter' : 'A4'}; margin: 17mm 16mm 19mm; @bottom-center { content: counter(page); font-family: 'Fell', Georgia, serif; font-size: 10pt; color: #57402f; } }
@page :first { @bottom-center { content: none; } }
:root { --ink: #2a1a12; --ink-2: #57402f; --ink-3: #8b715a; --rule: #b89c74; --claret: #7c1f28; --paper: #f7eedb; }
* { box-sizing: border-box; }
html { background: #d8c398; }
body { margin: 0; color: var(--ink); font-family: 'Pica', 'Fell', Georgia, serif; font-size: 11pt; line-height: 1.4; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.sheet { background: var(--paper); width: min(190mm, 100% - 24px); margin: 14px auto; padding: 16mm 15mm; box-shadow: 0 4px 18px rgba(60, 35, 15, 0.25); }
a { color: inherit; text-decoration: none; border-bottom: 0.5pt dotted var(--ink-3); }
.title-page { text-align: center; display: flex; flex-direction: column; justify-content: center; min-height: 240mm; }
.title-page p { margin: 0.25em 0; }
.t-a { font-family: 'Fell SC', 'Fell', serif; letter-spacing: 0.3em; font-size: 14pt; }
.t-cat { font-family: 'Fell', serif; font-size: 40pt; letter-spacing: 0.12em; line-height: 1; margin: 0.15em 0 !important; }
.t-of { font-style: italic; font-size: 13pt; }
.t-what { font-family: 'Fell SC', 'Fell', serif; font-size: 17pt; letter-spacing: 0.12em; }
.t-name { font-family: 'Fell', serif; font-size: 30pt; line-height: 1.1; color: var(--claret); margin: 0.2em 0 !important; }
.t-city { font-style: italic; font-size: 14pt; }
.t-crest { margin: 7mm auto 5mm; }
.t-crest .mark { display: inline-grid; place-items: center; width: 22mm; height: 22mm; border-radius: 50%; background: var(--claret); color: #f3dfb0; font: 30pt 'Fell', serif; }
.t-body { max-width: 120mm; margin: 0 auto !important; font-size: 12pt; }
.t-score { font-family: 'Fell SC', 'Fell', serif; letter-spacing: 0.08em; font-size: 13pt; margin-top: 4mm !important; }
.rule { width: 60mm; margin: 6mm auto; border: 0; border-top: 1.5pt solid var(--ink); border-bottom: 0.5pt solid var(--ink); height: 2.5pt; }
.orn { font-size: 18pt; color: var(--ink-2); }
.t-foot { font-size: 10.5pt; color: var(--ink-2); }
.t-foot .imp { font-family: 'Fell SC', 'Fell', serif; letter-spacing: 0.1em; }
h2.room { font-family: 'Fell SC', 'Fell', serif; font-weight: normal; letter-spacing: 0.14em; text-align: center; font-size: 15pt; margin: 4mm 0 1mm; break-after: avoid; page-break-after: avoid; }
p.room-note { text-align: center; font-style: italic; color: var(--ink-2); margin: 0 0 4mm; font-size: 10.5pt; break-after: avoid; page-break-after: avoid; }
h2.room::before, h2.room::after { content: ' ❦ '; color: var(--ink-3); }
.lot { display: grid; grid-template-columns: 44mm minmax(0, 1fr); gap: 5mm; padding: 3.2mm 0; border-top: 0.5pt solid var(--rule); break-inside: avoid; page-break-inside: avoid; }
.plate { margin: 0; text-align: center; }
.plate img { display: block; max-width: 44mm; max-height: 46mm; margin: 0 auto; border: 0.75pt solid var(--ink-2); outline: 2pt solid #e9dab8; outline-offset: -3pt; }
.plate .noplate { display: grid; place-items: center; height: 30mm; border: 0.5pt dashed var(--rule); color: var(--ink-3); font-style: italic; }
.plate figcaption { font-family: 'Fell SC', 'Fell', serif; font-size: 8.5pt; letter-spacing: 0.1em; color: var(--ink-3); margin-top: 1mm; }
.lot-text p { margin: 0 0 0.6mm; }
.lot-no { font-family: 'Fell', serif; font-size: 12pt; color: var(--claret); }
.lot-text h3 { font-family: 'Fell', serif; font-style: italic; font-weight: normal; font-size: 13.5pt; line-height: 1.2; margin: 0 0 1mm; }
.by { font-family: 'Fell SC', 'Fell', serif; letter-spacing: 0.03em; }
.by .date { font-family: 'Pica', serif; letter-spacing: 0; }
.medium, .held { color: var(--ink-2); }
.where { font-style: italic; }
.refs { font-size: 9pt; color: var(--ink-2); margin-top: 1mm !important; }
.refs > span { display: block; }
.refs .url { word-break: break-all; color: var(--ink-3); }
.sources { break-before: page; page-break-before: always; }
.sources h2 { font-family: 'Fell SC', 'Fell', serif; font-weight: normal; letter-spacing: 0.14em; text-align: center; font-size: 15pt; margin: 0 0 4mm; }
.sources h3 { font-family: 'Fell SC', 'Fell', serif; font-weight: normal; letter-spacing: 0.08em; font-size: 12pt; margin: 5mm 0 1.5mm; }
.sources ul, .sources ol { margin: 0; padding-left: 5mm; }
.sources li { margin-bottom: 1mm; font-size: 9.5pt; break-inside: avoid; page-break-inside: avoid; }
.sources ol.credits { list-style: none; padding: 0; }
.sources p { font-size: 10pt; }
@media print {
  html, body { background: #fff; }
  .sheet { width: auto; margin: 0; padding: 0; box-shadow: none; background: none; }
  .title-page { min-height: ${paper === 'letter' ? '235mm' : '255mm'}; break-after: page; page-break-after: always; }
  a { border: 0; }
}
</style></head>
<body>
<section class="sheet title-page">
  <p class="t-a">A</p>
  <p class="t-cat">CATALOGUE</p>
  <p class="t-of">of the curious and valuable</p>
  <p class="t-what">${what}</p>
  <p class="t-of">known as</p>
  <p class="t-name">${esc(cab.name)}</p>
  ${cab.city ? `<p class="t-city">at ${esc(cab.city)}</p>` : ''}
  <div class="t-crest">${crest}</div>
  <p class="t-body">Containing ${word(cab.works.length)} works of art and of nature, from the collections of the whole world${roomsN ? `, disposed in ${word(roomsN)} room${roomsN === 1 ? '' : 's'}` : ''}; with a plate of every one, its maker, its date and materials, and where it may be seen at this day.</p>
  <p class="t-score">${cab.kind === 'campaign' ? (cab.scoreName === 'standing' ? (cab.long ? `Its standing on retiring, anno ${roman(cab.year)}: ${cab.score}` : `Its standing in MDCCCL: ${cab.score}`) : `Its quality, anno ${roman(cab.year || 1750)}: ${cab.score}`) : `Reckoned at ${cab.score} points`}${cab.place && cab.of > 1 ? `, the ${ORD(cab.place)} of ${word(cab.of)}` : ''}</p>
  <hr class="rule">
  <p class="t-foot">Drawn from the game of <span class="imp">Wunderkammer</span>, seed <i>${esc(cab.seed)}</i>.</p>
  <p class="t-foot">Printed ${esc(printed)}.</p>
  <p class="orn">❦</p>
</section>
<section class="sheet entries">
${groups.map((g) => `<h2 class="room">${esc(g)}</h2>
<p class="room-note">${byRoom.get(g).length} work${byRoom.get(g).length === 1 ? '' : 's'}${byRoom.get(g)[0].status === 'stored' ? ', in the storeroom' : byRoom.get(g)[0].status === 'lent' ? ', lent to other houses' : ''}</p>
${byRoom.get(g).map(entry).join('\n')}`).join('\n')}
</section>
<section class="sheet sources">
  <h2>Of the Sources, and the Licences</h2>
  <p>Every work in this catalogue is real, and is held today by the museum named in its entry. Their data come from collections that give them to everyone (CC0), and their images are in the public domain; the plates are small copies, as the game keeps them.</p>
  <h3>The collections</h3>
  <ul>${used.map((s) => `<li><b>${esc(sources[s]?.name || s)}</b>${sources[s]?.licence ? `: ${esc(sources[s].licence)}` : ''}${sources[s]?.url ? `. ${link(sources[s].url)}` : ''}</li>`).join('')}</ul>
  <h3>The dataset</h3>
  <p><i>Wunderkammer artworks dataset</i>, built with the OpenCurator dataset builder. CC0. ${link('https://github.com/sirmmo/wunderkammer')} (data/export/).</p>
  <h3>Each work, its image and its citation</h3>
  <ol class="credits">${credits}</ol>
  <h3>The type</h3>
  <p>IM Fell English, English SC and DW Pica, by Igino Marini, after the types given to Oxford by Dr John Fell (SIL Open Font License).</p>
  <p class="orn" style="text-align:center">FINIS</p>
</section>
</body></html>
`;
}

