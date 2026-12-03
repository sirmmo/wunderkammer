// Wunderkammer's long campaign, 1750 to 1850: the museum (its plan, wings and storeroom), the
// world map for expeditions, the auction, the ledger, the timeline of events, the news at each
// turn, and the century's verdict. The rules are OpenCurator's campaign (vendor/opencurator),
// configured by game/campaign.toml and its scripts; this file shows the state and sends the
// player's commands. The campaign is saved (seed, setup, commands) after every command and
// replayed on return. Online (js/online.js), several curators' museums share the century: each
// command goes to the room, every browser runs the same table on the room's log, and the turn
// resolves for all at once when everyone has ended it (or the clock runs out); `online` is then the
// room's handle and SEAT this curator's museum.
import { el, esc, roman, fmtDate } from './util.js';

const $ = (id) => document.getElementById(id);
const SAVE = 'wunderkammer.campaign';
const FACETS = ['type', 'culture', 'era', 'place', 'subject', 'material'];
const touchy = matchMedia('(hover: none), (pointer: coarse)');
let SEAT = 0;
let online = null;

let E = null; let c = null; let W = null; let CW = null; let P = null;
let st = null;
const ui = { tab: 'museum', selected: null, hover: null, pending: null, moving: null, region: null, building: false, seen: 0, bids: {} };

const money = (x) => `£${Math.round(x).toLocaleString('en')}`;
const num = (x) => Math.round(x).toLocaleString('en');
const pc = (x) => `${Math.round(x * 100)}%`;
const work = (id) => c.works.get(id);
const me = () => st.museums[SEAT];
const regionName = (id) => W.places[W.placeIndex.get(id)]?.name || id;
const yearsOf = (turn) => { const [a, b] = c.turnYears(turn); return a === b ? `${a}` : `${a}–${String(b).slice(-2)}`; };
const odds = (p) => (p <= 0.005 ? 'almost none' : p < 0.08 ? `about 1 in ${Math.round(1 / p)}` : pc(p));
const maker = (w) => (w.maker === 'unknown' ? 'Maker unknown' : w.maker);
const provName = (how) => c.texts.provenance?.[how] || how;
const ruleName = (r) => c.texts.rules?.[r] || r;

// ------------------------------------------------------------------------------------- setup

/** Wires the campaign into the page; returns its handle (for tests), or null if the game has none. */
export function initCampaign(page) {
  E = page.engine; c = E.campaign; P = page;
  if (!c) return null;
  W = E.world; CW = c.world;
  setupStart();
  bind();
  const q = new URLSearchParams(location.search);
  if (q.get('campaign') === 'resume' && readSave()) resume(readSave());
  else if (q.get('campaign') === 'new') begin({ seed: q.get('seed') || `museum-${Math.floor(1000 + Math.random() * 9000)}`, players: [q.get('museum') || 'The Museum'], timeline: q.get('timeline') || 'history' });
  return {
    get state() { return st; }, get ui() { return ui; }, context: c,
    begin, resume, act, endTurn, showTab, decide, openWork, selectRegion,
    enterOnline, onlineStep, onlineRefresh, showEnd,
    /** Back from a room: the next campaign is this device's own again. */
    offline() { online = null; SEAT = 0; st = null; if ($('c-news').open) $('c-news').close(); if ($('c-menu').open) $('c-menu').close(); },
  };
}

function setupStart() {
  const modes = document.querySelectorAll('input[name=mode]');
  const sync = () => {
    const camp = document.querySelector('input[name=mode]:checked').value === 'campaign';
    document.querySelector('.quick-only').hidden = camp;
    document.querySelector('.campaign-only').hidden = !camp;
    $('begin').textContent = camp ? 'Found the museum' : 'Open the cabinet';
    $('c-resume').hidden = !camp || !readSave();
    $('resume').style.display = camp ? 'none' : '';
    if (camp && /^cabinet-/.test($('seed').value)) $('seed').value = `museum-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!camp && /^museum-/.test($('seed').value)) $('seed').value = `cabinet-${Math.floor(1000 + Math.random() * 9000)}`;
  };
  modes.forEach((r) => r.addEventListener('change', sync));
  document.querySelectorAll('input[name=timeline]').forEach((r) => r.addEventListener('change', () => {
    $('timeline-note').textContent = document.querySelector('input[name=timeline]:checked').value === 'history'
      ? 'The real events, at their dates: the British Museum opens in 1759, the Louvre in 1793, Napoleon\'s armies take Italy\'s pictures in 1796…'
      : 'The same kinds of events, shuffled by the seed and told as fiction: openings, wars, fashions and claims, in an order nobody can foresee.';
  }));
  $('setup').addEventListener('submit', (e) => {
    if (document.querySelector('input[name=mode]:checked').value !== 'campaign') return;
    e.preventDefault();
    const name = $('c-name').value.trim() || 'The Museum';
    begin({ seed: $('seed').value.trim() || 'museum', players: [name], timeline: document.querySelector('input[name=timeline]:checked').value });
  });
  $('c-resume').addEventListener('click', () => { const s = readSave(); if (s) resume(s); });
  sync();
}

function readSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE) || 'null');
    return s && s.engine === 'opencurator' && s.mode === 'campaign' && s.game === W.id ? s : null;
  } catch { return null; }
}
function writeSave() {
  if (online) return;   // online, the room keeps the game
  try {
    if (st.over) localStorage.removeItem(SAVE);
    else localStorage.setItem(SAVE, JSON.stringify(c.save(st)));
  } catch { /* a private window: the campaign goes on unsaved */ }
}

function begin(setup) {
  st = c.newCampaign({ ...setup, players: setup.players.map((x) => x.slice(0, 32)) });
  ui.seen = 0; ui.selected = null; ui.region = null; ui.tab = 'museum'; ui.bids = {};
  writeSave();
  history.replaceState(null, '', `?campaign=resume`);
  P.show('campaign');
  render();
  showNews({ first: true });
}

function resume(saved) {
  try {
    st = c.load(saved);
  } catch (e) {
    console.warn('The saved campaign does not replay:', e);
    try { localStorage.removeItem(SAVE); } catch { /* */ }
    $('c-resume').hidden = true;
    return;
  }
  ui.seen = st.cards.length; ui.selected = null; ui.tab = 'museum';
  if (st.over) { showEnd(); return; }
  P.show('campaign');
  render();
  if (c.questions(st, SEAT).length) showNews({});
}

/** Sends a command; says why if it is refused. Online, it goes to the room (which answers for everyone). */
function act(cmd) {
  if (online) {
    if (online.ended) { P.toast('You have ended the turn: wait for the others.', 2400); return false; }
    const ok = online.act(cmd);
    render();
    return ok;
  }
  try {
    c.apply(st, { seat: SEAT, ...cmd });
  } catch (e) {
    P.toast(e.message.replace(/^\w/, (x) => x.toUpperCase()), 3200);
    return false;
  }
  writeSave();
  render();
  return true;
}

function endTurn(force = false) {
  if (st.over) return;
  if (!force && c.questions(st, SEAT).length) { showNews({ before: true }); return; }
  if (online) {
    ui.selected = null; ui.pending = null; ui.moving = null; ui.building = false;
    online.endTurn();
    render();
    return;
  }
  const year = yearsOf(st.turn);
  ui.selected = null; ui.pending = null; ui.moving = null; ui.building = false;
  act({ type: 'end' });
  if (st.over) { writeSave(); showEnd(); return; }
  showNews({ ended: year });
}

// ------------------------------------------------------------------------------------- online

/** The room's campaign begins (or comes back, after a reload): this curator's museum, at its turn. */
function enterOnline(ctrl) {
  online = ctrl;
  SEAT = ctrl.seat;
  st = ctrl.st;
  Object.assign(ui, { selected: null, hover: null, pending: null, moving: null, region: null, building: false, bids: {}, tab: 'museum', viewing: null });
  const fresh = !ctrl.table.log.some((x) => x.op === 'step');
  ui.seen = fresh ? 0 : st.cards.length;
  if (st.over) { showEnd(); return; }
  P.show('campaign');
  render();
  if (fresh && !ctrl.table.log.some((x) => x.faction === SEAT)) showNews({ first: true });
  else if (c.questions(st, SEAT).length) showNews({});
}

/** The room ended the turn: everyone's museum has moved on a turn. */
function onlineStep(report) {
  if (!online) return;
  st = online.st;
  ui.selected = null; ui.pending = null; ui.moving = null; ui.building = false; ui.bids = {};
  if (st.over) { if ($('c-news').open) $('c-news').close(); showEnd(); return; }
  showNews({ ended: report ? yearsOf(report.turn) : '' });
}

function onlineRefresh() {
  if (!online || !st) return;
  if (!$('campaign').hidden) render();
}

/** Online: who plays each museum, and who has ended the turn; the clock. */
function renderOnline() {
  const box = $('c-curators');
  box.hidden = !online;
  document.querySelector('#c-tabs [data-tab="others"]').hidden = !online;
  if (!online) return;
  box.replaceChildren();
  for (let s = 0; s < online.table.size; s++) {
    const status = online.status(s);
    const b = el('button', { type: 'button', class: `o-seat ${status}${s === SEAT ? ' me' : ''}`, title: `${online.nameOf(s)}, ${online.cabinet(s).name}: ${{ done: 'has ended the turn', working: 'at work', computer: 'the computer', away: 'away' }[status] || ''}`, 'data-seat': s });
    b.append(online.crest(s), el('i', { class: 'o-mark' }));
    b.addEventListener('click', () => { ui.viewing = s; showTab(s === SEAT ? 'museum' : 'others'); });
    box.append(b);
  }
  const btn = $('c-end-turn');
  if (online.ended) {
    const w = online.waitingFor.map((x) => online.nameOf(x));
    btn.textContent = w.length ? `Waiting for ${w.length > 1 ? `${w.length} curators` : w[0]}…` : 'The turn ends…';
    btn.disabled = true;
  } else { btn.textContent = 'End the turn'; btn.disabled = false; }
}

/** Online: the other museums, as the public sees them (their plans; their money is their own). */
function renderOthers() {
  const box = $('c-others');
  const order = st.museums.map((m, s) => s).filter((s) => s !== SEAT);
  if (ui.viewing !== null && ui.viewing !== undefined && order.includes(ui.viewing)) order.sort((a, b) => (b === ui.viewing) - (a === ui.viewing));
  box.innerHTML = `<header class="auction-head"><h2>The other museums, ${yearsOf(st.turn)}</h2>
    <p class="hint">What visitors see: the plans, quality, visitors and reputation. Their money, bids and plans for expeditions are their own.</p></header>`;
  for (const s of order) {
    const m = st.museums[s];
    const human = s < online.table.size;
    const sec = el('section', { class: 'gallery other-museum', 'data-seat': s });
    if (human) sec.style.setProperty('--c', online.cabinet(s).colour);
    const head = el('h2', {});
    if (human) head.append(online.crest(s), ' ');
    head.append(human ? `${online.nameOf(s) === m.name ? m.name : `${online.nameOf(s)}: ${m.name}`}` : m.name);
    const facts = `Quality ${m.quality} · ${num(m.visitors)} visitors last turn · reputation ${m.reputation} · ${m.wings} wing${m.wings > 1 ? 's' : ''} · ${m.cells.filter(Boolean).length} works hung${human ? ` · ${online.who(s)}` : ' · a rival, the computer'}`;
    sec.append(head, el('p', { class: 'gal-sub' }, facts));
    const wrap = el('div', { class: 'plan-wrap c-plan-wrap' });
    const plan = el('div', { class: 'plan' });
    wrap.append(plan);
    sec.append(wrap);
    box.append(sec);
    renderPlan(plan, { interactive: false, museum: m, seat: s });
  }
}

function bind() {
  $('c-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });
  $('c-end-turn').addEventListener('click', () => endTurn());
  $('c-menu-btn').addEventListener('click', () => {
    $('c-menu-seed').textContent = `${online ? `Room ${online.code} · ` : ''}${me().name} · seed ${st.seed} · ${st.timeline === 'history' ? 'history as it happened' : 'a history of chance'}`;
    $('c-abandon-btn').hidden = !!online;
    $('c-leave-btn').textContent = online ? 'Leave the room' : 'Back to the title page';
    $('c-menu-note').textContent = online ? 'Reload, or come back with the room\'s link: the century is rebuilt from the room\'s log.' : 'Saved after every move: close the page and continue later.';
    $('c-menu').showModal();
  });
  $('c-leave-btn').addEventListener('click', () => {
    $('c-menu').close();
    if (online) { online.leave(); return; }
    history.replaceState(null, '', location.pathname); P.show('start'); document.querySelector('input[name=mode][value=campaign]').checked = true; document.querySelector('input[name=mode]').dispatchEvent(new Event('change'));
  });
  $('c-abandon-btn').addEventListener('click', () => {
    const b = $('c-abandon-btn');
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Abandon it: the save is lost'; return; }
    b.dataset.sure = ''; b.textContent = 'Abandon this campaign';
    try { localStorage.removeItem(SAVE); } catch { /* */ }
    $('c-menu').close(); location.href = location.pathname;
  });
  $('c-rules-btn').addEventListener('click', () => { $('c-menu').close(); P.show('start'); $('campaign-rules').open = true; $('campaign-rules').scrollIntoView(); });
  $('c-news-ok').addEventListener('click', () => $('c-news').close());
  $('c-news').addEventListener('click', (e) => { if (e.target === $('c-news')) $('c-news').close(); });
  $('c-side-btn').addEventListener('click', () => $('c-side').classList.toggle('open'));
  $('c-side').addEventListener('click', (e) => { if (e.target === $('c-side')) $('c-side').classList.remove('open'); });
  $('c-confirm-btn').addEventListener('click', () => { if (ui.pending !== null) hang(ui.pending); });
  $('c-cancel-btn').addEventListener('click', () => { ui.pending = null; render(); });
  $('c-again-btn').addEventListener('click', () => begin({ seed: `museum-${Math.floor(1000 + Math.random() * 9000)}`, players: [st.museums[SEAT].name], timeline: st.timeline }));
  $('c-title-btn').addEventListener('click', () => { if (online) { online.leave(); return; } history.replaceState(null, '', location.pathname); P.show('start'); });
  addEventListener('resize', () => { if (st && !$('campaign').hidden) render(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && (ui.selected !== null || ui.moving !== null) && !$('detail').open) { ui.selected = null; ui.moving = null; ui.pending = null; render(); } });
}

function showTab(tab) {
  ui.tab = tab;
  if (tab !== 'museum') { ui.selected = null; ui.moving = null; ui.pending = null; }
  render();
  document.querySelector('.camp-main').scrollTop = 0;
}

// ------------------------------------------------------------------------------------- rendering

function render() {
  if (!st || $('campaign').hidden) return;
  renderBar();
  for (const b of document.querySelectorAll('#c-tabs [data-tab]')) {
    b.setAttribute('aria-selected', String(b.dataset.tab === ui.tab));
    if (b.dataset.tab === 'timeline') { const n = c.questions(st, SEAT).length; b.innerHTML = `The timeline${n ? ` <b class="badge">${n}</b>` : ''}`; }
    if (b.dataset.tab === 'auction') b.innerHTML = `The auction${Object.keys(st.lots.reduce((a, l) => (l.bids[SEAT] ? { ...a, x: 1 } : a), {})).length ? ' <b class="badge quiet">bid</b>' : ''}`;
    if (b.dataset.tab === 'world') b.innerHTML = `The world${me().expeditions.length ? ` <b class="badge quiet">${me().expeditions.length}</b>` : ''}`;
  }
  renderOnline();
  for (const p of document.querySelectorAll('#campaign .tab-panel')) p.hidden = p.dataset.panel !== ui.tab;
  $('c-tray').hidden = ui.tab !== 'museum';
  $('campaign').classList.toggle('no-tray', ui.tab !== 'museum');
  if (ui.tab === 'museum') { renderPlan(); renderStore(); renderSide(); renderPreview(); }
  else if (ui.tab === 'world') renderWorld();
  else if (ui.tab === 'auction') renderAuction();
  else if (ui.tab === 'ledger') renderLedger();
  else if (ui.tab === 'timeline') renderTimeline();
  else if (ui.tab === 'others' && online) renderOthers();
}

function renderBar() {
  const m = me();
  $('c-museum').textContent = m.name;
  $('c-turn').innerHTML = `<span class="anno">Anno ${roman(st.year)}</span> <span>${yearsOf(st.turn)}</span> <span class="of">· turn ${st.turn + 1} of ${CW.turns}</span>${online ? '<span class="o-clock" id="o-clock"></span>' : ''}`;
  if (online) online.tick();
  const q = c.quality(st, SEAT);
  $('c-stats').innerHTML = `
    <span title="Money"><i>£</i>${num(m.money)}</span>
    <span title="Reputation (0-100)"><i>❦</i>${m.reputation}</span>
    <span title="Visitors expected this turn"><i>☉</i>${num(q.visitors)}</span>
    <span class="wide" title="Quality: the plan's score and the fame of what is hung"><i>✦</i>${q.quality}</span>`;
}

// ------------------------------------------------------------------------------------- the museum

function wallClasses(G, cell) {
  const out = [];
  const other = (x, y) => {
    const n = x < 0 || y < 0 || x >= G.width || y >= G.height ? -1 : G.at[y * G.width + x];
    if (n < 0) return true;
    if (G.cells[n].room !== cell.room) return true;
    return !G.neighbours[cell.i].includes(n);
  };
  if (other(cell.x, cell.y - 1)) out.push('wt');
  if (other(cell.x + 1, cell.y)) out.push('wr');
  if (other(cell.x, cell.y + 1)) out.push('wb');
  if (other(cell.x - 1, cell.y)) out.push('wl');
  return out.join(' ');
}

/** The plan's cell size: as big as the hall allows, never too small to tap. */
function cellSize(G) {
  const hall = document.querySelector('.c-hall');
  const main = document.querySelector('.camp-main');
  const narrow = innerWidth <= 560;
  const avail = (hall?.clientWidth || innerWidth) - (narrow ? 30 : 64);
  // The first wing (four rows and its name) fits the hall's height, where it can.
  const high = ((main?.clientHeight || innerHeight) - (narrow ? 120 : 150)) / 4.4;
  return Math.floor(Math.max(52, Math.min(avail / G.width, narrow ? 96 : Math.max(76, high), 118)));
}

/** The museum's plan: every wing, one under another, each with its name; works hung, estimates for a stored work. */
function renderPlan(root = $('c-plan'), { interactive = true, museum = me(), seat = SEAT } = {}) {
  const plan = c.planFor(museum.wings);
  const G = plan.grid;
  const size = interactive ? cellSize(G) : Math.max(40, Math.min(88, Math.floor((Math.min(innerWidth, 1000) - 60) / G.width)));
  root.style.setProperty('--cell', `${size}px`);
  root.style.setProperty('--cols', G.width);
  const band = Math.max(26, Math.round(size * 0.34));
  const rows = [`${band}px`];
  const bandAt = new Map([[-1, 0]]);
  for (let y = 0; y < G.height; y++) {
    const k = G.offsets.indexOf(y + 1);
    if (k > 0) { rows.push(`${band}px`); bandAt.set(y, k); } else rows.push('var(--cell)');
  }
  root.style.gridTemplateRows = rows.join(' ');
  root.replaceChildren();
  const estimates = interactive && ui.selected !== null ? estimateAll() : null;
  const best = estimates ? Math.max(0, ...estimates.values()) : 0;
  const top = [0];
  const addBand = (k) => {
    const w = CW.wings[k];
    const d = el('div', { class: 'wing-band' });
    d.innerHTML = `<span>${esc(w.name)}</span>`;
    root.append(d);
  };
  addBand(0);
  for (let y = 0; y < G.height; y++) {
    if (bandAt.has(y)) { addBand(bandAt.get(y)); continue; }
    for (let x = 0; x < G.width; x++) {
      const i = G.at[y * G.width + x];
      if (i < 0) { root.append(el('div', { class: 'cell hole' })); continue; }
      const cell = G.cells[i];
      const id = museum.cells[i];
      const btn = el('button', { type: 'button', class: `cell ${wallClasses(G, cell)}`, 'data-cell': i });
      if (cell.spot >= 0 && G.spots[cell.spot].multiplier > 1) {
        btn.classList.add('rotunda');
        if (!id && G.spots[cell.spot].cells[0] === i) btn.append(el('span', { class: 'spot-name' }, `${G.spots[cell.spot].name.replace(/^The /, '')} ×${G.spots[cell.spot].multiplier}`));
      }
      if (id) {
        const w = work(id);
        btn.classList.add('filled');
        btn.setAttribute('aria-label', `${w.title}, ${maker(w)}`);
        const f = el('div', { class: 'frame' });
        f.append(el('img', { src: P.img(w), alt: '', loading: 'lazy', decoding: 'async' }));
        btn.append(f);
        const pv = museum.prov[id];
        if (pv && (pv.how === 'spoils' || pv.contested)) btn.append(el('span', { class: 'prov-mark spoils', title: provName(pv.how) }, '⚑'));
        if (interactive && ui.moving === i) btn.classList.add('match');
        btn.addEventListener('click', () => {
          if (!interactive) return P.openDetail ? openWork(id, seat) : null;
          if (ui.moving !== null && ui.moving !== i) return move(ui.moving, i);
          if (ui.moving === i) { ui.moving = null; return render(); }
          openWork(id);
        });
      } else {
        btn.setAttribute('aria-label', `${cell.room >= 0 ? G.rooms[cell.room].name : 'A place'}, empty`);
        if (interactive && ui.moving !== null) {
          btn.classList.add('can');
          btn.addEventListener('click', () => move(ui.moving, i));
        } else if (interactive && ui.selected !== null) {
          btn.classList.add('can');
          const v = estimates.get(i);
          const at = ui.pending ?? ui.hover;
          if (at !== i) btn.append(el('span', { class: `est ${v <= 0 ? 'zero' : ''} ${v === best && v > 0 ? 'best' : ''}` }, `${v >= 0 ? '+' : ''}${v}`));
          else {
            btn.classList.add('hover');
            const f = el('div', { class: 'frame ghosted' });
            f.append(el('img', { src: P.img(work(ui.selected)), alt: '' }));
            btn.append(f);
            btn.append(el('span', { class: `seal ${v <= 0 ? 'zero' : ''}` }, `${v >= 0 ? '+' : ''}${v}`));
          }
          btn.addEventListener('mouseenter', () => { if (!touchy.matches && ui.hover !== i) { ui.hover = i; renderPlan(); renderPreview(); } });
          btn.addEventListener('mouseleave', () => { if (!touchy.matches && ui.hover === i) { ui.hover = null; renderPlan(); renderPreview(); } });
          btn.addEventListener('click', () => cellClick(i));
        } else btn.tabIndex = -1;
      }
      root.append(btn);
    }
  }
  // Row tops, for the rooms' names on their walls.
  let acc = 0;
  for (const r of rows) { acc += r === 'var(--cell)' ? size : band; top.push(acc); }
  roomLabels(root, G, size, (y) => top[y + 1]);
}

function roomLabels(root, G, size, topOf) {
  for (const r of G.rooms) {
    const cs = r.cells.map((i) => G.cells[i]);
    const y0 = Math.min(...cs.map((x) => x.y));
    const row = cs.filter((x) => x.y === y0);
    const x0 = Math.min(...row.map((x) => x.x)); const x1 = Math.max(...row.map((x) => x.x));
    const d = el('span', { class: 'room-name inside' }, r.name.replace(/^The /, ''));
    d.style.left = `${x0 * size + 6}px`;
    d.style.top = `${topOf(y0) + 4}px`;
    d.style.maxWidth = `${(x1 - x0 + 1) * size - 12}px`;
    root.append(d);
  }
}

function estimateAll() {
  const out = new Map();
  const m = me();
  const base = c.quality(st, SEAT).quality;
  const ctx = c.context;
  m.cells.forEach((x, i) => {
    if (x !== null) return;
    m.cells[i] = ui.selected;
    const store = m.store.indexOf(ui.selected);
    out.set(i, c.quality(st, SEAT).quality - base);
    m.cells[i] = null;
    void store; void ctx;
  });
  return out;
}

function cellClick(i) {
  if (ui.selected === null) return;
  if (touchy.matches && ui.pending !== i) { ui.pending = i; render(); return; }
  hang(i);
}

function hang(i) {
  const id = ui.selected;
  const p = c.previewHang(st, SEAT, id, i);
  if (act({ type: 'hang', work: id, cell: i })) {
    ui.selected = null; ui.pending = null; ui.hover = null;
    P.toast(`${work(id).title.slice(0, 48)} hung. Quality ${p.quality >= 0 ? '+' : ''}${p.quality}.`, 1800);
    render();
  }
}

function move(from, to) {
  ui.moving = null;
  if (act({ type: 'move', from, to })) P.toast(`Moved, for ${money(CW.economy.move_cost)}.`, 1600);
}

function renderPreview() {
  const box = $('c-preview');
  const at = ui.pending ?? ui.hover;
  if (ui.moving !== null) {
    $('c-plan-note').textContent = `Moving “${work(me().cells[ui.moving]).title.slice(0, 50)}”`;
    box.innerHTML = `<span class="hint">Choose its new place (an empty one, or a work to exchange it with): ${money(CW.economy.move_cost)} for the porters. Esc to cancel.</span>`;
    return;
  }
  if (ui.selected === null) {
    $('c-plan-note').textContent = `${me().cells.filter(Boolean).length} of ${me().cells.length} places hung`;
    box.innerHTML = `<span class="hint">${me().store.length ? `${touchy.matches ? 'Tap' : 'Choose'} a work in the storeroom to hang it: free on an empty wall.` : 'Open a hung work to move, lend, sell or return it.'}</span>`;
    return;
  }
  const w = work(ui.selected);
  $('c-plan-note').textContent = `Hanging “${w.title.length > 54 ? `${w.title.slice(0, 52)}…` : w.title}”`;
  if (at === null) { box.innerHTML = '<span class="hint">Every empty place shows the quality the work would add there.</span>'; return; }
  const p = c.previewHang(st, SEAT, ui.selected, at);
  const s = p.after.score; const b = c.quality(st, SEAT).score;
  const parts = [['neighbours', s.adjacency - b.adjacency], ['lines', s.sequences - b.sequences], ['rooms', s.rooms - b.rooms], ['goals', s.goals - b.goals], ['vogue', s.fashion - b.fashion], ['fame', p.fame]].filter(([, v]) => v);
  box.innerHTML = `<span class="total">${p.quality > 0 ? `+${p.quality}` : p.quality} quality here</span>
    <ul>${parts.map(([k, v]) => `<li><b>${v > 0 ? '+' : ''}${v}</b> ${k}</li>`).join('')}<li><b>${p.visitors >= 0 ? '+' : ''}${num(p.visitors)}</b> visitors a turn</li></ul>`;
}

function storeCard(id, { loan = null, coming = false } = {}) {
  const w = work(id);
  const m = me();
  const pv = m.prov[id];
  const fame = c.fame(st, id, SEAT).points;
  const card = el('div', { class: `card ${loan ? 'away' : ''}`, role: 'option', tabindex: 0, 'aria-selected': String(ui.selected === id), 'data-work': id });
  card.innerHTML = `<div class="pic"><img src="${esc(P.img(w))}" alt="" decoding="async"></div>
    <h4>${esc(w.title)}</h4>
    <p class="by">${esc(maker(w))} · ${esc(fmtDate(w))}</p>
    <div class="chips">${FACETS.map((f) => P.chip(f, w.tags[f], st.vogue.includes(`${f}:${w.tags[f]}`) ? 'vogue-tag' : '')).join('')}</div>
    <p class="card-foot"><span class="fame" title="Fame">✦ ${fame}</span><span class="prov ${pv && (pv.how === 'spoils' || pv.contested) ? 'spoils' : ''}">${loan ? `on loan · back ${c.turnYears(loan.back)[0]}` : esc(provName(pv?.how))}</span></p>
    <button class="info" type="button" aria-label="The full card">i</button>`;
  card.querySelector('.info').addEventListener('click', (e) => { e.stopPropagation(); openWork(id); });
  if (!loan && !coming) {
    card.addEventListener('click', () => select(id));
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(id); } });
  } else card.addEventListener('click', () => openWork(id));
  return card;
}

function select(id) {
  ui.moving = null;
  ui.selected = ui.selected === id ? null : id;
  ui.pending = null;
  if (ui.selected && !me().cells.includes(null)) P.toast('Every place is hung: take a work down, or build a wing.', 2600);
  render();
}

function renderStore() {
  const m = me();
  const box = $('c-store');
  box.replaceChildren();
  for (const id of m.store) box.append(storeCard(id));
  for (const l of m.loans) box.append(storeCard(l.work, { loan: l }));
  const upkeep = c.unitMoney('stored');
  const coming = m.expeditions.length ? ` ${m.expeditions.length} expedition${m.expeditions.length > 1 ? 's' : ''} away.` : '';
  $('c-store-note').textContent = m.store.length
    ? `${m.store.length} stored, ${money(upkeep)} a turn each.${m.loans.length ? ` ${m.loans.length} on loan.` : ''}${coming}`
    : `Empty.${m.loans.length ? ` ${m.loans.length} on loan.` : ''}${coming} Works come from the auction, expeditions, commissions and gifts.`;
  if (!m.store.length && !m.loans.length) box.append(el('p', { class: 'store-empty' }, 'The shelves are bare.'));
  $('c-confirm').hidden = !(ui.pending !== null && ui.selected !== null);
  if (ui.pending !== null && ui.selected !== null) $('c-confirm-btn').textContent = `Hang it here · +${c.previewHang(st, SEAT, ui.selected, ui.pending).quality}`;
}

function renderSide() {
  const m = me();
  const q = c.quality(st, SEAT);
  const s = q.score;
  const parts = [['Neighbours', s.adjacency], ['Lines', s.sequences], ['Rooms', s.rooms], ['Goals', s.goals], ['In vogue', s.fashion], ['Fame of the works', q.fame]];
  const goals = s.goalScores.map((g) => {
    const def = W.goals.find((x) => x.id === g.goal);
    return `<div class="goal ${g.met ? 'met' : ''}"><h4>${esc(def.name)}</h4><p>${esc(def.text)}</p><span class="pts">${def.points}</span>
      <div class="prog">${Array.from({ length: g.need }, (_, k) => `<i class="${k < g.have ? 'on' : ''}"></i>`).join('')}</div></div>`;
  }).join('');
  const wings = c.wingPrices(st, SEAT);
  const next = wings.find((w) => w.next);
  const fabric = c.unitMoney('wing');
  const sure = ui.building;
  const wingHtml = next ? `
    <div class="wing-next">
      <h4>${esc(next.name)}</h4><p>${esc(next.text)}</p>
      <p class="price">${money(next.cost)}<small> and ${money(fabric * (m.wings + 1))} a turn to keep (each wing costs more to keep than the last)</small></p>
      <button class="btn small ${sure ? 'primary' : ''}" id="c-build" type="button" ${m.money < next.cost ? 'disabled' : ''}>${m.money < next.cost ? `${money(next.cost - m.money)} short` : sure ? `Build it: ${money(next.cost)} of your ${money(m.money)}` : `Build · ${money(next.cost)}`}</button>
    </div>
    <table class="wing-table"><caption>Every wing costs ${CW.wingTable.growth}× the one before</caption>
      ${wings.map((w) => `<tr class="${w.built ? 'built' : w.next ? 'next' : ''}"><td>${esc(w.name)}</td><td>${w.places} places</td><td>${w.built ? 'built' : money(w.cost)}</td></tr>`).join('')}
    </table>` : '<p class="hint">Every wing is built.</p>';
  $('c-side').innerHTML = `
    <section class="panel score-panel"><h3>Quality</h3>
      <div class="score"><div class="big">${q.quality}<small>${num(q.visitors)} visitors this turn</small></div>${parts.map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('')}</div>
      <p class="hint">Visitors = (quality + ${CW.economy.taste_weight} × the public's taste for what is hung, ${Math.round(q.appeal)}) × ${CW.economy.visitors_per_point} × ${q.repFactor.toFixed(2)} for reputation × ${q.public.toFixed(2)} for the public's appetite. Each pays ${money(CW.economy.ticket * 100)} per hundred.</p>
    </section>
    <section class="panel wings-panel"><h3>The building</h3>${wingHtml}</section>
    <section class="panel gazette"><h3>In vogue</h3><div class="vogue"><div class="tags">${st.vogue.map((t) => { const [f, v] = t.split(':'); return P.chip(f, v, 'vogue-tag'); }).join('')}</div>
      <p class="hint">What the public at home wants to see now: a point a work, and more visitors.</p></div></section>
    <section class="panel"><h3>The trustees' wishes</h3><div class="goals">${goals}</div></section>`;
  const b = $('c-build');
  if (b) b.addEventListener('click', () => {
    if (!ui.building) { ui.building = true; renderSide(); return; }
    ui.building = false;
    const name = next.name;
    if (act({ type: 'build' })) P.toast(`${name} is built: ${next.places} new places.`, 2800);
  });
}

/** A work's full card, with its life in the museum: provenance, fame, and what can be done with it. */
function openWork(id, seat = SEAT) {
  const m = st.museums[seat];
  const pv = m.prov[id];
  const w = work(id);
  const f = c.fame(st, id, pv ? seat : null);
  const where = pv ? (m.cells.includes(id) ? 'hung' : m.store.includes(id) ? 'stored' : m.loans.some((l) => l.work === id) ? 'loaned' : null) : null;
  const plan = c.planFor(m.wings).grid;
  const cell = m.cells.indexOf(id);
  const room = cell >= 0 && plan.cells[cell].room >= 0 ? plan.rooms[plan.cells[cell].room].name : null;
  const loan = m.loans.find((l) => l.work === id);
  let provLine = 'Not in the museum.';
  if (pv) {
    const yrs = yearsOf(pv.turn);
    provLine = {
      founding: `In the founding collection, ${yrs}.`,
      bought: `Bought ${pv.from === 'auction' ? 'at auction' : pv.from ? `from ${pv.from}` : ''}, ${yrs}${pv.price ? `, for ${money(pv.price)}` : ''}.`,
      commissioned: `Commissioned, ${yrs}${pv.price ? `, for ${money(pv.price)}` : ''}.`,
      excavated: `Excavated with permission in ${regionName(pv.from)}, ${yrs}.`,
      spoils: `Taken as spoils ${pv.from && W.placeIndex.has(pv.from) ? `from ${regionName(pv.from)}` : 'in war'}, ${yrs}.`,
      gift: `A gift or bequest, ${yrs}.`,
    }[pv.how] || provName(pv.how);
    if (pv.contested) provLine += ' Its return has been asked for, and refused.';
    if (pv.renown) provLine += ` Lent ${pv.renown} time${pv.renown > 1 ? 's' : ''}: renown ${pv.renown}.`;
  }
  const actions = [];
  if (seat === SEAT && pv && !st.over) {
    const E2 = CW.economy;
    if (where === 'stored') actions.push({ act: 'hang', label: 'Hang it', note: 'free, on an empty wall', primary: true });
    if (where === 'hung') {
      actions.push({ act: 'move', label: 'Move it', note: money(E2.move_cost) });
      actions.push({ act: 'takeDown', label: 'Take it down', note: `${money(E2.move_cost)}, to the storeroom` });
    }
    if (where === 'hung' || where === 'stored') {
      const t = c.loanTerms(st, SEAT, id);
      actions.push({ act: 'loan', label: 'Lend it', note: t.ok ? `${money(t.fee)} a turn for ${t.turns} turns, renown +${t.renown}, reputation +${t.reputation}` : t.why, disabled: !t.ok });
      const s = c.saleTerms(st, SEAT, id);
      actions.push({ act: 'sell', label: 'Sell it', note: `${money(s.money)} now${s.doubtful ? ' (its papers make buyers wary)' : ''}, reputation ${s.reputation}`, warn: true });
      if (pv.how === 'spoils' || pv.contested) actions.push({ act: 'return', label: `Return it to ${regionName(w.tags.place)}`, note: `reputation +${CW.economy.return_rep}` });
    }
  }
  const html = `<section class="in-museum">
      <h3>${seat === SEAT ? 'In your museum' : `In ${esc(m.name)}`}</h3>
      <p class="prov-line ${pv && (pv.how === 'spoils' || pv.contested) ? 'spoils' : ''}"><span>Provenance</span> ${esc(provLine)}</p>
      ${where ? `<p><span>Where</span> ${where === 'hung' ? `Hung${room ? ` in ${esc(room)}` : ''}` : where === 'stored' ? 'In the storeroom' : `On loan, back in ${c.turnYears(loan.back)[0]}`}</p>` : ''}
      <p><span>Fame ${f.points}</span> ${f.why.length ? f.why.map((x) => `${esc(x.text)} ${x.points > 0 ? '+' : ''}${x.points}`).join(' · ') : 'nothing known of its maker, nothing in the records'}</p>
      <p><span>Worth</span> about ${money(c.value(st, id, pv ? seat : null))} on the market now</p>
      ${actions.length ? `<div class="sheet-actions">${actions.map((a, k) => `<button class="btn small ${a.primary ? 'primary' : ''} ${a.warn ? 'warn' : ''}" type="button" data-k="${k}" ${a.disabled ? 'disabled' : ''}>${esc(a.label)}<small>${esc(a.note)}</small></button>`).join('')}</div>` : ''}
    </section>`;
  P.openDetail(id, {
    html,
    bind: (root) => {
      root.querySelectorAll('.sheet-actions [data-k]').forEach((b) => b.addEventListener('click', () => {
        const a = actions[Number(b.dataset.k)];
        if (a.warn && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.firstChild.textContent = `${a.label}: sure?`; return; }
        $('detail').close();
        if (a.act === 'hang') { ui.tab = 'museum'; select(id); return; }
        if (a.act === 'move') { ui.moving = cell; ui.selected = null; ui.tab = 'museum'; render(); return; }
        if (a.act === 'takeDown') { if (act({ type: 'takeDown', cell })) P.toast('Taken down, to the storeroom.'); return; }
        if (a.act === 'loan') { if (act({ type: 'loan', work: id })) P.toast(`Lent: ${money(c.loanTerms(st, SEAT, id).fee)} a turn.`); return; }
        if (a.act === 'sell') { const s = c.saleTerms(st, SEAT, id); if (act({ type: 'sell', work: id })) P.toast(`Sold, for ${money(s.money)}.`); return; }
        if (a.act === 'return') { if (act({ type: 'return', work: id })) P.toast(`Returned to ${regionName(w.tags.place)}.`, 2600); }
      }));
    },
  });
}

// ------------------------------------------------------------------------------------- the world

// An original engraved map: rough coasts drawn for this game (longitude, latitude), an equirectangular
// projection, hatched seas, the routes between the regions, expeditions on their way.
const LON0 = -122; const LON1 = 148; const LAT0 = 66; const LAT1 = -42; const SCALE = 4;
const px = (lon) => (lon - LON0) * SCALE;
const py = (lat) => (LAT0 - lat) * SCALE;
const COASTS = {
  eurasia: [[-9, 37], [-9, 43], [-1.5, 46], [-4.5, 48.5], [2, 51], [8, 54], [9, 57], [6, 58.5], [5, 62], [14, 67], [25, 71], [40, 68], [60, 69], [80, 73], [110, 76], [140, 72], [160, 68], [160, 60], [142, 59], [135, 54], [141, 47], [132, 43], [129, 41], [129.5, 35.5], [126.5, 34.5], [125, 38], [121, 39.5], [118, 38.5], [122, 31], [120, 26], [113, 22], [108, 21.5], [106, 19.5], [109, 12], [105, 9], [100, 13.5], [100.5, 7], [103.5, 1.5], [98, 8], [98.5, 16], [94, 17], [91, 22.5], [87, 21.5], [80, 15.5], [77.5, 8], [73, 16], [72.5, 21], [67, 24.5], [57, 25.6], [56.3, 27], [52, 27.5], [48.5, 30], [50, 26], [56, 24], [59.5, 22.5], [52, 16], [43.5, 12.6], [39, 21.5], [35, 28], [34.5, 31.5], [35.5, 36], [30, 36.5], [26.5, 38], [26.5, 40.5], [23, 40.3], [24, 37.8], [21.5, 36.6], [19.5, 41.5], [13.5, 45.5], [12.3, 44.2], [16, 41.4], [18.5, 40.1], [16, 38], [15.6, 38.2], [12, 42], [9, 44.3], [3.5, 43.4], [0, 39], [-2, 36.8], [-5.6, 36], [-9, 37]],
  africa: [[-17, 21], [-10, 29.5], [-6, 35.8], [10, 37], [11, 33.5], [20, 31], [32, 31.4], [34.5, 31.5], [35, 28], [43, 12], [51, 11.6], [40, -3], [40, -15], [35, -24], [32.5, -29], [20, -35], [18, -30], [12, -17], [13, -6], [9, 4], [-8, 4.5], [-15, 11], [-17.5, 15]],
  americas: [[-125, 49], [-124, 40], [-117, 32.5], [-110, 23], [-105, 20], [-97, 16], [-92, 14.5], [-87, 13], [-83, 8.5], [-80, 7.5], [-78, 1], [-81, -5], [-76, -14], [-70, -18], [-71, -30], [-73, -42], [-75, -50], [-70, -54], [-65, -55], [-68, -50], [-65, -42], [-57, -36], [-53, -34], [-48, -26], [-41, -22], [-39, -13], [-35, -8], [-35, -5], [-50, 0], [-52, 4], [-60, 8.5], [-64, 10.5], [-72, 12], [-76, 9], [-77.5, 8.5], [-81, 9], [-83.5, 10.5], [-84, 15.8], [-88, 16], [-87.5, 21.5], [-90.5, 21], [-91, 18.7], [-94, 18.3], [-97, 22], [-97.5, 26], [-94, 29.5], [-89, 30], [-85, 30], [-81, 25], [-80, 31], [-76, 35], [-74, 40.5], [-70, 41.5], [-66, 44], [-60, 46], [-64, 49], [-56, 52], [-60, 55], [-80, 60], [-95, 62], [-125, 62]],
  britain: [[-5.5, 50], [1.5, 51], [1.7, 52.8], [0, 53.5], [-2, 56], [-1.8, 57.6], [-3.5, 58.6], [-6, 58.3], [-5.5, 55.5], [-3, 54.5], [-3.2, 53.3], [-4.6, 52.7], [-3.2, 51.4]],
  ireland: [[-10, 51.7], [-6, 52.2], [-6, 54.2], [-7.5, 55.3], [-10, 54.2]],
  japan: [[130, 31], [135, 34], [140, 35.2], [142, 40], [141.5, 45.4], [139.5, 41], [136, 36.8], [131, 34.5]],
  sumatra: [[95.3, 5.6], [100, 2], [106, -5.8], [104, -5.8], [98.5, 0]],
  borneo: [[109.5, 1.5], [116.5, 7], [119, 2], [116, -4], [110.5, -3]],
  java: [[105.5, -6.2], [114.5, -7.5], [114.3, -8.6], [106, -7.4]],
  luzon: [[120.5, 18.5], [122.3, 18.3], [124, 13], [126, 7], [122.5, 7.2], [119.8, 15]],
  cuba: [[-85, 22], [-78, 22.6], [-74.2, 20.2], [-78, 20.6]],
  madagascar: [[44, -25], [47, -25.5], [50.5, -15.5], [49, -12], [44, -17]],
  ceylon: [[79.8, 9.5], [81.8, 7.5], [80.5, 6], [79.8, 7.5]],
  arabiaGap: [],
};
const LAKES = {
  black: [[28, 41.2], [28.5, 46], [33, 45.5], [37, 47], [41.5, 41.6], [35, 42]],
  caspian: [[47, 45.5], [52.5, 47], [54, 40], [53.8, 37.2], [49, 37.5], [49.5, 41]],
};
// Where each region's name goes, from its mark: dx, dy, anchor (above, centred, by default).
const LABEL = {
  'western-europe': [-12, 2, 'end'], 'central-europe': [10, -10, 'start'], 'southern-europe': [12, 6, 'start'],
  'near-east': [0, 24], 'persia': [6, -14, 'start'], 'north-africa': [-10, 18, 'end'], 'south-asia': [0, -14],
  'east-asia': [0, -14], 'southeast-asia': [12, 4, 'start'], 'sub-saharan-africa': [0, -14],
  'mesoamerica': [0, -14], 'south-america': [0, -14],
};
const pathOf = (pts) => (pts.length ? `M${pts.map(([lo, la]) => `${px(lo).toFixed(1)},${py(la).toFixed(1)}`).join('L')}Z` : '');

function regionXY(id) {
  const p = W.places[W.placeIndex.get(id)];
  return [px(p.x), py(p.y)];
}

/** A route's curve between two regions; the Pacific's (the Manila galleon) goes round below. */
function routePath(a, b) {
  const [x1, y1] = regionXY(a); const [x2, y2] = regionXY(b);
  const pa = W.places[W.placeIndex.get(a)]; const pb = W.places[W.placeIndex.get(b)];
  if (Math.abs(pa.x - pb.x) > 150) {
    const [wx, wy, ex, ey] = pa.x < pb.x ? [x1, y1, x2, y2] : [x2, y2, x1, y1];
    return `M${wx},${wy} C${wx - 40},${wy + 110} ${0},${py(-20)} ${-10},${py(-22)} M${px(LON1) + 10},${py(-22)} C${px(LON1) - 10},${py(-20)} ${ex + 30},${ey + 90} ${ex},${ey}`;
  }
  const mx = (x1 + x2) / 2; const my = (y1 + y2) / 2;
  const dx = x2 - x1; const dy = y2 - y1;
  const bend = 0.12;
  return `M${x1},${y1} Q${mx - dy * bend},${my + dx * bend} ${x2},${y2}`;
}

function shipAt(x, y, mode, lost = false) {
  const col = mode === 'spoils' ? 'var(--claret)' : 'var(--lapis)';
  return `<g class="ship ${lost ? 'lost' : ''}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})">
    <circle r="11" fill="var(--card)" stroke="${col}" stroke-width="1.5"/>
    <path d="M-7,2 L7,2 L4,6 L-4,6 Z M0,-8 L0,2 M0,-8 L6,0 L0,0 Z" fill="${col}" stroke="${col}" stroke-width="1"/></g>`;
}

function renderWorld() {
  const m = me();
  const home = m.home;
  if (!ui.region || ui.region === home) ui.region = W.places.find((p) => p.id !== home && c.expeditionPlan(st, SEAT, p.id).ok)?.id || W.places.find((p) => p.id !== home).id;
  const W2 = (LON1 - LON0) * SCALE; const H2 = (LAT0 - LAT1) * SCALE;
  const routes = [];
  W.routes.forEach((ns, a) => ns.forEach((b) => { if (a < b) routes.push([a, b]); }));
  const plan = c.expeditionPlan(st, SEAT, ui.region, ui.mode || 'permit');
  const onPath = new Set();
  if (plan.path) for (let i = 0; i + 1 < plan.path.length; i++) onPath.add([W.placeIndex.get(plan.path[i]), W.placeIndex.get(plan.path[i + 1])].sort((x, y) => x - y).join('|'));
  const grat = [];
  for (let lon = -90; lon <= 150; lon += 30) grat.push(`<line x1="${px(lon)}" y1="0" x2="${px(lon)}" y2="${H2}"/><text x="${px(lon) + 3}" y="${H2 - 5}">${Math.abs(lon)}°${lon < 0 ? 'W' : lon > 0 ? 'E' : ''}</text>`);
  for (let lat = -30; lat <= 60; lat += 30) grat.push(`<line x1="0" y1="${py(lat)}" x2="${W2}" y2="${py(lat)}"/><text x="4" y="${py(lat) - 3}">${Math.abs(lat)}°${lat < 0 ? 'S' : lat > 0 ? 'N' : ''}</text>`);
  const closed = (id) => (st.closed[id] ?? -1) > st.turn;
  const riskMap = c.context.gb.map('Risk');
  const svg = `<svg class="map" viewBox="0 0 ${W2} ${H2}" role="img" aria-label="A map of the world's regions and the routes between them">
    <defs>
      <pattern id="sea" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0,3 H6" stroke="rgba(46,74,122,0.16)" stroke-width="0.8"/></pattern>
      <pattern id="hatch-closed" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0,0 V7" stroke="rgba(124,31,40,0.55)" stroke-width="2"/></pattern>
      <filter id="rough"><feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="3"/></filter>
    </defs>
    <rect width="${W2}" height="${H2}" fill="#efe1bf"/>
    <rect width="${W2}" height="${H2}" fill="url(#sea)"/>
    <g class="graticule">${grat.join('')}</g>
    <g class="coast" filter="url(#rough)">${Object.values(COASTS).map((p) => `<path d="${pathOf(p)}"/>`).join('')}</g>
    <g class="lake">${Object.values(LAKES).map((p) => `<path d="${pathOf(p)}"/>`).join('')}</g>
    <g class="routes">${routes.map(([a, b]) => {
      const A = W.places[a].id; const B = W.places[b].id;
      const r = c.stepRisk(st, a, b);
      const lit = onPath.has(`${a}|${b}`);
      return `<path class="route ${lit ? 'lit' : ''} ${r >= 0.08 ? 'danger' : ''}" d="${routePath(A, B)}"><title>${esc(W.places[a].name)} – ${esc(W.places[b].name)}: ${odds(r)} chance of loss on each crossing</title></path>`;
    }).join('')}</g>
    <g class="regions">${W.places.map((p) => {
      const [x, y] = regionXY(p.id);
      const isHome = p.id === home;
      const pool = c.available(st).filter((w) => w.tags.place === p.id).length;
      const risk = riskMap === null ? 0 : st.gb.maps[riskMap][W.placeIndex.get(p.id)];
      const lab = LABEL[p.id] || [0, -14];
      return `<g class="region ${isHome ? 'home' : ''} ${p.id === ui.region ? 'sel' : ''} ${closed(p.id) ? 'closed' : ''}" data-region="${p.id}" tabindex="0" role="button" aria-label="${esc(p.name)}">
        ${closed(p.id) ? `<circle r="26" cx="${x}" cy="${y}" fill="url(#hatch-closed)"/>` : ''}
        ${risk > 0.03 ? `<circle r="${16 + risk * 60}" cx="${x}" cy="${y}" class="risk-halo"/>` : ''}
        <circle r="${isHome ? 9 : 7}" cx="${x}" cy="${y}" class="dot"/>
        <circle r="18" cx="${x}" cy="${y}" class="hit"/>
        <text x="${x + (lab[0] || 0)}" y="${y + lab[1]}" class="label" text-anchor="${lab[2] || 'middle'}">${esc(p.name)}</text>
        <text x="${x + (lab[0] || 0)}" y="${lab[1] < 0 ? y + 21 : y + lab[1] + 12}" class="sub" text-anchor="${lab[2] || 'middle'}">${isHome ? 'your museum' : closed(p.id) ? 'closed' : `${pool} to find`}</text>
      </g>`;
    }).join('')}</g>
    <g class="ships">${m.expeditions.map((x) => { const [sx, sy] = regionXY(W.places[x.path[x.at]].id); return shipAt(sx + 12, sy - 4, x.mode); }).join('')}</g>
    <g class="cartouche" transform="translate(${px(-108)},${py(-14)})">
      <rect width="210" height="74" rx="3"/><rect x="5" y="5" width="200" height="64" rx="2" class="inner"/>
      <text x="105" y="27" class="t1">A New Map of the World</text>
      <text x="105" y="45" class="t2">with the Routes of Commerce</text>
      <text x="105" y="61" class="t3">for the use of ${esc(m.name.slice(0, 26))}</text>
    </g>
    <g class="rose" transform="translate(${px(-25)},${py(-28)})">
      <circle r="30"/><path d="M0,-34 L5,0 L0,34 L-5,0 Z"/><path d="M-34,0 L0,5 L34,0 L0,-5 Z" class="minor"/><text y="-38">N</text>
    </g>
  </svg>`;
  const exps = m.expeditions.map((x) => {
    const dest = regionName(x.region);
    const where = regionName(W.places[x.path[x.at]].id);
    const leg = x.leg === 'out' ? `on the way out, at ${where}` : x.leg === 'dig' ? `digging in ${dest}` : `on the way home, at ${where}, with ${x.finds.length} works`;
    return `<li class="${x.mode}"><b>${esc(dest)}</b> ${x.mode === 'spoils' ? '<span class="tag-spoils">for spoils</span>' : '<span class="tag-permit">with permission</span>'}<br><span>${esc(leg)}; expected home ${c.turnYears(Math.max(x.eta, st.turn + 1))[0]}</span></li>`;
  }).join('');
  const P0 = c.expeditionPlan(st, SEAT, ui.region, 'permit');
  const P1 = c.expeditionPlan(st, SEAT, ui.region, 'spoils');
  const name = regionName(ui.region);
  const card = (p, mode) => `
    <div class="exp-plan ${mode}">
      <h4>${mode === 'spoils' ? 'For spoils' : 'With permission'}</h4>
      <p class="exp-sub">${mode === 'spoils' ? 'Take what can be carried: cheap and fast. The works are spoils.' : 'Dig and buy with the authorities\' leave: slower, dearer, above board.'}</p>
      ${p.path ? `<dl>
        <dt>Cost</dt><dd>${money(p.cost)}${p.wages ? ` + ${money(p.wages)} wages` : ''}</dd>
        <dt>Away</dt><dd>${p.turns} turn${p.turns > 1 ? 's' : ''} (${p.turns * CW.years} years), more if delayed</dd>
        <dt>Route</dt><dd>${p.path.map(regionName).map(esc).join(' → ')}</dd>
        <dt>Lost</dt><dd class="${p.lost >= 0.15 ? 'bad' : ''}">${odds(p.lost)}, with all it carries</dd>
        <dt>Delayed</dt><dd>${odds(p.delayed)}</dd>
        <dt>Brings</dt><dd>${p.finds} work${p.finds === 1 ? '' : 's'} made in ${esc(name)} by ${c.turnYears(st.turn)[1]} (${p.pool} left to find)</dd>
        ${mode === 'spoils' ? `<dt>Reputation</dt><dd class="bad">${p.reputation} on its return; requests for their return will follow</dd>` : ''}
      </dl>` : ''}
      <button class="btn ${mode === 'spoils' ? 'warn' : 'primary'}" type="button" data-send="${mode}" ${p.ok ? '' : 'disabled'}>${p.ok ? `Send it · ${money(p.cost)}` : esc(p.why || 'Not now')}</button>
    </div>`;
  $('c-world').innerHTML = `
    <div class="map-wrap"><div class="map-scroll">${svg}</div></div>
    <div class="world-side">
      <section class="panel"><h3>${esc(name)}</h3>
        ${closed(ui.region) ? `<p class="warn-line">Closed to travellers until ${c.turnYears(st.closed[ui.region])[0]}.</p>` : ''}
        <p class="hint">${m.expeditions.length} of ${CW.expedition.max} expeditions out. Each turn away they cost wages; each crossing has its risk (the map's dotted routes, redder for danger).</p>
        <div class="exp-plans">${card(P0, 'permit')}${card(P1, 'spoils')}</div>
      </section>
      <section class="panel"><h3>Under way</h3>${exps ? `<ul class="exp-list">${exps}</ul>` : '<p class="hint">No expedition is out.</p>'}</section>
      <section class="panel"><h3>The regions</h3><ul class="region-list">${W.places.filter((p) => p.id !== home).map((p) => { const pl = c.expeditionPlan(st, SEAT, p.id); return `<li><button type="button" data-region="${p.id}" class="${p.id === ui.region ? 'sel' : ''}">${esc(p.name)}<small>${closed(p.id) ? 'closed' : pl.path ? `${money(pl.cost)} · ${pl.turns} turns · lost ${odds(pl.lost)}` : esc(pl.why || '')}</small></button></li>`; }).join('')}</ul></section>
    </div>`;
  const scroller = $('c-world').querySelector('.map-scroll');
  if (scroller.scrollWidth > scroller.clientWidth && !ui.mapScrolled) {
    // On a narrow screen the map scrolls: start with the museum's home in view.
    const [hx] = regionXY(home);
    scroller.scrollLeft = hx * (scroller.scrollWidth / ((LON1 - LON0) * SCALE)) - scroller.clientWidth * 0.45;
  } else if (ui.mapScrolled) scroller.scrollLeft = ui.mapScrolled;
  scroller.addEventListener('scroll', () => { ui.mapScrolled = scroller.scrollLeft || 1; }, { passive: true });
  $('c-world').querySelectorAll('[data-region]').forEach((g) => {
    g.addEventListener('click', () => selectRegion(g.dataset.region));
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectRegion(g.dataset.region); } });
  });
  $('c-world').querySelectorAll('[data-send]').forEach((b) => b.addEventListener('click', () => {
    const mode = b.dataset.send;
    if (mode === 'spoils' && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = `Take them: reputation ${P1.reputation}`; return; }
    if (act({ type: 'expedition', region: ui.region, mode })) P.toast(`The expedition to ${name} sets out.`, 2400);
  }));
}

function selectRegion(id) {
  if (id === me().home) return;
  ui.region = id;
  renderWorld();
  if (innerWidth <= 900) document.querySelector('.world-side')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ------------------------------------------------------------------------------------- the auction

function renderAuction() {
  const m = me();
  const lots = st.lots.map((lot, i) => {
    const w = work(lot.work);
    const mine = lot.bids[SEAT] || 0;
    const amount = ui.bids[i] ?? (mine || Math.round(lot.estimate));
    const v = c.lotView(st, SEAT, i, amount);
    const fame = c.fame(st, lot.work).points;
    let gain = 0;
    const empty = m.cells.indexOf(null);
    if (empty >= 0) { const base = c.quality(st, SEAT).quality; for (let k = 0; k < m.cells.length; k++) if (m.cells[k] === null) { m.cells[k] = lot.work; gain = Math.max(gain, c.quality(st, SEAT).quality - base); m.cells[k] = null; } }
    const room = v.rivalsView.map((r) => `<li class="${r.keen > 1 ? 'keen' : r.keen ? 'warm' : ''}">${esc(st.museums[r.seat].name.replace(/^The /, ''))}: ${r.keen > 1 ? 'very keen' : r.keen ? 'keen' : 'polite interest'}</li>`).join('');
    return `<article class="lot" data-lot="${i}">
      <div class="lot-pic"><img src="${esc(P.img(w))}" alt=""></div>
      <div class="lot-body">
        <p class="eyebrow">Lot ${i + 1}</p>
        <h3><button type="button" class="linkish" data-open="${lot.work}">${esc(w.title)}</button></h3>
        <p class="by">${esc(maker(w))} · ${esc(fmtDate(w))}</p>
        <div class="chips">${FACETS.map((f) => P.chip(f, w.tags[f], st.vogue.includes(`${f}:${w.tags[f]}`) ? 'vogue-tag' : '')).join('')}</div>
        <dl class="lot-facts"><dt>Estimate</dt><dd>${money(lot.estimate)}</dd><dt>Reserve</dt><dd>${money(lot.reserve)}</dd><dt>Fame</dt><dd>✦ ${fame}</dd>
          <dt>For you</dt><dd>${empty >= 0 ? `up to +${gain} quality, hung` : 'no empty place: it would wait in the storeroom'}</dd></dl>
        <p class="room-title">In the room</p><ul class="room">${room || '<li>nobody else, it seems</li>'}</ul>
        <div class="bid">
          <input type="range" min="${lot.reserve}" max="${Math.max(lot.reserve + 10, Math.min(m.money, Math.round(lot.estimate * 2.5)))}" step="5" value="${Math.min(amount, Math.max(lot.reserve, m.money))}" aria-label="Your bid" data-range="${i}">
          <label>£<input type="number" min="${lot.reserve}" step="5" value="${amount}" data-amount="${i}" aria-label="Your bid in pounds"></label>
          <p class="odds" data-odds="${i}">${oddsLine(v, amount, m)}</p>
          <div class="bid-actions">
            <button class="btn primary small" type="button" data-bid="${i}">${mine ? 'Change the bid' : 'Place a sealed bid'}</button>
            ${mine ? `<button class="btn small" type="button" data-withdraw="${i}">Withdraw (${money(mine)})</button>` : ''}
          </div>
        </div>
      </div>
    </article>`;
  }).join('');
  const last = (st.lastLots || []).map((l) => {
    const w = work(l.work);
    const r = l.result;
    return `<li><img src="${esc(P.img(w))}" alt=""><span><i>${esc(w.title.slice(0, 60))}</i><br>${r && r.seat !== null ? `to ${esc(st.museums[r.seat].name)} for ${money(r.price)}${r.seat === SEAT ? ' <b class="won">yours</b>' : ''}` : 'unsold'}</span></li>`;
  }).join('');
  $('c-auction').innerHTML = `
    <header class="auction-head"><h2>The saleroom, ${yearsOf(st.turn)}</h2>
      <p class="hint">Sealed bids, opened at the end of the turn: the highest wins and pays the second-highest bid and a step (${pc(CW.auction.increment)} of the estimate), or the reserve. A bid is not paid unless it wins, but you must have the money then. You have ${money(m.money)}; prices are ${st.world.prices >= 1 ? 'up' : 'down'} to ${pc(st.world.prices)} of their old level.${online && online.table.size > 1 ? ' The other curators bid too, sealed like yours: the odds below cannot know their bids.' : ''}</p></header>
    <div class="lots">${lots || '<p class="hint">Nothing is offered this turn.</p>'}</div>
    ${last ? `<section class="panel last-lots"><h3>Last turn's sale</h3><ul>${last}</ul></section>` : ''}`;
  const update = (i, val) => {
    ui.bids[i] = Math.max(0, Math.round(Number(val) || 0));
    const v = c.lotView(st, SEAT, i, ui.bids[i]);
    const box = $('c-auction');
    box.querySelector(`[data-odds="${i}"]`).innerHTML = oddsLine(v, ui.bids[i], m);
    box.querySelector(`[data-amount="${i}"]`).value = ui.bids[i];
    box.querySelector(`[data-range="${i}"]`).value = ui.bids[i];
  };
  $('c-auction').querySelectorAll('[data-range]').forEach((r) => r.addEventListener('input', () => update(Number(r.dataset.range), r.value)));
  $('c-auction').querySelectorAll('[data-amount]').forEach((r) => r.addEventListener('input', () => update(Number(r.dataset.amount), r.value)));
  $('c-auction').querySelectorAll('[data-bid]').forEach((b) => b.addEventListener('click', () => {
    const i = Number(b.dataset.bid);
    const amount = ui.bids[i] ?? Number($('c-auction').querySelector(`[data-amount="${i}"]`).value);
    if (act({ type: 'bid', lot: i, amount })) P.toast(`A sealed bid of ${money(amount)}: the result at the end of the turn.`, 2600);
  }));
  $('c-auction').querySelectorAll('[data-withdraw]').forEach((b) => b.addEventListener('click', () => { const i = Number(b.dataset.withdraw); delete ui.bids[i]; act({ type: 'bid', lot: i, amount: 0 }); }));
  $('c-auction').querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => openWork(b.dataset.open)));
}

function oddsLine(v, amount, m) {
  if (amount > m.money) return `<span class="bad">More than the museum has (${money(m.money)}).</span>`;
  if (amount < v.reserve) return `<span class="bad">Below the reserve, ${money(v.reserve)}.</span>`;
  const w = v.win;
  const word = w >= 0.9 ? 'almost certainly yours' : w >= 0.6 ? 'likely yours' : w >= 0.35 ? 'an even chance' : w >= 0.1 ? 'unlikely' : 'very unlikely';
  return `At ${money(amount)}: <b>${word}</b> (about ${pc(w)}, by the room's mood).`;
}

// ------------------------------------------------------------------------------------- the ledger

function spark(values, { w = 260, h = 54, cls = '' } = {}) {
  if (values.length < 2) return '<svg class="spark" viewBox="0 0 260 54"></svg>';
  const lo = Math.min(...values); const hi = Math.max(...values);
  const k = hi === lo ? 1 : (h - 8) / (hi - lo);
  const pts = values.map((v, i) => `${(i * (w - 4)) / (values.length - 1) + 2},${h - 4 - (v - lo) * k}`).join(' ');
  return `<svg class="spark ${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${pts}"/></svg>`;
}

function renderLedger() {
  const m = me();
  const q = c.quality(st, SEAT);
  const hung = m.cells.filter(Boolean).length;
  const wingUnits = (m.wings * (m.wings + 1)) / 2;
  const fc = [
    ['Tickets', q.tickets, `${num(q.visitors)} visitors`],
    ...m.loans.map((l) => [`Loan: ${work(l.work).title.slice(0, 36)}`, l.fee, `back ${c.turnYears(l.back)[0]}`]),
    [ruleName('wardens'), -hung * c.unitMoney('exhibited'), `${hung} hung × ${money(c.unitMoney('exhibited'))}`],
    [ruleName('storeroom'), -m.store.length * c.unitMoney('stored'), `${m.store.length} stored × ${money(c.unitMoney('stored'))}`],
    [ruleName('fabric'), -wingUnits * c.unitMoney('wing'), `${m.wings} wing${m.wings > 1 ? 's' : ''}: ${Array.from({ length: m.wings }, (_, k) => money((k + 1) * c.unitMoney('wing'))).join(' + ')}`],
    [ruleName('crew'), -m.expeditions.length * c.unitMoney('expedition'), `${m.expeditions.length} away × ${money(c.unitMoney('expedition'))}`],
  ].filter(([, v]) => v);
  const net = fc.reduce((a, [, v]) => a + v, 0);
  const spent = m.ledger.filter((x) => x.amount);
  const book = m.books[m.books.length - 1];
  const bookRows = book ? book.items.map((x) => `<tr><td>${esc(x.k === 'upkeep' ? ruleName(x.label) : x.label)}</td><td class="${x.amount < 0 ? 'out' : 'in'}">${x.amount < 0 ? '−' : '+'}${money(Math.abs(x.amount))}</td></tr>`).join('') : '';
  const E2 = CW.economy;
  const rivals = st.museums.map((x, s) => ({ x, s })).sort((a, b) => b.x.quality - a.x.quality || a.s - b.s);
  $('c-ledger').innerHTML = `
    <div class="figures">
      <div><span>Money</span><b>${money(m.money)}</b>${spark(m.books.map((b) => b.money))}</div>
      <div><span>Visitors last turn</span><b>${num(m.visitors)}</b>${spark(m.books.map((b) => b.visitors))}</div>
      <div><span>Reputation</span><b>${m.reputation}</b>${spark(m.books.map((b) => b.reputation), { cls: 'rep' })}</div>
      <div><span>Quality</span><b>${q.quality}</b>${spark(m.books.map((b) => b.quality))}</div>
    </div>
    <div class="ledger-cols">
      <section class="panel"><h3>This turn, if nothing changes</h3>
        <table class="accounts">${fc.map(([k, v, n]) => `<tr><td>${esc(k)}<small>${esc(n)}</small></td><td class="${v < 0 ? 'out' : 'in'}">${v < 0 ? '−' : '+'}${money(Math.abs(v))}</td></tr>`).join('')}
        <tr class="sum"><td>The turn's balance</td><td class="${net < 0 ? 'out' : 'in'}">${net < 0 ? '−' : '+'}${money(Math.abs(net))}</td></tr></table>
        ${spent.length ? `<p class="hint">Spent or earned so far this turn: ${spent.map((x) => `${esc(x.label)} ${x.amount < 0 ? '−' : '+'}${money(Math.abs(x.amount))}`).join('; ')}.</p>` : ''}
        ${net < 0 && m.money + net < 0 ? '<p class="warn-line">The bills will not all be paid: wages unpaid cost reputation.</p>' : ''}
      </section>
      <section class="panel"><h3>${book ? `The accounts of ${yearsOf(book.turn)}` : 'The accounts'}</h3>${book ? `<table class="accounts">${bookRows}</table>${book.unpaid ? `<p class="warn-line">${money(book.unpaid)} of bills went unpaid.</p>` : ''}` : '<p class="hint">The first accounts close at the end of this turn.</p>'}</section>
      <section class="panel"><h3>Reputation</h3>
        <p>At ${m.reputation}, visitors come at ×${(E2.rep_base + E2.rep_scale * m.reputation).toFixed(2)} (×${E2.rep_base.toFixed(2)} at nothing, ×${(E2.rep_base + E2.rep_scale * 100).toFixed(2)} at a hundred). Lenders want ${CW.loan.min_reputation} or more; friends give gifts above 45, and collectors leave bequests above 70.</p>
        <p class="hint">Selling costs ${CW.sale.rep}; spoils ${CW.expedition.spoils_rep} a work; keeping a work whose return is asked ${'a little each time'}; unpaid bills ${E2.unpaid_rep}. Lending earns ${CW.loan.rep}, returning ${E2.return_rep}. Below ${E2.rep_rest} it mends by ${E2.rep_recover} a turn.</p>
      </section>
      <section class="panel"><h3>The rival museums</h3>
        <table class="accounts rivals"><tr><th>Museum</th><th>Quality</th><th>Visitors</th><th>Wings</th></tr>
        ${rivals.map(({ x, s }) => `<tr class="${s === SEAT ? 'mine' : ''}"><td>${esc(x.name)}</td><td>${x.quality}</td><td>${num(x.visitors)}</td><td>${x.wings}</td></tr>`).join('')}</table>
        <p class="hint">Their quality and visitors last turn. They bid at the auction, buy from dealers and build when they are rich.</p>
      </section>
    </div>`;
}

// ------------------------------------------------------------------------------------- the timeline and the news

function cardHTML(k, { fresh = false } = {}) {
  const t = c.cardText(st, k);
  const works = k.vars?.works || (k.vars?.work ? [k.vars.work] : []);
  return `<article class="tcard ${fresh ? 'fresh' : ''} ${k.seat !== null && k.seat !== undefined && k.seat !== SEAT ? 'other' : ''}">
    <p class="when">${yearsOf(k.turn)}</p><h4>${esc(t.title)}</h4><p>${esc(t.text)}</p>
    ${works.length ? `<div class="thumbs">${works.slice(0, 5).map((id) => `<button type="button" data-open="${id}" title="${esc(work(id).title)}"><img src="${esc(P.img(work(id)))}" alt=""></button>`).join('')}</div>` : ''}
  </article>`;
}

function questionHTML(q) {
  const ev = c.texts.events[q.event] ? c.cardText(st, { id: q.event, turn: q.turn, seat: q.seat, vars: q.vars, fiction: st.timeline === 'random' }) : { title: q.kind, text: '' };
  const kind = { request: 'A request for return', spoils: 'An offer of spoils', sale: 'A dealer\'s offer' }[q.kind] || 'A question';
  return `<article class="question" data-q="${q.id}">
    <p class="eyebrow">${kind}</p><h4>${esc(ev.title)}</h4><p>${esc(ev.text)}</p>
    <div class="thumbs">${q.works.map((id) => `<button type="button" data-open="${id}" title="${esc(work(id).title)}"><img src="${esc(P.img(work(id)))}" alt=""><span>${esc(work(id).title.slice(0, 40))}</span></button>`).join('')}</div>
    <p class="hint">Worth about ${money(q.value)} on the market.${q.kind === 'request' ? ` Returning it: reputation +${CW.economy.return_rep}. Keeping it: reputation falls now, and the question will be asked again in public.` : ''}</p>
    <div class="choices">${q.choices.map((ch) => `<button class="btn small ${ch.default ? '' : 'primary'}" type="button" data-choice="${ch.name}" ${ch.ok ? '' : 'disabled'}>${esc(ch.label)}${ch.price ? ` · ${money(ch.price)}` : ''}${ch.default ? '<small>if you say nothing</small>' : ''}</button>`).join('')}</div>
  </article>`;
}

function bindCards(root) {
  root.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => openWork(b.dataset.open)));
  root.querySelectorAll('.question [data-choice]').forEach((b) => b.addEventListener('click', () => {
    const id = Number(b.closest('.question').dataset.q);
    decide(id, b.dataset.choice);
  }));
}

function decide(id, choice) {
  const q = c.questions(st, SEAT).find((x) => x.id === id);
  if (!q) return;
  if (act({ type: 'decide', id, choice })) {
    const label = q.choices.find((x) => x.name === choice)?.label || choice;
    P.toast(`${label}.`, 1800);
    if ($('c-news').open) fillNews(ui.newsOpts || {});
  }
}

function renderTimeline() {
  const qs = c.questions(st, SEAT);
  const mine = st.cards.filter((k) => k.seat === null || k.seat === undefined || k.seat === SEAT || ['auction-result'].includes(k.id));
  const byTurn = new Map();
  for (const k of mine) { if (!byTurn.has(k.turn)) byTurn.set(k.turn, []); byTurn.get(k.turn).push(k); }
  const past = [...byTurn.entries()].sort((a, b) => b[0] - a[0]).map(([t, ks]) => `<section class="t-turn"><h3><span>${yearsOf(t)}</span></h3>${ks.map((k) => cardHTML(k, { fresh: t === st.turn })).join('')}</section>`).join('');
  let future = '';
  if (st.timeline === 'history') {
    const next = c.context.events.filter((e) => e.year !== null && !st.passed[e.name] && e.effects.some((x) => x.t === 'raise') && e.scope === 'world').sort((a, b) => a.year - b.year);
    future = next.length ? `<section class="t-future"><h3><span>To come</span></h3><ul>${next.map((e) => `<li><b>${e.year}</b> ${esc(c.texts.events[e.effects.find((x) => x.t === 'raise').id].title)}</li>`).join('')}</ul></section>` : '';
  } else future = '<section class="t-future"><p class="hint">A history of chance: what comes next is unknown.</p></section>';
  $('c-timeline').innerHTML = `
    ${qs.length ? `<section class="questions"><h2>Waiting for your answer</h2>${qs.map(questionHTML).join('')}</section>` : ''}
    <div class="t-cols"><div class="t-past">${past}</div>${future}</div>`;
  bindCards($('c-timeline'));
}

/** The news at the start of a turn: what happened, and the questions waiting. */
function showNews(opts) {
  ui.newsOpts = opts;
  fillNews(opts);
  if (!$('c-news').open) $('c-news').showModal();
}

function fillNews(opts) {
  const fresh = st.cards.slice(ui.seen).filter((k) => k.seat === null || k.seat === undefined || k.seat === SEAT || k.id === 'auction-result');
  const qs = c.questions(st, SEAT);
  const m = me();
  const book = m.books[m.books.length - 1];
  $('c-news-eyebrow').textContent = `Anno ${roman(st.year)} · ${yearsOf(st.turn)}`;
  $('c-news-title').textContent = opts.first ? `${m.name} opens its doors` : opts.before ? 'Before the turn ends' : `The news of ${yearsOf(st.turn)}`;
  const summary = opts.first
    ? `<p class="lead">A hundred years to make a museum. ${m.store.length} works wait in the storeroom: hang them on the plan. The auction, the map and the ledger are in the tabs above.</p>`
    : book && opts.ended ? `<p class="lead">In ${opts.ended}: ${num(book.visitors)} visitors, quality ${book.quality}; the books closed at ${money(book.money)} (${book.items.reduce((a, x) => a + x.amount, 0) >= 0 ? '+' : '−'}${money(Math.abs(book.items.reduce((a, x) => a + x.amount, 0)))}), reputation ${book.reputation}.${book.unpaid ? ` <span class="bad">${money(book.unpaid)} of bills unpaid.</span>` : ''}</p>` : '';
  $('c-news-list').innerHTML = `${summary}
    ${opts.before ? '<p class="lead">Questions are waiting. Answer them, or end the turn and let the answers marked "if you say nothing" stand.</p>' : ''}
    ${qs.map(questionHTML).join('')}
    ${!opts.before ? fresh.map((k) => cardHTML(k, { fresh: true })).join('') : ''}
    ${!opts.before && !fresh.length && !qs.length ? '<p class="hint">A quiet turn.</p>' : ''}`;
  bindCards($('c-news-list'));
  const ok = $('c-news-ok');
  ok.textContent = opts.before ? (qs.length ? 'End the turn anyway' : 'End the turn') : 'To work';
  ok.onclick = opts.before ? () => { $('c-news').close(); endTurn(true); } : () => $('c-news').close();
  if (!opts.before) ui.seen = st.cards.length;
  render();
}

// ------------------------------------------------------------------------------------- the end

function showEnd() {
  P.show('c-end');
  $('c-again-btn').hidden = !!online;
  $('c-title-btn').textContent = online ? 'Leave the room' : 'The title page';
  const f = st.final;
  const mine = f.find((r) => r.seat === SEAT);
  $('c-end-title').textContent = mine.rank || 'A museum';
  $('c-end-sub').textContent = `${mine.name}, ${['first', 'second', 'third', 'fourth', 'fifth'][mine.place - 1] || `${mine.place}th`} of ${f.length}, with a standing of ${num(mine.standing)}.`;
  $('c-epilogue').innerHTML = c.epilogue(st, SEAT).map((x) => `<p>${esc(x.text)}</p>`).join('');
  const parts = (r) => r.parts;
  $('c-standings').innerHTML = `<table><thead><tr><th>Museum</th><th>Quality</th><th><span class="long">Visitors</span><span class="short">Visit.</span></th><th><span class="long">Reputation</span><span class="short">Rep.</span></th><th>Breadth</th><th>Money</th><th>Standing</th></tr></thead><tbody>
    ${f.map((r, k) => `<tr class="${k === 0 ? 'first' : ''} ${r.seat === SEAT ? 'mine' : ''}"><td>${esc(r.name)}${online && r.seat < online.table.size && online.table.names[r.seat] ? ` <small>${esc(online.nameOf(r.seat))}</small>` : ''}</td><td>${num(parts(r).quality)}</td><td title="${num(r.visitors)} visitors">${num(parts(r).visitors)}</td><td title="reputation ${r.reputation}">${num(parts(r).reputation)}</td><td title="${r.cultures} cultures, ${r.kinds} kinds">${num(parts(r).breadth)}</td><td title="${money(r.money)}">${num(parts(r).money)}</td><td class="total">${num(r.standing)}</td></tr>`).join('')}
  </tbody></table>
  <p class="hint">Standing = quality + visitors × ${CW.final.visitors} + reputation × ${CW.final.reputation} + (cultures + kinds held) × ${CW.final.breadth} + money × ${CW.final.money}. You welcomed ${num(mine.visitors)} visitors in a century; you hold ${mine.works} works from ${mine.cultures} cultures${mine.spoils ? `, ${mine.spoils} of them spoils` : ''}.</p>`;
  const gal = $('c-end-museum');
  gal.innerHTML = '<section class="gallery"><h2>The museum in 1850</h2><div class="plan-wrap"><div class="plan" id="c-end-plan"></div></div></section>';
  renderPlan($('c-end-plan'), { interactive: false });
  // Online: the other curators' museums too.
  if (online) {
    for (let s = 0; s < online.table.size; s++) {
      if (s === SEAT) continue;
      const sec = el('section', { class: 'gallery' });
      sec.style.setProperty('--c', online.cabinet(s).colour);
      const h = el('h2', {}, online.crest(s), ` ${st.museums[s].name} in 1850`);
      const wrap = el('div', { class: 'plan-wrap' });
      const plan = el('div', { class: 'plan' });
      wrap.append(plan);
      sec.append(h, el('p', { class: 'gal-sub' }, `${online.nameOf(s) !== st.museums[s].name ? `${online.nameOf(s)} · ` : ''}${online.who(s)}`), wrap);
      gal.append(sec);
      renderPlan(plan, { interactive: false, museum: st.museums[s], seat: s });
    }
  }
}
