// The page of the excavated finds (js/finds.js has their rules): the title page's "Import a find
// register…", its dialog (a file chosen or dropped, read and checked here, kept in this browser;
// the registers kept, each to remove), and the two switches that bring the finds into play, each
// off until the player turns it on: in a game, mixed into the deck or as a dig's deck; in a
// campaign played alone, in the storeroom. Its words are Italian in an Italian browser, else
// English, as the game's. Nothing is uploaded: the file is read with FileReader, in the page.
// A player who comes from an OpenDorf realm's Academy (?from=opendorf) is offered the finds dug in
// that realm's ruins, as ArchaeoDig handed them on in this browser; nothing of it shows otherwise.
import { el, esc } from './util.js';
import { imageUrl } from './assets.js';
import { cleanText } from './titles.js';
import {
  parseCollection, readCollections, writeCollections, withCollection, withoutCollection, allFinds, say, langOf, MODES, LIMITS,
  opendorfLink, realmFinds, realmCollection, importRealm,
} from './finds.js';

const $ = (id) => document.getElementById(id);

/** Wires the import into the page; returns what main.js and campaign.js ask of it. */
export function initFinds({ engine, toast }) {
  const lang = langOf();
  const t = (p) => say(p, lang);
  let list = readCollections();

  // The words, in the page's language (index.html holds the English ones).
  const words = {
    'f-open': t('importing'), 'f-title': t('import'), 'f-lede': t('lede'), 'f-choose': t('choose'), 'f-drop-note': t('drop'),
    'f-kept-title': t('kept'), 'f-online': t('online'), 'f-quick-label': t('quick-toggle'), 'f-camp-label': t('camp-toggle'),
    'f-mode-mix': t('mode-mix'), 'f-mode-dig': t('mode-dig'),
  };
  for (const [id, text] of Object.entries(words)) if ($(id)) $(id).textContent = text;
  if (lang === 'it') $('f-dialog').setAttribute('lang', 'it');

  // ----------------------------------------------------------------------------------- the switches

  const finds = () => allFinds(list);
  const cPlayers = () => Number(document.querySelector('input[name=c-players]:checked')?.value || 1);
  const mode = () => document.querySelector('input[name=f-mode]:checked')?.value || 'mix';

  /** Shows the switches only when there are finds; the campaign's only for a museum played alone. */
  function sync() {
    const n = finds().length;
    $('f-count').textContent = n ? t({ code: 'count', n }) : '';
    $('f-quick-box').hidden = !n;
    $('f-camp-box').hidden = !n;
    if (!n) { $('f-quick').checked = false; $('f-camp').checked = false; }
    $('f-modes').disabled = !$('f-quick').checked;
    $('f-modes').hidden = !$('f-quick').checked;
    $('f-quick-note').textContent = $('f-quick').checked ? t(`mode-${mode()}-note`) : t({ code: 'quick-note', n });
    const alone = cPlayers() === 1;
    $('f-camp').disabled = !alone;
    if (!alone) $('f-camp').checked = false;
    $('f-camp-note').textContent = alone ? t({ code: 'camp-note', n }) : t('camp-alone');
  }
  for (const sel of ['input[name=players]', 'input[name=c-players]', 'input[name=f-mode]', 'input[name=mode]']) {
    document.querySelectorAll(sel).forEach((r) => r.addEventListener('change', sync));
  }
  $('f-quick').addEventListener('change', sync);

  // ----------------------------------------------------------------------------------- the dialog

  const status = (html, kind = '') => { const s = $('f-status'); s.className = `f-status ${kind}`; s.innerHTML = html; };

  function renderList() {
    const box = $('f-list');
    box.replaceChildren();
    if (!list.length) { box.append(el('p', { class: 'hint' }, t('none-kept'))); return; }
    for (const col of list) {
      const row = el('div', { class: 'f-reg', 'data-reg': col.id });
      const thumbs = el('div', { class: 'f-thumbs', 'aria-hidden': 'true' });
      for (const w of col.works.slice(0, 6)) thumbs.append(el('img', { src: imageUrl(w), alt: '', title: cleanText(w.title).text }));
      const meta = [t({ code: 'finds', n: col.works.length }), col.generator, col.built, col.source?.fictional ? t('fictional').toLowerCase() : ''].filter(Boolean).join(' · ');
      const head = el('div', { class: 'f-reg-head' }, el('b', {}, cleanText(col.title).text), el('small', {}, meta));
      const rm = el('button', { type: 'button', class: 'btn small warn', 'data-remove': col.id }, t('remove'));
      rm.addEventListener('click', () => {
        if (rm.dataset.sure !== '1') { rm.dataset.sure = '1'; rm.textContent = t('sure'); return; }
        const next = withoutCollection(list, col.id);
        const err = writeCollections(next);
        if (err) { status(esc(t(err)), 'bad'); return; }
        list = next;
        status(esc(t('removed')));
        renderList(); sync();
      });
      row.append(thumbs, head, rm);
      box.append(row);
    }
  }

  /** Reads a file's text: checks it, keeps it, says what happened (and what was left out). */
  function take(textOf, name) {
    const r = parseCollection(textOf, engine.world);
    const notes = r.warnings.length ? `<p>${esc(t({ code: 'left-out', n: r.warnings.length }))}</p><ul>${r.warnings.slice(0, 40).map((w) => `<li>${esc(t(w))}</li>`).join('')}${r.warnings.length > 40 ? '<li>…</li>' : ''}</ul>` : '';
    if (!r.collection) {
      status(`<p><b>${esc(name)}</b>: ${r.errors.map((e) => esc(t(e))).join(' ')}</p>${notes}`, 'bad');
      return;
    }
    const w = withCollection(list, r.collection);
    if (w.error) { status(`<p>${esc(t(w.error))}</p>`, 'bad'); return; }
    const err = writeCollections(w.list);
    if (err) { status(`<p>${esc(t(err))}</p>`, 'bad'); return; }
    list = w.list;
    status(`<p><b>${esc(t({ code: 'imported', n: r.collection.works.length, title: cleanText(r.collection.title).text }))}</b>${w.replaced ? ` ${esc(t('replaced'))}` : ''}</p>${notes}`, r.warnings.length ? 'warn' : 'good');
    renderList(); sync();
    toast(t({ code: 'imported', n: r.collection.works.length, title: cleanText(r.collection.title).text }), 3200);
  }

  function readFile(file) {
    if (!file) return;
    if (file.size > LIMITS.fileChars) { status(`<p><b>${esc(file.name)}</b>: ${esc(t({ code: 'too-big', size: `${(file.size / 1e6).toFixed(1)} MB`, max: `${LIMITS.fileChars / 1e6} MB` }))}</p>`, 'bad'); return; }
    status(esc(t('reading')));
    const fr = new FileReader();
    fr.onload = () => take(String(fr.result), file.name);
    fr.onerror = () => status(esc(t('unreadable')), 'bad');
    fr.readAsText(file);
  }

  $('f-file').addEventListener('change', (e) => { readFile(e.target.files[0]); e.target.value = ''; });
  const drop = $('f-drop');
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); readFile(e.dataTransfer?.files?.[0]); });
  $('f-open').addEventListener('click', () => { status(''); renderList(); $('f-dialog').showModal(); });
  $('f-dialog').addEventListener('click', (e) => { if (e.target === $('f-dialog')) $('f-dialog').close(); });
  sync();

  // ----------------------------------------------------------------------------------- from OpenDorf

  /** The realm's finds, offered: how many, from how many digs; brought in as registers, or a note that there are none yet. */
  function offerRealm(link) {
    const kept = realmFinds(link.realm);
    const realm = link.realmName || kept.name || link.realm || 'OpenDorf';
    const back = link.back || kept.back;
    const d = $('od-dialog');
    if (lang === 'it') d.setAttribute('lang', 'it');
    $('od-title').textContent = t('od-title');
    for (const a of [$('od-back'), $('od-back-in')]) {
      a.hidden = !back;
      if (!back) continue;
      a.href = back;
      a.textContent = t('od-back');
      a.title = t({ code: 'od-back-tip', realm });
    }
    const ready = kept.digs.map((x) => ({ x, r: realmCollection(link.realm, realm, x, engine.world) })).filter((y) => y.r.collection);
    const n = ready.reduce((k, y) => k + y.r.collection.works.length, 0);
    const odStatus = (html, kind = '') => { const e = $('od-status'); e.className = `f-status ${kind}`; e.innerHTML = html; };
    odStatus('');
    $('od-later').textContent = t('od-later');
    $('od-bring').textContent = t('od-bring');
    if (!n) {
      $('od-text').textContent = t({ code: 'od-none', realm });
      $('od-lede').textContent = '';
      $('od-bring').hidden = true;
      $('od-later').textContent = 'OK';
    } else {
      $('od-text').textContent = t({ code: ready.length === 1 ? 'od-offer-1' : 'od-offer', realm, n, m: ready.length });
      $('od-lede').textContent = t('od-offer-lede');
      $('od-bring').hidden = false;
      $('od-bring').disabled = false;
      $('od-bring').onclick = () => {
        const r = importRealm(list, link.realm, realm, ready.map((y) => y.x), engine.world);
        const skipped = r.skipped.length ? `<p>${esc(t({ code: 'od-skipped', n: r.skipped.length }))}</p><ul>${r.skipped.map((k) => `<li>${esc(k.name || k.dig)}: ${k.problems.map((p) => esc(t(p))).join(' ')}</li>`).join('')}</ul>` : '';
        if (!r.collections) { odStatus(skipped, 'bad'); return; }
        const err = writeCollections(r.list);
        if (err) { odStatus(`<p>${esc(t(err))}</p>`, 'bad'); return; }
        list = r.list;
        renderList(); sync();
        const msg = t({ code: r.collections === 1 ? 'od-imported-1' : 'od-imported', n: r.finds, m: r.collections, realm });
        odStatus(`<p><b>${esc(msg)}</b></p>${skipped}`, skipped ? 'warn' : 'good');
        $('od-bring').disabled = true;
        $('od-later').textContent = 'OK';
        toast(msg, 3200);
      };
    }
    d.showModal();
  }
  $('od-later').addEventListener('click', () => $('od-dialog').close());
  $('od-dialog').addEventListener('click', (e) => { if (e.target === $('od-dialog')) $('od-dialog').close(); });
  const od = opendorfLink(location.search);
  if (od) offerRealm(od);

  return {
    lang,
    /** The registers kept here (for loading saves: their finds' drawings). */
    get list() { return list; },
    /** The quick game's choice: null, or { records, mode } when the switch is on. */
    quickChoice() {
      const recs = finds();
      return $('f-quick').checked && recs.length ? { records: recs, mode: MODES.includes(mode()) ? mode() : 'mix' } : null;
    },
    /** The campaign's choice: null, or the finds for the storeroom (a museum played alone). */
    campaignChoice() {
      const recs = finds();
      return $('f-camp').checked && !$('f-camp').disabled && recs.length ? recs : null;
    },
    sync,
    /** The OpenDorf offer again (for tests and scripts): a link as opendorfLink reads it. */
    offerRealm,
  };
}
