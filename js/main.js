// Wunderkammer's page: the title page, the draft into the floor plan, the curtain between
// curators at one table, the exhibition at the end, and a work's full card. The long campaign
// has its own module (campaign.js), which borrows the work's card from here. The rules are all
// OpenCurator's (vendor/opencurator), configured by game/; this file only shows them and sends
// the player's commands. The game in progress is saved (its seed, setup and commands) after
// every move and replayed on return. Online (js/online.js) the same page draws a room's game:
// `online` is then the room's handle, and the curator's moves go to the room instead. Excavated
// finds imported from ArchaeoDig (js/finds.js, js/finds-ui.js) join a game only when its switch is
// on: the game is then dealt from a deck with them, and its save keeps them.
import { engineFromUrl } from '../vendor/opencurator/src/browser.js';
import { keepForOffline } from './install.js';
import { el, esc, roman, fmtDate } from './util.js';
import { initAssets, imageUrl, rawRecord, assetUrls, noImageHTML } from './assets.js';
import { initCampaign } from './campaign.js';
import { initOnline } from './online.js';
import { activityParams, homeHref } from './activity-core.js';
import { BIG_TABLE, MAX_LOCAL, crestHtml } from './cabinets.js';
import { renderStrip, refreshStandings, scores, isBig, ordinal } from './table-ui.js';
import { initExport } from './export.js';
import { initFinds } from './finds-ui.js';
import { initGuide } from './guide-ui.js';
import { cleanEngine, titleHTML } from './titles.js';
import { newQuickGame, saveQuick, loadQuick, isFind, badgeHTML, excavationRows, strip, say, langOf } from './finds.js';

const $ = (id) => document.getElementById(id);
const SAVE = 'wunderkammer.game';
const NAMES = ['Anna', 'Ben', 'Clara', 'Daniel', 'Elena', 'Felix', 'Greta', 'Hugo'];
const FACETS = ['type', 'culture', 'era', 'place', 'subject', 'material'];
const touchy = matchMedia('(hover: none), (pointer: coarse)');

let engine = null;
let longEngine = null;   // the long campaign's engine (game/long.toml: the works after 1750 too), loaded when first wanted
let longLoading = null;
let campaign = null;
let together = null;   // online play (js/online.js)
let activity = null;   // inside a Discord Activity (js/activity.js)
let exporter = null;   // the export menu (js/export.js)
let digs = null;       // the excavated finds' import and switches (js/finds-ui.js)
let guideUi = null;    // the in-line guide (js/guide-ui.js): it reads the state, never moves
let gameFinds = null;  // the finds this game is played with (their records), or null
let online = null;     // the room's game, while one is played here
let W = null;
let st = null;
const ui = { seat: 0, viewing: 0, selected: null, hover: null, pending: null, swap: null, shownSeat: null, lastHung: null };

// ------------------------------------------------------------------------------------- words

const label = (facet, value) => {
  for (const world of [W, longEngine?.world]) {
    const f = world && world.facetById.get(facet);
    const v = f && f.values[f.index.get(value)];
    if (v) return v.label;
  }
  return value;
};
const facetLabel = (facet) => W.facetById.get(facet)?.label || facet;
/** A work by its id: the quick game's, or (once loaded) the long campaign's, which holds the works after 1750 too. */
const work = (id) => engine.work(id) || longEngine?.work(id);

/** The long campaign's engine, loaded once (about four megabytes of works), when the long campaign is first wanted. */
function loadLong() {
  if (longEngine) return Promise.resolve(longEngine);
  if (!longLoading) {
    toast('Unpacking the crates of the long campaign: 3,482 works…', 3000);
    longLoading = engineFromUrl(new URL('game/', location.href), { entry: 'long.toml' }).then((e) => { longEngine = cleanEngine(e); return e; }).catch((e) => { longLoading = null; toast(`The long campaign would not open: ${e.message}`, 6000); throw e; });
  }
  return longLoading;
}
const img = (w) => imageUrl(w);   // from the packs (js/assets.js)
const goalDef = (id) => W.goals.find((g) => g.id === id);
const themeDef = (id) => W.themes.find((t) => t.id === id);
const solo = () => st.players.length === 1;
/** A seat's name: its curator's, online, else the name given at the table. */
const nameOf = (seat) => (online ? online.nameOf(seat) : st.players[seat].name);
/** A seat's cabinet in a title: "Anna's cabinet"; online, a cabinet nobody has signed goes by its own name. */
const cabinetOf = (seat) => (online && !online.table.names[seat] ? online.cabinet(seat).name : `${nameOf(seat)}'s cabinet`);
/** Whether a seat has made its pick this turn. */
const hasPicked = (seat) => (online ? online.hasChosen(seat) : !!st.taken[seat]);

function chip(facet, value, extra = '') {
  return `<span class="chip ${facet} ${extra}" title="${esc(facetLabel(facet))}"><span>${esc(label(facet, value))}</span></span>`;
}
const chips = (w, hits = new Set()) => FACETS.map((f) => chip(f, w.tags[f], `${hits.has(f) ? 'hit' : ''} ${st && st.vogue.includes(`${f}:${w.tags[f]}`) ? 'vogue-tag' : ''}`)).join('');

function toast(text, ms = 2600) {
  // In a game or the campaign, the news goes to the screen's own line under the bar, where it
  // covers nothing; it stays there, quieter, until the next. Elsewhere, the floating notice.
  const line = !$('play').hidden ? $('notice-play') : !$('campaign').hidden ? $('notice-camp') : null;
  const t = line || $('toast');
  for (const x of [$('toast'), $('notice-play'), $('notice-camp')]) if (x !== t) x.classList.remove('on');
  t.textContent = text;
  if (line) line.title = text;
  t.classList.remove('on');
  void t.offsetWidth;
  t.classList.add('on');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('on'), ms);
}

// ------------------------------------------------------------------------------------- the title page

function setupForm() {
  const names = $('names');
  const seed = $('seed');
  seed.value = `cabinet-${Math.floor(1000 + Math.random() * 9000)}`;
  const draw = () => {
    const n = Number(document.querySelector('input[name=players]:checked').value);
    const old = [...names.querySelectorAll('input')].map((i) => i.value);
    names.replaceChildren(...Array.from({ length: n === 1 ? 0 : n }, (_, i) => {
      const inp = el('input', { 'aria-label': `Curator ${i + 1}`, maxlength: 16, value: old[i] || NAMES[i] });
      return inp;
    }));
    $('mode-note').textContent = n === 1
      ? 'Alone, against the target: a fresh hand of four for every pick.'
      : `${n} curators on one device, passing it between turns: hands of seven, passed on.`;
  };
  document.querySelectorAll('input[name=players]').forEach((r) => r.addEventListener('change', draw));
  draw();
  $('setup').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!engine) return;
    if (document.querySelector('input[name=mode]:checked')?.value === 'campaign') return;   // campaign.js begins it
    const n = Number(document.querySelector('input[name=players]:checked').value);
    const players = n === 1 ? ['You'] : [...names.querySelectorAll('input')].map((i, k) => i.value.trim() || NAMES[k]);
    begin({ seed: seed.value.trim() || 'cabinet', players }, digs?.quickChoice() || null);
  });
  $('resume').addEventListener('click', () => {
    const saved = readSave();
    if (saved) resume(saved);
  });
}

function readSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE) || 'null');
    return s && s.engine === 'opencurator' && s.game === W.id ? s : null;
  } catch { return null; }
}
function writeSave() {
  try {
    if (st.over) localStorage.removeItem(SAVE);
    else localStorage.setItem(SAVE, JSON.stringify(saveQuick(engine, st, gameFinds || [])));
  } catch { /* private window: the game goes on unsaved */ }
}

function show(id) {
  for (const s of ['start', 'play', 'curtain', 'end', 'campaign', 'c-end', 'lobby']) $(s).hidden = s !== id;
  document.body.classList.toggle('is-online', !!together?.ctrl && ['play', 'end', 'campaign', 'c-end'].includes(id));
  guideUi?.update();
  // A notice still showing as the game or the campaign opens moves to its news line.
  if ((id === 'play' || id === 'campaign') && $('toast').classList.contains('on')) toast($('toast').textContent, 2400);
  if (id === 'play') requestAnimationFrame(fit);
}

/** A new game; with the finds when `finds` ({ records, mode }) is given (the title page's switch). */
function begin(setup, finds = null) {
  st = finds ? newQuickGame(engine, setup, finds.records, finds.mode) : engine.newGame(setup);
  gameFinds = finds ? finds.records : null;
  ui.shownSeat = null;
  writeSave();
  history.replaceState(null, '', `?seed=${encodeURIComponent(setup.seed)}`);
  proceed();
}

function resume(saved) {
  try {
    ({ st, records: gameFinds } = loadQuick(engine, saved, digs ? digs.list : []));
  } catch (e) {
    console.warn('The saved game does not replay:', e);
    localStorage.removeItem(SAVE);
    $('resume').hidden = true;
    return;
  }
  ui.shownSeat = null;
  proceed();
}

// ------------------------------------------------------------------------------------- turns

/** Whose turn now: the curtain first when the device changes hands; the end when it is over. */
function proceed() {
  if (st.over) { showEnd(); return; }
  if (online) {
    ui.seat = online.seat;
    if (ui.viewing >= st.players.length) ui.viewing = ui.seat;
    ui.shownSeat = ui.seat;
    show('play');
    render();
    return;
  }
  const seat = engine.waiting(st)[0];
  ui.seat = seat;
  ui.viewing = seat;
  ui.selected = null; ui.pending = null; ui.swap = null; ui.hover = null;
  if (!solo() && ui.shownSeat !== seat) {
    $('curtain-round').textContent = `Round ${roman(st.round + 1)} · pick ${st.pick + 1} of ${W.draft.picks}`;
    $('curtain-name').textContent = st.players[seat].name;
    $('curtain-note').textContent = `${st.players[seat].name}, your turn. The others, look away: your hand is yours alone.`;
    show('curtain');
    $('curtain-btn').focus();
    return;
  }
  ui.shownSeat = seat;
  show('play');
  render();
}

function drawBack() {
  ui.shownSeat = ui.seat;
  $('curtain').hidden = true;
  show('play');
  render();
}

function hang(cell) {
  const seat = ui.seat;
  const id = ui.selected;
  if (id === null || st.over || hasPicked(seat) || st.museums[seat].cells[cell] !== null) return;
  if (online) {
    if (online.hang(id, cell)) { ui.selected = null; ui.pending = null; ui.hover = null; ui.viewing = seat; }
    render();
    return;
  }
  const round = st.round;
  const p = engine.preview(st, seat, id, cell);
  engine.take(st, seat, id, cell);
  ui.lastHung = { seat, cell };
  writeSave();
  ui.selected = null; ui.pending = null; ui.hover = null;
  const gained = p ? `+${p.delta}` : '';
  if (st.over) { render(); setTimeout(showEnd, 900); return; }
  if (st.round !== round) {
    const dir = engine.passDirection(st);
    toast(`Round ${roman(st.round + 1)}. ${solo() ? 'Fresh hands.' : `Hands pass to the ${dir > 0 ? 'left' : 'right'}.`} In vogue: ${st.vogue.map((t) => label(...t.split(':'))).join(', ')}.`, 4200);
  } else if (solo() || engine.waiting(st)[0] === seat) {
    toast(`${work(id).title.slice(0, 48)} hung. ${gained}`, 1600);
  }
  if (solo()) { render(); return; }
  // At one table: show the hung work a moment, then the curtain.
  render();
  setTimeout(proceed, 700);
}

// ------------------------------------------------------------------------------------- rendering

function render() {
  guideUi?.update();   // first: its row's height is the plan's to fit around
  renderBar();
  renderPlan($('plan'), ui.viewing, { interactive: ui.viewing === ui.seat });
  renderHand();
  renderSide();
  renderPreview();
  fit();
}

const STATUS = { chosen: 'has chosen', choosing: 'is choosing', computer: 'the computer', away: 'away', done: 'done', auto: 'is away: the computer picks' };

/** What the strip and the standings drawer need (js/table-ui.js). */
const tableView = () => ({ engine, st, online, seat: ui.seat, viewing: ui.viewing, nameOf, round: roman(st.round + 1), visit: (seat) => { ui.viewing = seat; ui.pending = null; render(); } });

function renderBar() {
  $('turn').textContent = `Round ${roman(st.round + 1)} of ${roman(W.draft.rounds)} · pick ${st.pick + 1} of ${W.draft.picks}`;
  if (online) { $('turn').append(el('span', { class: 'o-clock', id: 'o-clock', 'aria-label': 'Time left for this pick' })); online.tick(); }
  const nav = $('curators');
  nav.replaceChildren();
  nav.classList.remove('strip');
  document.body.classList.toggle('big-table', isBig(st));
  if (solo()) return;
  // Above six cabinets, the compact strip and the standings drawer instead of a button for each.
  if (isBig(st)) { renderStrip(nav, tableView()); refreshStandings(tableView()); return; }
  const tally = scores(engine, st).bySeat;
  st.players.forEach((p, seat) => {
    const name = nameOf(seat);
    const status = online ? online.status(seat) : null;
    const b = el('button', { type: 'button', 'aria-pressed': String(seat === ui.viewing), title: online ? `${name} (${online.cabinet(seat).name}) ${STATUS[status]}: see the cabinet` : `See ${name}'s cabinet`, 'data-seat': seat });
    if (online) {
      b.classList.add('o-seat', status);
      if (seat === online.seat) b.classList.add('me');
      b.style.setProperty('--c', online.cabinet(seat).colour);
      b.append(online.crest(seat), el('span', { class: 'o-name' }, name), el('b', {}, String(tally[seat].total)), el('i', { class: 'o-mark', 'aria-label': STATUS[status] }));
    } else b.innerHTML = `${esc(name)}<b>${tally[seat].total}</b>`;
    b.addEventListener('click', () => { ui.viewing = seat; ui.pending = null; render(); });
    nav.append(b);
  });
}

/** The cells' walls: thick where a neighbour is in another room, or there is none. */
function wallClasses(c) {
  const G = W.grid;
  const out = [];
  const other = (x, y) => {
    const n = x < 0 || y < 0 || x >= G.width || y >= G.height ? -1 : G.at[y * G.width + x];
    if (n < 0) return true;
    if (G.cells[n].room !== c.room) return true;
    return !G.neighbours[c.i].includes(n);
  };
  if (other(c.x, c.y - 1)) out.push('wt');
  if (other(c.x + 1, c.y)) out.push('wr');
  if (other(c.x, c.y + 1)) out.push('wb');
  if (other(c.x - 1, c.y)) out.push('wl');
  return out.join(' ');
}

/** A floor plan: `seat`'s museum; interactive for the curator whose turn it is. */
function renderPlan(root, seat, { interactive = false, mark = null } = {}) {
  const G = W.grid;
  const cells = st.museums[seat].cells;
  root.style.setProperty('--cols', G.width);
  root.replaceChildren();
  const preview = interactive && ui.selected !== null && (ui.pending ?? ui.hover) !== null ? engine.preview(st, seat, ui.selected, ui.pending ?? ui.hover) : null;
  const lit = new Map();
  if (preview) {
    const at = preview.cell;
    for (const r of preview.rooms) for (const c of G.rooms[r.room].cells) lit.set(c, 'inroom');
    for (const g of preview.goals) for (const c of g.cells) if (c !== at) lit.set(c, 'goal');
    for (const r of preview.runs) for (const c of r.cells) if (c !== at) lit.set(c, 'run');
    for (const e of preview.edges) lit.set(e.a === at ? e.b : e.a, 'match');
  }
  const estimates = interactive && ui.selected !== null && ui.swap === null ? estimateAll(seat) : null;
  const mine = online && interactive ? online.chosen(seat) : null;   // online: this curator's pick, until the step hangs it
  for (let y = 0; y < G.height; y++) {
    for (let x = 0; x < G.width; x++) {
      const i = G.at[y * G.width + x];
      if (i < 0) { root.append(el('div', { class: 'cell hole' })); continue; }
      const c = G.cells[i];
      const id = cells[i];
      const btn = el('button', { type: 'button', class: `cell ${wallClasses(c)}`, 'data-cell': i });
      if (c.spot >= 0 && G.spots[c.spot].multiplier > 1) btn.classList.add('rotunda');
      if (c.spot >= 0 && !id && G.spots[c.spot].cells[0] === i) btn.append(el('span', { class: 'spot-name' }, `${G.spots[c.spot].name.replace(/^The /, '')} ×${G.spots[c.spot].multiplier}`));
      if (lit.has(i)) btn.classList.add(lit.get(i));
      if (mark && mark.has(i)) btn.classList.add('run');
      if (id) {
        const w = work(id);
        btn.classList.add('filled');
        btn.setAttribute('aria-label', `${w.title}, ${w.maker}`);
        const f = el('div', { class: 'frame' });
        f.append(el('img', { src: img(w), alt: '', loading: 'lazy', decoding: 'async' }));
        btn.append(f);
        if (isFind(w)) { btn.classList.add('is-find'); btn.append(findMark()); }
        if (ui.lastHung && ui.lastHung.seat === seat && ui.lastHung.cell === i) { btn.classList.add('new'); }
        if (ui.swap && ui.swap.includes(i)) btn.classList.add('match');
        btn.addEventListener('click', () => {
          if (interactive && ui.swap) return pickSwap(i);
          openDetail(id);
        });
      } else if (mine && mine.cell === i) {
        btn.classList.add('chosen');
        btn.setAttribute('aria-label', `${work(mine.work).title}: chosen, hung when everyone has chosen`);
        const f = el('div', { class: 'frame ghosted' });
        f.append(el('img', { src: img(work(mine.work)), alt: '' }));
        btn.append(f, el('span', { class: 'chosen-tag' }, 'chosen'));
        btn.addEventListener('click', () => openDetail(mine.work));
      } else {
        btn.setAttribute('aria-label', `${c.room >= 0 ? G.rooms[c.room].name : 'A place'}, empty`);
        if (interactive && ui.selected !== null && ui.swap === null) {
          btn.classList.add('can');
          if (estimates) {
            const v = estimates.get(i);
            const best = Math.max(...estimates.values());
            if ((ui.pending ?? ui.hover) !== i) btn.append(el('span', { class: `est ${v === 0 ? 'zero' : ''} ${v === best && v > 0 ? 'best' : ''}` }, `+${v}`));
          }
          if ((ui.pending ?? ui.hover) === i) {
            btn.classList.add('hover');
            const f = el('div', { class: 'frame ghosted' });
            f.append(el('img', { src: img(work(ui.selected)), alt: '' }));
            btn.append(f);
            btn.append(el('span', { class: `seal ${preview && preview.delta === 0 ? 'zero' : ''}` }, `+${preview ? preview.delta : 0}`));
          }
          btn.addEventListener('mouseenter', () => { if (!touchy.matches && ui.hover !== i) { ui.hover = i; renderPlanAndPreview(); } });
          btn.addEventListener('mouseleave', () => { if (!touchy.matches && ui.hover === i) { ui.hover = null; renderPlanAndPreview(); } });
          btn.addEventListener('click', () => cellClick(i));
        } else {
          btn.tabIndex = -1;
        }
      }
      root.append(btn);
    }
  }
  roomLabels(root);
  if (mark) root.classList.add('marked'); else root.classList.remove('marked');
  if (preview) drawLinks(root, preview);
  if (ui.lastHung && ui.lastHung.seat === seat) setTimeout(() => { ui.lastHung = null; }, 500);
}

/** Each room's name on its outer wall, as on an architect's plan (or in its corner, if it has none). */
function roomLabels(root) {
  const G = W.grid;
  const size = parseFloat(getComputedStyle(root).getPropertyValue('--cell')) || 100;
  for (const r of G.rooms) {
    const cs = r.cells.map((i) => G.cells[i]);
    const top = Math.min(...cs.map((c) => c.y));
    const bottom = Math.max(...cs.map((c) => c.y));
    const name = r.name.replace(/^The /, '');
    const where = top === 0 ? 'top' : bottom === G.height - 1 ? 'bottom' : 'inside';
    const row = cs.filter((c) => c.y === (where === 'bottom' ? bottom : top));
    const x0 = Math.min(...row.map((c) => c.x)); const x1 = Math.max(...row.map((c) => c.x));
    const d = el('span', { class: `room-name ${where}` }, name);
    if (where === 'inside') { d.style.left = `${x0 * size + 6}px`; d.style.top = `${top * size + 4}px`; } else {
      d.style.left = `${((x0 + x1 + 1) / 2) * size}px`;
      d.style.width = `${(x1 - x0 + 1) * size - 6}px`;
    }
    root.append(d);
  }
}

/** The points each edge of the preview brings, on the wall between the two places. */
function drawLinks(root, p) {
  const G = W.grid;
  const size = parseFloat(getComputedStyle(root).getPropertyValue('--cell')) || 100;
  for (const e of p.edges) {
    const a = G.cells[e.a]; const b = G.cells[e.b];
    const horizontal = a.y === b.y;
    const cx = ((a.x + b.x) / 2 + 0.5) * size;
    const cy = ((a.y + b.y) / 2 + 0.5) * size;
    const d = el('div', { class: `link ${horizontal ? 'h' : 'v'}`, title: e.facets.map(facetLabel).join(', ') });
    d.style.left = `${cx - 20}px`;
    d.style.top = `${cy - 10}px`;
    d.append(el('span', {}, `+${e.points}`));
    root.append(d);
  }
}

function estimateAll(seat) {
  const out = new Map();
  st.museums[seat].cells.forEach((x, c) => { if (x === null) out.set(c, engine.preview(st, seat, ui.selected, c).delta); });
  return out;
}

function renderPlanAndPreview() {
  renderPlan($('plan'), ui.viewing, { interactive: ui.viewing === ui.seat });
  renderPreview();
  renderSide();
}

function cellClick(i) {
  if (ui.selected === null) return;
  if (touchy.matches && ui.pending !== i) {
    ui.pending = i;
    renderPlanAndPreview();
    renderConfirm();
    return;
  }
  hang(i);
}

function renderConfirm() {
  const box = $('confirm');
  const on = ui.pending !== null && ui.selected !== null;
  box.hidden = !on;
  if (on) {
    const p = engine.preview(st, ui.seat, ui.selected, ui.pending);
    $('confirm-btn').textContent = `Hang it here · +${p.delta}`;
  }
}

function renderHand() {
  const seat = ui.seat;
  const hand = $('hand');
  const viewingOther = ui.viewing !== seat;
  const mine = online ? online.chosen(seat) : null;
  $('hand-title').textContent = solo() ? 'The dealer offers' : online ? 'Your hand' : `${st.players[seat].name}'s hand`;
  $('hand-note').textContent = viewingOther
    ? `You are looking at ${online ? cabinetOf(ui.viewing).replace(/^The /, 'the ') : `${nameOf(ui.viewing)}'s cabinet`}.${online ? ' Your hand is below; theirs is theirs alone.' : ''}`
    : ui.swap ? 'Choose two hung works to exchange.'
    : mine ? waitingNote()
      : ui.selected ? (touchy.matches ? 'Tap a place to see what it brings, then tap again.' : 'Choose a place: each shows what it would bring.')
        : solo() ? 'Take one work; the rest are sold off.' : `Take one; the rest pass to the ${engine.passDirection(st) > 0 ? 'left' : 'right'}.`;
  // Online, after two picks missed: the computer picks for this curator until they pick again.
  let banner = $('auto-banner');
  if (!banner) { banner = el('div', { id: 'auto-banner', class: 'auto-banner', role: 'status' }); $('tray').prepend(banner); }
  banner.hidden = !(online && online.isAuto(seat) && !mine);
  if (!banner.hidden) {
    const back = el('button', { type: 'button', class: 'btn small primary', id: 'claim-btn' }, 'Take my cabinet back');
    back.addEventListener('click', () => { online.claim(); back.disabled = true; });
    banner.replaceChildren(el('span', {}, el('b', {}, 'You missed two picks: the computer is picking for you. '), 'Choose a work, or '), back);
  }
  hand.replaceChildren();
  for (const id of st.hands[seat]) {
    const w = work(id);
    const card = el('div', { class: `card${mine ? (mine.work === id ? ' picked' : ' spent') : ''}`, role: 'option', tabindex: 0, 'aria-selected': String(ui.selected === id || (!!mine && mine.work === id)), 'data-work': id });
    if (isFind(w)) card.classList.add('is-find');
    card.innerHTML = `<div class="pic"><img src="${esc(img(w))}" alt="" decoding="async">${findBadge(w)}</div>
      <h4>${titleHTML(w, esc)}</h4>
      <p class="by">${esc(w.maker === 'unknown' ? 'Maker unknown' : w.maker)} · ${esc(fmtDate(w))}</p>
      <div class="chips">${chips(w)}</div>
      <button class="info" type="button" aria-label="The full card">i</button>`;
    card.querySelector('.info').addEventListener('click', (e) => { e.stopPropagation(); openDetail(id); });
    card.addEventListener('click', () => select(id));
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(id); } });
    card.addEventListener('pointerdown', (e) => startDrag(e, id));
    hand.append(card);
  }
  renderConfirm();
}

/** Online, once this curator has chosen: who the pick waits for. */
function waitingNote() {
  const w = online.waitingFor.map(nameOf);
  const list = w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w.at(-1)}` : w[0];
  return w.length ? `Chosen. Waiting for ${list}…` : 'Chosen. The works are being hung…';
}

function select(id) {
  if (st.over || hasPicked(ui.seat)) return;   // hung already (at one table, the curtain is coming)
  if (ui.viewing !== ui.seat) { ui.viewing = ui.seat; }
  ui.swap = null;
  ui.selected = ui.selected === id ? null : id;
  ui.pending = null;
  render();
}

function renderSide() {
  const seat = ui.viewing;
  const s = engine.score(st, seat);
  const parts = [['Neighbours', s.adjacency], ['Sequences', s.sequences], ['Rooms', s.rooms], ['Goals', s.goals], ['In vogue', s.fashion]];
  $('score').innerHTML = `<div class="big">${s.total}${solo() ? `<small>target ${W.solo.target}</small>` : ''}</div>${parts.map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('')}`;
  const p = ui.selected !== null && (ui.pending ?? ui.hover) !== null && seat === ui.seat ? engine.preview(st, seat, ui.selected, ui.pending ?? ui.hover) : null;
  const litGoals = new Set(p ? p.goals.map((g) => g.goal) : []);
  $('goals').innerHTML = engine.goalProgress(st, seat).map((g) => `
    <div class="goal ${g.met ? 'met' : ''} ${litGoals.has(g.id) ? 'lit' : ''}">
      <h4>${esc(g.name)}</h4><p>${esc(g.text)}</p><span class="pts">${g.points}</span>
      <div class="prog" aria-label="${g.have} of ${g.need}">${Array.from({ length: g.need }, (_, k) => `<i class="${k < g.have ? 'on' : ''}"></i>`).join('')}</div>
    </div>`).join('');
  const v = st.vogue;
  $('vogue').innerHTML = `<p>In vogue at home${st.round > 0 ? '' : ', for now'}: at the end, every work carrying one of these scores ${W.fashion.points}.</p>
    <div class="tags">${v.map((t) => { const [f, val] = t.split(':'); return chip(f, val, 'vogue-tag'); }).join('')}</div>`;
  const m = st.museums[ui.seat];
  const sb = $('swap-btn');
  sb.disabled = m.swaps < 1 || ui.viewing !== ui.seat || m.cells.filter(Boolean).length < 2;
  sb.textContent = ui.swap ? 'Cancel the rehang' : 'Rehang two works';
  $('swap-note').textContent = m.swaps > 0 ? `Once a game: exchange two hung works. ${m.swaps} left.` : 'You have rehung your cabinet once already.';
  $('plan-title').textContent = solo() || (online && ui.viewing === online.seat) ? 'Your cabinet' : cabinetOf(ui.viewing);
  if (online) $('plan-title').title = online.cabinet(ui.viewing).name;
}

function renderPreview() {
  const box = $('preview');
  const seat = ui.seat;
  const at = ui.pending ?? ui.hover;
  const mine = online && ui.viewing === seat ? online.chosen(seat) : null;
  if (mine && !ui.swap) {
    $('plan-note').textContent = `“${work(mine.work).title.slice(0, 48)}” is chosen`;
    box.innerHTML = `<span class="hint">It is hung when every curator has chosen. Meanwhile, visit the others' cabinets above.</span>`;
    return;
  }
  if (ui.viewing !== seat || ui.selected === null) {
    $('plan-note').textContent = ui.viewing !== seat ? 'A visit: you cannot hang anything here.' : '';
    box.innerHTML = ui.viewing === seat && !ui.swap ? `<span class="hint">${touchy.matches ? 'Tap' : 'Choose'} a work ${solo() ? 'the dealer offers' : 'from your hand'}${touchy.matches ? '' : ', or drag it onto the plan'}.</span>` : '';
    return;
  }
  const w = work(ui.selected);
  $('plan-note').textContent = `Hanging “${w.title.length > 60 ? `${w.title.slice(0, 58)}…` : w.title}”`;
  if (at === null) { box.innerHTML = '<span class="hint">Every empty place shows what the work would bring there.</span>'; return; }
  const p = engine.preview(st, seat, ui.selected, at);
  const items = [];
  const cells = st.museums[seat].cells;
  for (const e of p.edges) {
    const other = work(cells[e.a === at ? e.b : e.a]);
    items.push(`<li><b>+${e.points}</b> beside <i>${esc(other.title.slice(0, 32))}</i>: ${e.facets.map((f) => esc(label(f, w.tags[f]))).join(', ')}${e.multiplier > 1 ? ` (×${e.multiplier})` : ''}</li>`);
  }
  for (const r of p.runs) items.push(`<li><b>+${r.points}</b> a line of ${r.length}: ${esc(label(r.facet, r.value))}</li>`);
  for (const r of p.rooms) {
    const t = themeDef(r.theme);
    items.push(`<li><b>+${r.points}</b> ${esc(W.grid.rooms[r.room].name)}: ${esc(t.name)}${r.value && t.kind !== 'distinct' ? ` (${esc(label(t.facet, r.value))})` : ''}</li>`);
  }
  for (const g of p.goals) items.push(`<li>${g.met ? `<b>+${g.points}</b> goal met:` : 'towards'} ${esc(goalDef(g.goal).name)} ${g.met ? '' : `${g.have}/${g.need}`}</li>`);
  for (const f of p.fashion) items.push(`<li><b>+${f.points}</b> in vogue: ${f.tags.map((t) => esc(label(...t.split(':')))).join(', ')}</li>`);
  box.innerHTML = `<span class="total">${p.delta > 0 ? `+${p.delta}` : 'No points'} here</span>${items.length ? `<ul>${items.join('')}</ul>` : '<ul><li class="hint">Nothing shared with its neighbours.</li></ul>'}`;
}

// ------------------------------------------------------------------------------------- dragging (mouse)

function startDrag(e, id) {
  if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('.info')) return;
  const x0 = e.clientX; const y0 = e.clientY;
  let dragging = false;
  const ghost = $('ghost');
  const move = (ev) => {
    if (!dragging && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6) {
      dragging = true;
      if (ui.selected !== id) { ui.selected = id; ui.pending = null; render(); }
      ghost.innerHTML = `<div class="frame"><img src="${esc(img(work(id)))}" alt=""></div>`;
      ghost.classList.add('on');
    }
    if (!dragging) return;
    ghost.style.left = `${ev.clientX}px`;
    ghost.style.top = `${ev.clientY}px`;
    const cell = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('#plan .cell.can');
    const i = cell ? Number(cell.dataset.cell) : null;
    if (i !== ui.hover) { ui.hover = i; renderPlanAndPreview(); }
  };
  const up = (ev) => {
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    ghost.classList.remove('on');
    if (!dragging) return;
    const cell = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('#plan .cell.can');
    if (cell) hang(Number(cell.dataset.cell));
    else { ui.hover = null; render(); }
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
}

// ------------------------------------------------------------------------------------- the rehang

function toggleSwap() {
  ui.swap = ui.swap ? null : [];
  ui.selected = null; ui.pending = null; ui.hover = null;
  render();
}
function pickSwap(i) {
  if (ui.swap.includes(i)) ui.swap = ui.swap.filter((x) => x !== i);
  else ui.swap.push(i);
  if (ui.swap.length === 2) {
    const [a, b] = ui.swap;
    ui.swap = null;
    if (online) { online.swap(a, b); render(); return; }
    engine.swap(st, ui.seat, a, b);
    writeSave();
    toast('Rehung.');
  }
  render();
}

// ------------------------------------------------------------------------------------- a work's full card

const SOURCES = { met: 'The Metropolitan Museum of Art Open Access', aic: 'Art Institute of Chicago API', wikidata: 'Wikidata', rijksmuseum: 'Rijksmuseum data services', archaeodig: 'ArchaeoDig' };
const link = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>`;
const findLang = () => digs?.lang || 'en';
/** An excavated find's ribbon on a card ("Excavated find", "Fictional reconstruction"); nothing for any other work. */
const findBadge = (w) => badgeHTML(w, findLang(), esc);
/** An excavated find's mark on the plan. */
const findMark = () => el('span', { class: 'find-mark', title: say('badge', findLang()) }, say('mark', findLang()));

/**
 * A work's full card: the image, the label, the links back, and its source's own record. The
 * campaign adds `extra`: its html (the work's provenance and fame in the game) and a `bind`
 * function for its buttons.
 */
function openDetail(id, extra = null) {
  const w = work(id);
  if (isFind(w)) { openFind(w, extra); return; }
  const src = SOURCES[w.source] || w.source;
  const museum = w.museum && w.museum !== 'unknown' ? w.museum : 'the museum';
  const objectPage = w.museum_url || (w.source !== 'wikidata' ? w.source_url : '');
  const asGiven = [['Kind', w.source_type], ['Culture', w.source_culture], ['Made in', w.source_place], ['Medium', w.source_medium]].filter(([, v]) => v);
  const maker = w.maker === 'unknown' ? 'Maker unknown' : w.maker;
  const makerIds = [w.maker_qid && link(`https://www.wikidata.org/wiki/${w.maker_qid}`, w.maker_qid), w.maker_ulan && link(/^https?:/.test(w.maker_ulan) ? w.maker_ulan : `http://vocab.getty.edu/page/ulan/${w.maker_ulan}`, 'ULAN'), w.maker_viaf && link(/^https?:/.test(w.maker_viaf) ? w.maker_viaf : `https://viaf.org/viaf/${w.maker_viaf}`, 'VIAF')].filter(Boolean);
  $('detail-body').innerHTML = `
    <div class="big-pic">${w.image ? `<img src="${esc(img(w))}" alt="${esc(w.title)}">` : noImageHTML(w, esc)}</div>
    <div class="label">
      <h2 id="detail-title">${titleHTML(w, esc)}</h2>
      <p class="maker">${esc(maker)}${makerIds.length ? ` <small class="ids">${makerIds.join(' · ')}</small>` : ''}</p>
      <table class="label-table">
        <tr><th>Date</th><td>${esc(fmtDate(w))}</td></tr>
        ${w.medium ? `<tr><th>Medium</th><td>${esc(w.medium)}</td></tr>` : ''}
        <tr><th>Museum</th><td>${esc(w.museum || 'unknown')}</td></tr>
        ${w.accession ? `<tr><th>Accession</th><td>${esc(w.accession)}</td></tr>` : ''}
        ${w.credit ? `<tr><th>Credit</th><td>${esc(w.credit)}</td></tr>` : ''}
      </table>
      <div class="links">
        ${objectPage ? link(objectPage, `See it at ${museum} ↗`) : ''}
        ${w.qid ? link(`https://www.wikidata.org/wiki/${w.qid}`, `On Wikidata: ${w.qid} ↗`) : ''}
        ${w.source === 'wikidata' && !w.qid ? link(w.source_url, 'On Wikidata ↗') : ''}
      </div>
      ${extra?.html || ''}
      <div class="chips">${FACETS.map((f) => chip(f, w.tags[f])).join('')}${chip('continent', w.tags.continent)}</div>
      ${asGiven.length ? `<p class="as-given"><span>As the source gives it:</span> ${asGiven.map(([k, v]) => `${k} <i>${esc(v)}</i>`).join(' · ')}</p>` : ''}
      <p class="credit">${w.image ? `Image: ${w.image_page ? link(w.image_page, w.image_credit) : esc(w.image_credit)} (${esc(w.image_licence)}).` : `No image: the work is in copyright${w.rights_reason ? ` (${esc(w.rights_reason)})` : ''}.`}
        Data: ${w.source_url ? link(w.source_url, src) : esc(src)}, CC0.</p>
      <details class="open-data" id="open-data">
        <summary>Open data: the source's own record</summary>
        <div class="raw" id="raw"><p class="hint">Opening…</p></div>
      </details>
    </div>`;
  $('open-data').addEventListener('toggle', () => { if ($('open-data').open) loadRaw(w); }, { once: true });
  extra?.bind?.($('detail-body'));
  if (!$('detail').open) $('detail').showModal();
}

/**
 * An excavated find's full card: its drawing, the ribbon, the label, the dig's record (the site and
 * its Wikidata, the trench, the stratigraphic unit, where it lay or that it came from the sieve, its
 * dates, who dug it), and the find's own record as open data.
 */
function openFind(w, extra) {
  const L = findLang();
  const x = w.excavation;
  const maker = w.maker === 'unknown' ? 'Maker unknown' : w.maker;
  $('detail-body').innerHTML = `
    <div class="big-pic find-pic"><img src="${esc(img(w))}" alt="${esc(w.title)}"></div>
    <div class="label">
      <p class="find-banner">${findBadge(w)}</p>
      <h2 id="detail-title">${titleHTML(w, esc)}</h2>
      <p class="maker">${esc(maker)}</p>
      <table class="label-table">
        <tr><th>Date</th><td>${esc(fmtDate(w))}</td></tr>
        ${w.medium ? `<tr><th>Medium</th><td>${esc(w.medium)}</td></tr>` : ''}
        <tr><th>Museum</th><td>${esc(w.museum || x.deposit || '—')}</td></tr>
        ${w.accession ? `<tr><th>Accession</th><td>${esc(w.accession)}</td></tr>` : ''}
        ${w.credit ? `<tr><th>Credit</th><td>${esc(w.credit)}</td></tr>` : ''}
      </table>
      <h3 class="find-head">${esc(say('from-dig', L))}</h3>
      <table class="label-table find-table">${excavationRows(w, L, esc).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${v}</td></tr>`).join('')}</table>
      ${w.provenance?.text ? `<p class="find-prov">${esc(w.provenance.text)}</p>` : ''}
      <div class="links">${w.source_url ? link(w.source_url, say('see-dig', L)) : ''}</div>
      ${extra?.html || ''}
      <div class="chips">${FACETS.map((f) => chip(f, w.tags[f])).join('')}${chip('continent', w.tags.continent)}</div>
      <p class="credit">${w.image ? `Image: ${esc(w.image_credit)} (${esc(w.image_licence)}).` : 'No drawing came with the find.'}
        Data: ${w.source_url ? link(w.source_url, 'ArchaeoDig') : 'ArchaeoDig'}, CC0.</p>
      <details class="open-data" id="open-data">
        <summary>${esc(say('record', L))}</summary>
        <div class="raw" id="raw"></div>
      </details>
    </div>`;
  const pic = $('detail-body').querySelector('.find-pic img');
  const crisp = () => { if (pic.naturalWidth && pic.naturalWidth <= 96) pic.classList.add('pixelated'); };
  if (pic.complete) crisp(); else pic.addEventListener('load', crisp, { once: true });
  const rec = strip(w);
  const json = URL.createObjectURL(new Blob([JSON.stringify(rec, null, 2)], { type: 'application/json' }));
  $('raw').innerHTML = `<table class="raw-table">${rawRows(rec, '')}</table><p class="hint">${link(json, 'The record as JSON')} (CC0, from ArchaeoDig).</p>`;
  extra?.bind?.($('detail-body'));
  if (!$('detail').open) $('detail').showModal();
}

/** Every field the source publishes for the work, fetched only when asked for. */
async function loadRaw(w) {
  const box = $('raw');
  try {
    const rec = await rawRecord(w.id);
    const json = URL.createObjectURL(new Blob([JSON.stringify(rec, null, 2)], { type: 'application/json' }));
    box.innerHTML = `<table class="raw-table">${rawRows(rec, '')}</table>
      <p class="hint">${link(json, 'The record as JSON')} · the whole dataset: ${link('data/export/wunderkammer-artworks.csv', 'CSV')}, ${link('data/export/wunderkammer-artworks.json', 'JSON')} (CC0).</p>`;
  } catch {
    box.innerHTML = '<p class="hint">The record could not be loaded (offline, and not kept yet).</p>';
  }
}

function rawRows(v, key) {
  if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return '';
  if (typeof v !== 'object') {
    const text = String(v);
    const cell = /^https?:\/\/\S+$/.test(text) ? link(text, text) : esc(text);
    return `<tr><th>${esc(key)}</th><td>${cell}</td></tr>`;
  }
  if (Array.isArray(v) && v.every((x) => x === null || typeof x !== 'object')) return rawRows(v.join('; '), key);
  return Object.entries(v).map(([k, x]) => rawRows(x, key ? `${key}.${k}` : k)).join('');
}

// ------------------------------------------------------------------------------------- the end

function showEnd() {
  show('end');
  const stand = engine.standings(st);
  if (solo()) {
    const r = engine.soloResult(st);
    $('end-title').textContent = `${r.total} points`;
    $('end-sub').textContent = `${r.beaten ? 'The target of' : 'Short of the target of'} ${r.target}. ${r.rank ? `Visitors call it ${r.rank.replace(/^A /, 'a ')}.` : ''}`;
  } else {
    const win = stand[0];
    $('end-title').textContent = online && win.seat === online.seat ? 'Your cabinet carries the day' : `${cabinetOf(win.seat)} carries the day`;
    const where = online ? (online.table.names[win.seat] ? `, at ${online.cabinet(win.seat).name} in ${online.cabinet(win.seat).city}` : `, in ${online.cabinet(win.seat).city}`) : '';
    $('end-sub').textContent = stand[1] && stand[1].total === win.total ? `Tied on ${win.total} points; won on ${tieReason(stand[0], stand[1])}.` : `With ${win.total} points${where}.`;
  }
  const ORD = Array.from({ length: 20 }, (_, i) => ordinal(i + 1));
  const sub = (seat) => (online.table.names[seat] ? `${online.cabinet(seat).name}${online.table.isComputer(seat) ? ' · now the computer' : ''}` : `${online.cabinet(seat).city} · ${online.who(seat)}`);
  const who = (r) => (online ? `<span class="who-wrap">${crestHtml(r.seat)}<span class="who-name"><b class="place-short">${ORD[r.place - 1] || r.place}</b> ${esc(nameOf(r.seat))}${r.seat === online.seat ? ' <small>(you)</small>' : ''}<small class="cab">${esc(sub(r.seat))}</small></span></span>` : esc(r.name));
  $('standings').innerHTML = `<table><thead><tr>${solo() ? '' : '<th class="place"></th>'}<th class="curator">Curator</th><th><span class="long">Neighbours</span><span class="short">Edges</span></th><th><span class="long">Sequences</span><span class="short">Lines</span></th><th>Rooms</th><th>Goals</th><th>Vogue</th><th>Total</th></tr></thead><tbody>
    ${stand.map((r, k) => `<tr class="${k === 0 ? 'first' : ''}${online && r.seat === online.seat ? ' me' : ''}">${solo() ? '' : `<td class="place">${ORD[r.place - 1] || r.place}</td>`}<td class="who">${who(r)}</td><td>${r.adjacency}</td><td>${r.sequences}</td><td>${r.rooms}</td><td>${r.goals}</td><td>${r.fashion}</td><td class="total">${r.total}</td></tr>`).join('')}
  </tbody></table>`;
  const gal = $('galleries');
  gal.replaceChildren();
  // Up to six cabinets, each in full. Above, the podium's in full, and the rest in a hall to scroll, each to open.
  const big = stand.length > BIG_TABLE;
  $('standings').classList.toggle('many', big);
  for (const r of big ? stand.slice(0, 3) : stand) gal.append(gallery(r, gal.clientWidth));
  if (big) gal.append(hall(stand.slice(3)));
  // The export: yours (alone, or online); at one table, each cabinet has its own button.
  $('end-export').hidden = !(solo() || online);
  $('again-btn').hidden = !!online;
  $('same-btn').hidden = !!online;
  $('end-title-btn').hidden = !online;
}

const PLACES = ['First', 'Second', 'Third'];

/** One cabinet at the end, in full: its plan with the best of it outlined, its best combinations, an export. */
function gallery(r, width) {
  const combos = bestCombos(r.score, r.seat);
  const sec = el('section', { class: 'gallery', 'data-seat': r.seat });
  if (online) sec.style.setProperty('--c', online.cabinet(r.seat).colour);
  const title = solo() || (online && r.seat === online.seat) ? 'Your cabinet' : cabinetOf(r.seat);
  sec.innerHTML = `<h2>${online ? `${crestHtml(r.seat)} ` : ''}${esc(title)}</h2><p class="gal-sub">${solo() ? '' : `${PLACES[r.place - 1] || ordinal(r.place)} · `}${r.total} points${online ? ` · ${esc(online.cabinet(r.seat).name)}, ${esc(online.cabinet(r.seat).city)}` : ''} · the best of it outlined in gold</p>`;
  const wrap = el('div', { class: 'plan-wrap' });
  const plan = el('div', { class: 'plan' });
  wrap.append(plan);
  sec.append(wrap);
  const mark = new Set(combos.slice(0, 3).flatMap((c) => c.cells));
  const room = width - (width < 600 ? 44 : 120);
  const size = Math.max(44, Math.min(112, Math.floor(room / W.grid.width)));
  plan.style.setProperty('--cell', `${size}px`);
  renderPlan(plan, r.seat, { interactive: false, mark });
  const ul = el('ul', { class: 'combos' });
  ul.innerHTML = combos.slice(0, 5).map((c) => `<li><b>+${c.points}</b><span>${esc(c.text)}</span><span class="thumbs">${c.cells.slice(0, 5).map((cell) => `<img src="${esc(img(work(st.museums[r.seat].cells[cell])))}" alt="">`).join('')}</span></li>`).join('');
  sec.append(ul);
  const x = el('button', { type: 'button', class: 'btn small gal-export' }, solo() || (online && r.seat === online.seat) ? 'Export your cabinet…' : 'Export this cabinet…');
  x.addEventListener('click', () => exporter.open(quickCabinet(r.seat)));
  sec.append(el('div', { class: 'actions' }, x));
  return sec;
}

/** The rest of a big table, in a hall to scroll: each cabinet's rank, crest, name, score and plan in small; one tap opens it in full. */
function hall(rows) {
  const box = el('section', { class: 'end-hall', 'aria-label': 'The other cabinets' });
  box.append(el('h2', {}, 'The rest of the hall'), el('p', { class: 'hint' }, 'Every other cabinet, by its points. Open one to see it in full.'));
  const strip = el('div', { class: 'hall-row', role: 'list' });
  for (const r of rows) {
    const card = el('button', { type: 'button', class: `hall-card${online && r.seat === online.seat ? ' me' : ''}`, role: 'listitem', 'data-seat': r.seat, 'aria-label': `${ordinal(r.place)}: ${cabinetOf(r.seat)}, ${r.total} points. Open it` });
    if (online) card.style.setProperty('--c', online.cabinet(r.seat).colour);
    const plan = el('div', { class: 'plan mini' });
    plan.style.setProperty('--cell', '36px');
    card.append(el('span', { class: 'hall-head' }, el('span', { class: 'hall-place' }, ordinal(r.place)), online ? online.crest(r.seat) : '', el('b', { class: 'hall-score' }, String(r.total))),
      el('span', { class: 'hall-name' }, online && r.seat === online.seat ? 'Your cabinet' : nameOf(r.seat)),
      el('small', { class: 'hall-cab' }, online ? `${online.cabinet(r.seat).name}, ${online.cabinet(r.seat).city}` : ''), plan);
    renderPlan(plan, r.seat, { interactive: false });
    card.addEventListener('click', () => openCabinet(r));
    strip.append(card);
  }
  box.append(strip);
  return box;
}

/** A cabinet of the hall, in full, in a dialog. */
function openCabinet(r) {
  let d = $('cabinet-view');
  if (!d) {
    d = el('dialog', { id: 'cabinet-view', class: 'cabinet-view', 'aria-label': 'A cabinet' });
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    document.body.append(d);
  }
  d.replaceChildren(el('form', { method: 'dialog' }, el('button', { class: 'close', 'aria-label': 'Close' }, '×')));
  d.showModal();
  d.append(gallery(r, Math.min(innerWidth - 40, 760)));
}

/** A quick game's cabinet as the export menu takes it: its name, crest, score, and each work's room and place. */
function quickCabinet(seat) {
  const G = W.grid;
  const s = scores(engine, st).bySeat[seat];
  const cab = online ? online.cabinet(seat) : null;
  const own = solo() || (online && seat === online.seat) || !online;
  return {
    name: online ? (online.table.names[seat] ? `${nameOf(seat)}'s cabinet at ${cab.name}` : cab.name) : solo() ? 'Your cabinet' : `${nameOf(seat)}'s cabinet`,
    city: cab ? cab.city : '', seat: online ? seat : null, crest: online ? seat : null, colour: cab ? cab.colour : null,
    seed: st.seed, score: s.total, place: solo() ? null : s.place, of: st.players.length, own,
    kind: 'quick', grid: G, cells: st.museums[seat].cells.slice(),
    works: st.museums[seat].cells.flatMap((id, i) => (id ? [{ work: work(id), room: G.cells[i].room >= 0 ? G.rooms[G.cells[i].room].name : '', place: i + 1, cell: i, status: 'hung' }] : [])),
  };
}

function tieReason(a, b) {
  for (const t of W.ties) {
    if (t === 'seat' || t === 'last-seat') return 'the order of seats';
    if (a[t] !== b[t]) return { goals: 'goals', rooms: 'rooms', sequences: 'sequences', adjacency: 'neighbours', swaps: 'rehangs left', fashion: 'vogue' }[t] || t;
  }
  return 'the order of seats';
}

/** A museum's best combinations: rooms, sequences, goals and the richest edges. */
function bestCombos(s, seat) {
  const out = [];
  for (const r of s.roomScores) {
    const t = themeDef(r.theme);
    out.push({ points: r.points, cells: W.grid.rooms[r.room].cells, text: `${W.grid.rooms[r.room].name}: ${t.name}${r.value && t.kind !== 'distinct' ? ` (${label(t.facet, r.value)})` : ''}` });
  }
  for (const r of s.runs) out.push({ points: r.points, cells: r.cells, text: `A line of ${r.length}: ${label(r.facet, r.value)}` });
  for (const g of s.goalScores) if (g.met) out.push({ points: g.points, cells: g.cells, text: `Goal: ${goalDef(g.goal).name}` });
  const cells = st.museums[seat].cells;
  for (const e of s.edges.slice().sort((a, b) => b.points - a.points).slice(0, 2)) {
    out.push({ points: e.points, cells: [e.a, e.b], text: `${work(cells[e.a]).title.slice(0, 28)} beside ${work(cells[e.b]).title.slice(0, 28)}: ${e.facets.map(facetLabel).join(', ').toLowerCase()}` });
  }
  return out.sort((a, b) => b.points - a.points);
}

// ------------------------------------------------------------------------------------- layout

/** The plan's places as big as the hall allows. */
function fit() {
  if ($('play').hidden) return;
  const G = W.grid;
  const hall = document.querySelector('.hall');
  const head = document.querySelector('.plan-head');
  const pv = $('preview');
  const narrow = innerWidth <= 560;
  const availW = hall.clientWidth - (narrow ? 16 : 32) - (narrow ? 14 : 30);
  const availH = hall.clientHeight - head.offsetHeight - Math.max(pv.offsetHeight, narrow ? 40 : 56) - (narrow ? 38 : 62) - 24;
  const size = Math.floor(Math.max(54, Math.min(availW / G.width, availH / G.height, 136)));
  $('plan').style.setProperty('--cell', `${size}px`);
}

// ------------------------------------------------------------------------------------- start

async function boot() {
  setupForm();
  $('curtain-btn').addEventListener('click', () => { if (!campaign?.curtain()) drawBack(); });   // the campaign at one table has its own turns
  $('swap-btn').addEventListener('click', toggleSwap);
  $('confirm-btn').addEventListener('click', () => { if (ui.pending !== null) hang(ui.pending); });
  $('cancel-btn').addEventListener('click', () => { ui.pending = null; render(); });
  $('side-btn').addEventListener('click', () => $('side').classList.toggle('open'));
  $('side').addEventListener('click', (e) => { if (e.target === $('side')) $('side').classList.remove('open'); });
  $('menu-btn').addEventListener('click', openMenu);
  $('keep-btn').addEventListener('click', keepAll);
  $('quit-btn').addEventListener('click', () => {
    $('menu').close();
    if (online) { online.leave(); return; }
    try { localStorage.removeItem(SAVE); } catch { /* */ }
    location.href = homeHref();
  });
  $('end-title-btn').addEventListener('click', () => { if (online) online.leave(); else showStart(); });
  $('rules-btn').addEventListener('click', () => { $('menu').close(); location.href = homeHref(location, '#rules'); showStart(); document.querySelector('.leaf').open = true; });
  // Another game, or the same seed again: with the finds of the game just played, if it had them.
  const sameFinds = () => (st.setup.finds && gameFinds ? { records: gameFinds, mode: st.setup.finds.mode } : null);
  $('again-btn').addEventListener('click', () => { $('seed').value = `cabinet-${Math.floor(1000 + Math.random() * 9000)}`; begin({ seed: $('seed').value, players: st.players.map((p) => p.name) }, sameFinds()); });
  $('same-btn').addEventListener('click', () => begin({ seed: st.seed, players: st.players.map((p) => p.name) }, sameFinds()));
  $('detail').addEventListener('click', (e) => { if (e.target === $('detail')) $('detail').close(); });
  addEventListener('resize', () => { fit(); if (!$('play').hidden && st) renderPlan($('plan'), ui.viewing, { interactive: ui.viewing === ui.seat }); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && ui.selected !== null && !$('detail').open) { ui.selected = null; ui.pending = null; render(); } });

  try {
    [engine] = await Promise.all([engineFromUrl(new URL('game/', location.href)), initAssets()]);
  } catch (e) {
    $('loading').textContent = `The crates would not open: ${e.message}`;
    window.WavedashHook?.ready();
    throw e;
  }
  cleanEngine(engine);   // the works' words as plain text (js/titles.js)
  W = engine.world;
  digs = initFinds({ engine, toast });
  campaign = initCampaign({ engine, show, openDetail, chip, label, img, toast, longEngine: loadLong, finds: digs, findBadge, findMark, guide: () => guideUi?.update(), guideTerms: () => guideUi?.decorate() });
  exporter = initExport({ engine, toast });
  $('end-export').addEventListener('click', () => exporter.open(quickCabinet(online ? online.seat : 0)));
  $('c-export-btn').addEventListener('click', () => { $('c-menu').close(); exporter.open(campaign?.exportMuseum()); });
  $('c-end-export').addEventListener('click', () => exporter.open(campaign?.exportMuseum()));
  together = initOnline({
    engine, show, toast, label, campaign, longEngine: loadLong,
    enterOnline(ctrl) {
      online = ctrl;
      st = ctrl.st;
      gameFinds = null;   // online rooms are played without finds (README.md)
      Object.assign(ui, { seat: ctrl.seat, viewing: ctrl.seat, selected: null, hover: null, pending: null, swap: null, shownSeat: ctrl.seat, lastHung: null });
      if ($('menu').open) $('menu').close();
      proceed();
    },
    refresh(opts = {}) {
      if (!online || !st) return;
      if (opts.step) {
        const mine = opts.step.picks.find((p) => p.seat === online.seat);
        if (mine) ui.lastHung = { seat: online.seat, cell: mine.cell };
        ui.swap = null;
      }
      if (ui.selected !== null && !st.hands[ui.seat].includes(ui.selected)) { ui.selected = null; ui.pending = null; ui.hover = null; }
      if (!$('play').hidden) render();
      if ($('menu').open) renderMenuOnline();
    },
    showEnd,
    leaveOnline() {
      online = null;
      st = null;
      campaign?.offline();
      document.body.classList.remove('is-online');
      if ($('menu').open) $('menu').close();
      showStart();
    },
  });
  // The title page's one-way link to the children's game, in Italian in an Italian browser.
  const kids = document.getElementById('for-children');
  if (kids && langOf() === 'it') { kids.innerHTML = 'Per bambini dai quattro ai sei anni: <b>Piccole meraviglie</b>'; kids.lang = 'it'; }
  guideUi = initGuide({
    quick: () => (st && !campaignOnly() ? { engine, st, ui, online, picked: hasPicked(ui.seat), finds: !!st.setup?.finds } : null),
    campaign: () => campaign,
    relayout: () => { if (!$('play').hidden && st) render(); else if (!$('campaign').hidden) campaign?.refresh(); },
  });
  guideUi.update();
  $('loading').textContent = `${engine.deck.length.toLocaleString('en')} works from the world's collections, ready.`;
  window.WavedashHook?.ready();
  keepForOffline();
  const saved = readSave();
  $('resume').hidden = !saved;
  const q = new URLSearchParams(location.search);
  // Inside Discord (an Activity's frame): the SDK, the call's room and its people (js/activity.js,
  // loaded only there). Its failure leaves the game as it is, to play on this device.
  if (activityParams(location.search)) {
    import('./activity.js').then((m) => m.startActivity({ together, toast, show, isTitle: () => !$('start').hidden && !together.net }))
      .then((a) => { activity = a; }).catch((e) => { console.error(e); toast(`Discord: ${e.message}`, 6000); });
    return;
  }
  if (q.get('join')) { together.join(q.get('join'), true); return; }
  if (q.get('seed')) $('seed').value = q.get('seed');
  if (q.get('players')) {
    const players = q.get('players').split(',').map((s) => s.trim()).filter(Boolean).slice(0, MAX_LOCAL);
    begin({ seed: $('seed').value, players: players.length ? players : ['You'] });
  }
}

/** Asks the service worker to keep every work's image, for play without a connection. */
function keepAll() {
  const note = $('keep-note');
  const sw = navigator.serviceWorker;
  if (!sw || !sw.controller) { note.textContent = 'Offline play needs the installed page (https), not this frame.'; return; }
  // Every image (the packs hold the long campaign's works too), and the long campaign's works' data.
  const urls = [...assetUrls(engine.deck), 'data/artworks-long.json'].map((u) => new URL(u, location.href).href);
  note.textContent = `Keeping every work's image and record, ${urls.length.toLocaleString('en')} files (about ${Math.round(engine.deck.length * 17 / 1024)} MB)…`;
  sw.addEventListener('message', (e) => {
    if (!e.data || e.data.kept === undefined) return;
    note.textContent = e.data.finished ? 'Every work is kept: the cabinet opens without a connection.' : `Kept ${e.data.kept.toLocaleString('en')} of ${urls.length.toLocaleString('en')}…`;
  });
  sw.controller.postMessage({ keep: urls });
}

function showStart() {
  show('start');
}

/** The menu: online, the room's code, and for the host the clock and the seats of curators who left. */
function openMenu() {
  $('menu-seed').textContent = online ? `Room ${online.code} · seed ${st.seed}` : `Seed: ${st.seed}`;
  $('quit-btn').textContent = online ? 'Leave the room' : 'Leave this game';
  renderMenuOnline();
  $('menu').showModal();
}

function renderMenuOnline() {
  const box = $('menu-online');
  box.replaceChildren();
  box.hidden = !online;
  if (!online) return;
  box.append(el('p', { class: 'hint' }, 'Reload, or come back with the room\'s link: the game is rebuilt from the room\'s log.'));
  if (!online.owner) return;
  box.append(el('button', { type: 'button', class: 'btn small', id: 'pause-btn' }, online.paused ? 'Start the clock again' : 'Pause the clock'));
  box.lastChild.addEventListener('click', () => { online.pause(); $('menu').close(); });
  for (const seat of online.away) {
    if (seat === online.seat) continue;
    const b = el('button', { type: 'button', class: 'btn small' }, `${nameOf(seat)} has left: let the computer curate`);
    b.addEventListener('click', () => { online.release(seat); $('menu').close(); });
    box.append(b);
  }
  // Curators the computer picks for after two missed picks: the host may give them their seat back.
  for (const seat of online.autos || []) {
    if (seat === online.seat) continue;
    const b = el('button', { type: 'button', class: 'btn small', 'data-wake': seat }, `${nameOf(seat)} missed two picks: give the cabinet back`);
    b.addEventListener('click', () => { online.wake(seat); $('menu').close(); });
    box.append(b);
  }
}

/** Whether the page's `st` is not a quick game's (it always is: the campaign keeps its own). */
const campaignOnly = () => !st || !st.museums || !st.hands;

// For tests and the curious: the engine, the state, and the moves.
window.__wunderkammer = {
  get engine() { return engine; },
  get state() { return st; },
  get online() { return online; },
  get together() { return together; },
  get activity() { return activity; },
  get ui() { return ui; },
  get campaign() { return campaign; },
  get longEngine() { return longEngine; },
  loadLong,
  get exporter() { return exporter; },
  get finds() { return digs; },
  get guide() { return guideUi; },
  get gameFinds() { return gameFinds; },
  quickCabinet: (seat) => quickCabinet(seat),
  select, hang, drawBack, openDetail,
};

boot();
