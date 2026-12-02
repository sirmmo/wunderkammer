// Wunderkammer's page: the title page, the draft into the floor plan, the curtain between
// curators at one table, the exhibition at the end, and a work's full card. The long campaign
// has its own module (campaign.js), which borrows the work's card from here. The rules are all
// OpenCurator's (vendor/opencurator), configured by game/; this file only shows them and sends
// the player's commands. The game in progress is saved (its seed, setup and commands) after
// every move and replayed on return.
import { engineFromUrl } from '../vendor/opencurator/src/browser.js';
import { keepForOffline } from './install.js';
import { el, esc, roman, fmtDate } from './util.js';
import { initAssets, imageUrl, rawRecord, assetUrls } from './assets.js';
import { initCampaign } from './campaign.js';

const $ = (id) => document.getElementById(id);
const SAVE = 'wunderkammer.game';
const NAMES = ['Anna', 'Ben', 'Clara', 'Daniel'];
const FACETS = ['type', 'culture', 'era', 'place', 'subject', 'material'];
const touchy = matchMedia('(hover: none), (pointer: coarse)');

let engine = null;
let campaign = null;
let W = null;
let st = null;
const ui = { seat: 0, viewing: 0, selected: null, hover: null, pending: null, swap: null, shownSeat: null, lastHung: null };

// ------------------------------------------------------------------------------------- words

const label = (facet, value) => {
  const f = W.facetById.get(facet);
  const v = f && f.values[f.index.get(value)];
  return v ? v.label : value;
};
const facetLabel = (facet) => W.facetById.get(facet)?.label || facet;
const work = (id) => engine.work(id);
const img = (w) => imageUrl(w);   // from the packs (js/assets.js)
const goalDef = (id) => W.goals.find((g) => g.id === id);
const themeDef = (id) => W.themes.find((t) => t.id === id);
const solo = () => st.players.length === 1;

function chip(facet, value, extra = '') {
  return `<span class="chip ${facet} ${extra}" title="${esc(facetLabel(facet))}"><span>${esc(label(facet, value))}</span></span>`;
}
const chips = (w, hits = new Set()) => FACETS.map((f) => chip(f, w.tags[f], `${hits.has(f) ? 'hit' : ''} ${st && st.vogue.includes(`${f}:${w.tags[f]}`) ? 'vogue-tag' : ''}`)).join('');

function toast(text, ms = 2600) {
  const t = $('toast');
  t.textContent = text;
  const tray = $('tray');
  t.style.top = !$('play').hidden && tray.offsetHeight ? `${Math.max(60, tray.getBoundingClientRect().top - 64)}px` : '';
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
    begin({ seed: seed.value.trim() || 'cabinet', players });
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
    else localStorage.setItem(SAVE, JSON.stringify(engine.save(st)));
  } catch { /* private window: the game goes on unsaved */ }
}

function show(id) {
  for (const s of ['start', 'play', 'curtain', 'end', 'campaign', 'c-end']) $(s).hidden = s !== id;
  if (id === 'play') requestAnimationFrame(fit);
}

function begin(setup) {
  st = engine.newGame(setup);
  ui.shownSeat = null;
  writeSave();
  history.replaceState(null, '', `?seed=${encodeURIComponent(setup.seed)}`);
  proceed();
}

function resume(saved) {
  try {
    st = engine.load(saved);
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
  if (id === null || st.over || st.taken[seat] || st.museums[seat].cells[cell] !== null) return;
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
  renderBar();
  renderPlan($('plan'), ui.viewing, { interactive: ui.viewing === ui.seat });
  renderHand();
  renderSide();
  renderPreview();
  fit();
}

function renderBar() {
  $('turn').textContent = `Round ${roman(st.round + 1)} of ${roman(W.draft.rounds)} · pick ${st.pick + 1} of ${W.draft.picks}`;
  const nav = $('curators');
  nav.replaceChildren();
  if (solo()) return;
  st.players.forEach((p, seat) => {
    const b = el('button', { type: 'button', 'aria-pressed': String(seat === ui.viewing), title: `See ${p.name}'s cabinet` });
    b.innerHTML = `${esc(p.name)}<b>${engine.score(st, seat).total}</b>`;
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
        if (ui.lastHung && ui.lastHung.seat === seat && ui.lastHung.cell === i) { btn.classList.add('new'); }
        if (ui.swap && ui.swap.includes(i)) btn.classList.add('match');
        btn.addEventListener('click', () => {
          if (interactive && ui.swap) return pickSwap(i);
          openDetail(id);
        });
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
  $('hand-title').textContent = solo() ? 'The dealer offers' : `${st.players[seat].name}'s hand`;
  $('hand-note').textContent = viewingOther
    ? `You are looking at ${st.players[ui.viewing].name}'s cabinet.`
    : ui.swap ? 'Choose two hung works to exchange.'
      : ui.selected ? (touchy.matches ? 'Tap a place to see what it brings, then tap again.' : 'Choose a place: each shows what it would bring.')
        : solo() ? 'Take one work; the rest are sold off.' : `Take one; the rest pass to the ${engine.passDirection(st) > 0 ? 'left' : 'right'}.`;
  hand.replaceChildren();
  for (const id of st.hands[seat]) {
    const w = work(id);
    const card = el('div', { class: 'card', role: 'option', tabindex: 0, 'aria-selected': String(ui.selected === id), 'data-work': id });
    card.innerHTML = `<div class="pic"><img src="${esc(img(w))}" alt="" decoding="async"></div>
      <h4>${esc(w.title)}</h4>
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

function select(id) {
  if (st.over || st.taken[ui.seat]) return;   // hung already: the curtain is coming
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
  $('plan-title').textContent = solo() ? 'Your cabinet' : `${st.players[ui.viewing].name}'s cabinet`;
}

function renderPreview() {
  const box = $('preview');
  const seat = ui.seat;
  const at = ui.pending ?? ui.hover;
  if (ui.viewing !== seat || ui.selected === null) {
    $('plan-note').textContent = ui.viewing !== seat ? 'A visit: you cannot hang anything here.' : '';
    box.innerHTML = ui.viewing === seat && !ui.swap ? `<span class="hint">${touchy.matches ? 'Tap' : 'Choose'} a work from your hand${touchy.matches ? '' : ', or drag it onto the plan'}.</span>` : '';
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
    engine.swap(st, ui.seat, a, b);
    writeSave();
    ui.swap = null;
    toast('Rehung.');
  }
  render();
}

// ------------------------------------------------------------------------------------- a work's full card

const SOURCES = { met: 'The Metropolitan Museum of Art Open Access', aic: 'Art Institute of Chicago API', wikidata: 'Wikidata', rijksmuseum: 'Rijksmuseum data services' };
const link = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>`;

/**
 * A work's full card: the image, the label, the links back, and its source's own record. The
 * campaign adds `extra`: its html (the work's provenance and fame in the game) and a `bind`
 * function for its buttons.
 */
function openDetail(id, extra = null) {
  const w = work(id);
  const src = SOURCES[w.source] || w.source;
  const museum = w.museum && w.museum !== 'unknown' ? w.museum : 'the museum';
  const objectPage = w.museum_url || (w.source !== 'wikidata' ? w.source_url : '');
  const asGiven = [['Kind', w.source_type], ['Culture', w.source_culture], ['Made in', w.source_place], ['Medium', w.source_medium]].filter(([, v]) => v);
  const maker = w.maker === 'unknown' ? 'Maker unknown' : w.maker;
  const makerIds = [w.maker_qid && link(`https://www.wikidata.org/wiki/${w.maker_qid}`, w.maker_qid), w.maker_ulan && link(/^https?:/.test(w.maker_ulan) ? w.maker_ulan : `http://vocab.getty.edu/page/ulan/${w.maker_ulan}`, 'ULAN'), w.maker_viaf && link(/^https?:/.test(w.maker_viaf) ? w.maker_viaf : `https://viaf.org/viaf/${w.maker_viaf}`, 'VIAF')].filter(Boolean);
  $('detail-body').innerHTML = `
    <div class="big-pic"><img src="${esc(img(w))}" alt="${esc(w.title)}"></div>
    <div class="label">
      <h2 id="detail-title">${esc(w.title)}</h2>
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
      <p class="credit">Image: ${w.image_page ? link(w.image_page, w.image_credit) : esc(w.image_credit)} (${esc(w.image_licence)}).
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
    $('end-title').textContent = `${win.name}'s cabinet carries the day`;
    $('end-sub').textContent = stand[1] && stand[1].total === win.total ? `Tied on ${win.total} points; won on ${tieReason(stand[0], stand[1])}.` : `With ${win.total} points.`;
  }
  $('standings').innerHTML = `<table><thead><tr><th>Curator</th><th><span class="long">Neighbours</span><span class="short">Edges</span></th><th><span class="long">Sequences</span><span class="short">Lines</span></th><th>Rooms</th><th>Goals</th><th>Vogue</th><th>Total</th></tr></thead><tbody>
    ${stand.map((r, k) => `<tr class="${k === 0 ? 'first' : ''}"><td>${esc(r.name)}</td><td>${r.adjacency}</td><td>${r.sequences}</td><td>${r.rooms}</td><td>${r.goals}</td><td>${r.fashion}</td><td class="total">${r.total}</td></tr>`).join('')}
  </tbody></table>`;
  const gal = $('galleries');
  gal.replaceChildren();
  for (const r of stand) {
    const combos = bestCombos(r.score, r.seat);
    const sec = el('section', { class: 'gallery' });
    sec.innerHTML = `<h2>${esc(solo() ? 'Your cabinet' : `${r.name}'s cabinet`)}</h2><p class="gal-sub">${r.total} points · the best of it outlined in gold</p>`;
    const wrap = el('div', { class: 'plan-wrap' });
    const plan = el('div', { class: 'plan' });
    wrap.append(plan);
    sec.append(wrap);
    gal.append(sec);
    const mark = new Set(combos.slice(0, 3).flatMap((c) => c.cells));
    const room = gal.clientWidth - (gal.clientWidth < 600 ? 44 : 120);
    const size = Math.max(44, Math.min(112, Math.floor(room / W.grid.width)));
    plan.style.setProperty('--cell', `${size}px`);
    renderPlan(plan, r.seat, { interactive: false, mark });
    const ul = el('ul', { class: 'combos' });
    ul.innerHTML = combos.slice(0, 5).map((c) => `<li><b>+${c.points}</b><span>${esc(c.text)}</span><span class="thumbs">${c.cells.slice(0, 5).map((cell) => `<img src="${esc(img(work(st.museums[r.seat].cells[cell])))}" alt="">`).join('')}</span></li>`).join('');
    sec.append(ul);
  }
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
  $('curtain-btn').addEventListener('click', drawBack);
  $('swap-btn').addEventListener('click', toggleSwap);
  $('confirm-btn').addEventListener('click', () => { if (ui.pending !== null) hang(ui.pending); });
  $('cancel-btn').addEventListener('click', () => { ui.pending = null; render(); });
  $('side-btn').addEventListener('click', () => $('side').classList.toggle('open'));
  $('side').addEventListener('click', (e) => { if (e.target === $('side')) $('side').classList.remove('open'); });
  $('menu-btn').addEventListener('click', () => { $('menu-seed').textContent = `Seed: ${st.seed}`; $('menu').showModal(); });
  $('keep-btn').addEventListener('click', keepAll);
  $('quit-btn').addEventListener('click', () => { $('menu').close(); try { localStorage.removeItem(SAVE); } catch { /* */ } location.href = location.pathname; });
  $('rules-btn').addEventListener('click', () => { $('menu').close(); location.href = `${location.pathname}#rules`; showStart(); document.querySelector('.leaf').open = true; });
  $('again-btn').addEventListener('click', () => { $('seed').value = `cabinet-${Math.floor(1000 + Math.random() * 9000)}`; begin({ seed: $('seed').value, players: st.players.map((p) => p.name) }); });
  $('same-btn').addEventListener('click', () => begin({ seed: st.seed, players: st.players.map((p) => p.name) }));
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
  W = engine.world;
  campaign = initCampaign({ engine, show, openDetail, chip, label, img, toast });
  $('loading').textContent = `${engine.deck.length.toLocaleString('en')} works from the world's collections, ready.`;
  window.WavedashHook?.ready();
  keepForOffline();
  const saved = readSave();
  $('resume').hidden = !saved;
  const q = new URLSearchParams(location.search);
  if (q.get('seed')) $('seed').value = q.get('seed');
  if (q.get('players')) {
    const players = q.get('players').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 4);
    begin({ seed: $('seed').value, players: players.length ? players : ['You'] });
  }
}

/** Asks the service worker to keep every work's image, for play without a connection. */
function keepAll() {
  const note = $('keep-note');
  const sw = navigator.serviceWorker;
  if (!sw || !sw.controller) { note.textContent = 'Offline play needs the installed page (https), not this frame.'; return; }
  const urls = assetUrls(engine.deck).map((u) => new URL(u, location.href).href);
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

// For tests and the curious: the engine, the state, and the moves.
window.__wunderkammer = {
  get engine() { return engine; },
  get state() { return st; },
  get ui() { return ui; },
  get campaign() { return campaign; },
  select, hang, drawBack, openDetail,
};

boot();
