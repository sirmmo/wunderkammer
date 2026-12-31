// Wunderkammer's long campaign, 1750 to 1850: the museum (its plan, wings and storeroom), the
// world map for expeditions, the auction, the ledger, the timeline of events, the news at each
// turn, and the century's verdict. The rules are OpenCurator's campaign (vendor/opencurator),
// configured by game/campaign.toml and its scripts; this file shows the state and sends the
// player's commands. The campaign is saved (seed, setup, commands) after every command and
// replayed on return. Online (js/online.js), several curators' museums share the century: each
// command goes to the room, every browser runs the same table on the room's log, and the turn
// resolves for all at once when everyone has ended it (or the clock runs out); `online` is then the
// room's handle and SEAT this curator's museum.
//
// Together on one device, two to four curators play the same campaign table as online
// (createCampaignTable), passing the device behind the curtain: each takes their turn in seat order
// and ends it; when all have, the table's step resolves the turn for everyone. `online` is then a
// local handle (`online.local`), SEAT the curator behind the curtain, and the game is saved in its
// own slot (SAVE_TABLE), so that a campaign played alone is not overwritten.
//
// The long campaign (the title page's third mode): the same page on another engine, game/long.toml's,
// which holds the works made after 1750 too and the campaign that never ends: eras with their own
// rules, a start in 1750, 1850, 1914, 1945, 1975 or today, projects (climate control, digitisation,
// open access, the shop, timed tickets, touring exhibitions), provenance on every work and the
// claims it brings, war, the lifetime record when the museum retires. useEngine() switches this
// module between the century's engine and the long one (loaded when first wanted); the long
// campaign saves in its own slots, with a snapshot of the state so that a long game loads at once.
// The page takes on the look of each era, a little: body[data-era] (style.css).
//
// The dealers' fair (a campaign founded with it): each turn opens with a draft. The tray shows the
// dealer's offer (a hand of works, with their prices), the plan the quality each would add where it
// hangs; the curator takes one (hung, or to the storeroom) or passes. Alone, the pick is made at once
// and the rivals pick with it; at one table each curator picks behind the curtain, then the step
// makes every pick; online, everyone picks at once.
//
// Excavated finds (js/finds.js): a campaign played alone, founded with the title page's switch on,
// has the finds imported from ArchaeoDig in its storeroom from the first turn; its save keeps them.
import { el, esc, roman, fmtDate } from './util.js';
import { titleHTML } from './titles.js';
import { newCampaignWith, saveCampaign, loadCampaignWith, prepareCampaign, isFind, badgeHTML, say } from './finds.js';
import { createCampaignTable, tableFrom, roomCommand } from '../vendor/opencurator/src/table.js';
import { CABINETS, crest } from './online.js';
import { homeHref } from './activity-core.js';

const $ = (id) => document.getElementById(id);
const SAVE = 'wunderkammer.campaign';
const SAVE_TABLE = 'wunderkammer.campaign.table';
const SAVE_LONG = 'wunderkammer.long';
const SAVE_LONG_TABLE = 'wunderkammer.long.table';
const LONG_ID = 'wunderkammer-long';
const NAMES = ['Anna', 'Ben', 'Clara', 'Daniel'];
const FACETS = ['type', 'culture', 'era', 'place', 'subject', 'material'];
const touchy = matchMedia('(hover: none), (pointer: coarse)');
let SEAT = 0;
let online = null;

let E = null; let c = null; let W = null; let CW = null; let P = null;
/** The century's engine (the page's own); the long campaign's is P.longEngine(). */
let quick = null;
let st = null;
/** The excavated finds this campaign keeps (their records), or null. */
let campFinds = null;
/** At one table: { t (the campaign table), done (the curators who have ended this turn), next (the curator the curtain is for), seen ({ seat: cards seen }), turnSeen ({ seat: the turn whose news they have read }) }. */
let local = null;
const ui = { tab: 'museum', selected: null, hover: null, pending: null, moving: null, region: null, building: false, seen: 0, bids: {} };

const money = (x) => (CW ? CW.money(x) : `£${Math.round(x).toLocaleString('en')}`);
const num = (x) => Math.round(x).toLocaleString('en');
const pc = (x) => `${Math.round(x * 100)}%`;
const work = (id) => c.works.get(id);
const me = () => st.museums[SEAT];
const regionName = (id) => W.places[W.placeIndex.get(id)]?.name || id;
const yearsOf = (turn) => { const [a, b] = c.turnYears(turn, st); return a === b ? `${a}` : `${a}–${String(b).slice(-2)}`; };
const odds = (p) => (p <= 0.005 ? 'almost none' : p < 0.08 ? `about 1 in ${Math.round(1 / p)}` : pc(p));
const maker = (w) => (w.maker === 'unknown' ? 'Maker unknown' : w.maker);
const provName = (how) => c.texts.provenance?.[how] || how;
const ruleName = (r) => c.texts.rules?.[r] || r;
/** Whether this curator is at the dealers' fair now. */
const atFair = () => !!(st && st.fair && st.fair.open && st.fair.seats.includes(SEAT));
/** This curator's pick at the fair, made and waiting for the others (online), or null. */
const fairChosen = () => (online && online.fairChoice ? online.fairChoice(SEAT) : null);
/** Whether a work is in this curator's hand at the fair (else it is a work of the storeroom). */
const inHand = (id) => atFair() && st.fair.hands[st.fair.seats.indexOf(SEAT)].includes(id);
/** The turn, as the bar says it: of how many, or (in the long campaign, which has no end) the years since the start. */
const turnOf = (turn) => (Number.isFinite(CW.turns) ? `turn ${turn + 1} of ${CW.turns}` : `turn ${turn + 1}`);
/** The year a work came to the museum (a long campaign's founding works came before its first turn). */
const yearOfProv = (pv) => (pv.turn < 0 || c.long ? String(pv.year) : yearsOf(pv.turn));
/** A museum's name as the curators know it: the curator's, at a table. */
const whoName = (seat) => (online && seat < online.table.size ? online.nameOf(seat) : CW.rivals.find((r) => r.id === st.museums[seat].rival)?.short || st.museums[seat].name);

// ------------------------------------------------------------------------------------- setup

/** Wires the campaign into the page; returns its handle (for tests), or null if the game has none. */
export function initCampaign(page) {
  E = page.engine; c = E.campaign; P = page; quick = E;
  if (!c) return null;
  W = E.world; CW = c.world;
  setupStart();
  bind();
  const q = new URLSearchParams(location.search);
  const seed = () => q.get('seed') || `museum-${Math.floor(1000 + Math.random() * 9000)}`;
  if (q.get('campaign') === 'resume' && readSave()) resume(readSave());
  else if (q.get('campaign') === 'table' && readTableSave()) resumeTable(readTableSave());
  else if (q.get('campaign') === 'new') begin({ seed: seed(), players: [q.get('museum') || 'The Museum'], timeline: q.get('timeline') || 'history', ...(q.get('fair') === '1' ? { fair: true } : {}) });
  else if (q.get('long')) {
    // The long campaign, from a link: its engine first.
    useLong().then(() => {
      if (q.get('long') === 'resume' && readSave(true)) resume(readSave(true));
      else if (q.get('long') === 'table' && readTableSave(true)) resumeTable(readTableSave(true));
      else if (q.get('long') === 'new') begin({ seed: seed(), players: [q.get('museum') || 'The Museum'], timeline: q.get('timeline') || 'history', start: q.get('start') || '1750', ...(q.get('fair') === '1' ? { fair: true } : {}) });
      else useQuick();
    }).catch(() => {});
  }
  return {
    get state() { return st; }, get ui() { return ui; }, get context() { return c.context; }, get engine() { return E; }, get long() { return !!(c && c.long); },
    get local() { return local; }, get seat() { return SEAT; }, get online() { return online; },
    /** Draws the campaign again (the guide's row changed size). */
    refresh() { render(); },
    begin, resume, beginTable, resumeTable, act, endTurn, showTab, decide, openWork, selectRegion, fairTake, fairPass, select,
    enterOnline, onlineStep, onlineRefresh, showEnd, exportMuseum, useLong, useQuick, retire, fund,
    /** The curtain's button, at one table: the next curator draws it back. Returns whether it was the campaign's. */
    curtain: drawBack,
    /** Back from a room: the next campaign is this device's own again. */
    offline() { online = null; local = null; SEAT = 0; st = null; eraLook(null); if ($('c-news').open) $('c-news').close(); if ($('c-menu').open) $('c-menu').close(); },
  };
}

/** Plays on an engine: the century's, or the long campaign's. */
function useEngine(engine) {
  if (E === engine) return;
  E = engine; c = E.campaign; W = E.world; CW = c.world;
  Object.assign(ui, { selected: null, hover: null, pending: null, moving: null, region: null, building: false, bids: {}, mapScrolled: 0 });
}
/** The long campaign's engine, loaded (once) and played on. */
async function useLong() { const L = await P.longEngine(); useEngine(L); return L; }
/** Back to the century's engine. */
function useQuick() { useEngine(quick); }

/** The page's look of an era (or none, for the century and the title page). */
function eraLook(era) {
  if (era) document.body.dataset.era = era.style; else delete document.body.dataset.era;
}

/** This curator's museum as the export menu takes it (js/export.js): its holdings, hung (room, place), stored and lent. */
function exportMuseum() {
  if (!st) return null;
  const m = me();
  const G = c.plan(st, SEAT).grid;
  const fin = st.final && st.final.find((r) => r.seat === SEAT);
  // Online, or several museums at one table, each museum is one of the cabinets, with its crest.
  const at = online || local ? SEAT : null;
  const cab = at === null ? null : CABINETS[at];
  const work = (id) => E.work(id);
  return {
    name: m.name, city: cab ? cab.city : '', seat: at, crest: at, colour: cab ? cab.colour : null,
    seed: st.seed, score: fin ? fin.standing : c.quality(st, SEAT).quality, scoreName: fin ? 'standing' : 'quality', year: st.year,
    place: fin ? fin.place : null, of: st.final ? st.final.length : null, own: true, kind: 'campaign', grid: G, cells: m.cells.slice(),
    engine: E, long: !!c.long,
    works: [
      ...m.cells.flatMap((id, i) => (id ? [{ work: work(id), room: G.cells[i].room >= 0 ? G.rooms[G.cells[i].room].name : '', place: i + 1, cell: i, status: 'hung' }] : [])),
      ...m.store.map((id) => ({ work: work(id), room: 'The storeroom', place: '', status: 'stored' })),
      ...m.loans.map((l) => ({ work: work(l.work), room: 'Lent out', place: '', status: 'lent' })),
      ...(m.tours || []).flatMap((t) => t.works.map((id) => ({ work: work(id), room: 'On tour', place: '', status: 'lent' }))),
    ],
  };
}

function setupStart() {
  const modes = document.querySelectorAll('input[name=mode]');
  const modeNow = () => document.querySelector('input[name=mode]:checked').value;
  let fairTouched = false;
  const players = () => Number(document.querySelector('input[name=c-players]:checked').value);
  const drawNames = () => {
    const n = players();
    const box = $('c-names');
    const old = [...box.querySelectorAll('input')].map((i) => i.value);
    box.replaceChildren(...Array.from({ length: n > 1 ? n : 0 }, (_, i) => el('label', { class: 'c-name-row' }, crest(i), ' ', el('input', { 'aria-label': `Curator ${i + 1}, at ${CABINETS[i].name}`, maxlength: 16, value: old[i] || NAMES[i], title: `${CABINETS[i].name}, ${CABINETS[i].city}` }))));
    box.hidden = n === 1;
    document.querySelector('.c-solo').hidden = n > 1;
    $('c-players-note').textContent = n === 1
      ? 'Alone, against three rival museums run by the computer.'
      : `${['', '', 'Two', 'Three', 'Four'][n]} curators on one device, each with a museum (${CABINETS.slice(0, n).map((x) => x.name.replace(/^The /, '')).join(', ')}), against the three rivals: each takes their turn behind the curtain, then passes the device.`;
    if (!fairTouched) $('c-fair').checked = n > 1;
    $('begin').textContent = modeNow() !== 'game' ? (n > 1 ? 'Found the museums' : 'Found the museum') : 'Open the cabinet';
  };
  document.querySelectorAll('input[name=c-players]').forEach((r) => r.addEventListener('change', drawNames));
  $('c-fair').addEventListener('change', () => { fairTouched = true; });
  const sync = () => {
    const mode = modeNow();
    const camp = mode !== 'game';
    const long = mode === 'long';
    document.querySelector('.quick-only').hidden = camp;
    document.querySelector('.campaign-only').hidden = !camp;
    for (const e of document.querySelectorAll('.long-only')) e.hidden = !long;
    for (const e of document.querySelectorAll('.century-only')) e.hidden = long;
    $('begin').textContent = camp ? (players() > 1 ? 'Found the museums' : 'Found the museum') : 'Open the cabinet';
    $('c-resume').hidden = !camp || !readSave(long);
    $('c-resume-table').hidden = !camp || !readTableSave(long);
    $('c-resume').textContent = long ? `Continue the long campaign${readSave(true) ? ` (${readSave(true).setup.players[0]}, ${readSave(true).year || ''})` : ''}` : 'Continue the campaign';
    if (readTableSave(long)) $('c-resume-table').textContent = `Continue the ${long ? 'long campaign' : 'campaign'} at this table (${readTableSave(long).setup.names.filter(Boolean).join(', ')})`;
    timelineNote();
    $('resume').style.display = camp ? 'none' : '';
    if (camp && /^cabinet-/.test($('seed').value)) $('seed').value = `museum-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!camp && /^museum-/.test($('seed').value)) $('seed').value = `cabinet-${Math.floor(1000 + Math.random() * 9000)}`;
  };
  modes.forEach((r) => r.addEventListener('change', sync));
  const timelineNote = () => {
    const hist = document.querySelector('input[name=timeline]:checked').value === 'history';
    $('timeline-note').textContent = modeNow() === 'long'
      ? (hist ? 'The real events, at their dates, from 1750 to 2025: the Great Exhibition, the wars, the UNESCO Convention, the Benin Bronzes going home… After 2026, the issues of the age by chance.'
        : 'The same events shuffled within their ages and told as fiction: wars stay in the age of wars, claims in the age of claims. After 2026, the issues of the age by chance.')
      : hist ? 'The real events, at their dates: the British Museum opens in 1759, the Louvre in 1793, Napoleon\'s armies take Italy\'s pictures in 1796…'
        : 'The same kinds of events, shuffled by the seed and told as fiction: openings, wars, fashions and claims, in an order nobody can foresee.';
  };
  document.querySelectorAll('input[name=timeline]').forEach((r) => r.addEventListener('change', timelineNote));
  $('l-start').addEventListener('change', () => { $('l-start-note').textContent = START_NOTES[$('l-start').value] || ''; });
  $('l-start-note').textContent = START_NOTES[$('l-start').value] || '';
  $('setup').addEventListener('submit', async (e) => {
    const mode = modeNow();
    if (mode === 'game') return;
    e.preventDefault();
    const seed = $('seed').value.trim() || 'museum';
    const timeline = document.querySelector('input[name=timeline]:checked').value;
    const fair = $('c-fair').checked;
    const start = mode === 'long' ? $('l-start').value : undefined;
    try { if (mode === 'long') await useLong(); else useQuick(); } catch { return; }
    if (players() > 1) {
      const names = [...$('c-names').querySelectorAll('input')].map((i, k) => i.value.trim().slice(0, 16) || NAMES[k]);
      beginTable({ seed, names, timeline, fair, start });
      return;
    }
    const name = $('c-name').value.trim() || 'The Museum';
    begin({ seed, players: [name], timeline, ...(fair ? { fair: true } : {}), ...(start ? { start } : {}) }, P.finds?.campaignChoice() || null);
  });
  $('c-resume').addEventListener('click', async () => {
    const long = modeNow() === 'long';
    const s = readSave(long);
    if (!s) return;
    try { if (long) await useLong(); else useQuick(); } catch { return; }
    resume(s);
  });
  $('c-resume-table').addEventListener('click', async () => {
    const long = modeNow() === 'long';
    const s = readTableSave(long);
    if (!s) return;
    try { if (long) await useLong(); else useQuick(); } catch { return; }
    resumeTable(s);
  });
  drawNames();
  sync();
}

/** The campaign saved alone: the century's, or (long) the long campaign's, each in its own slot. */
function readSave(long = !!(c && c.long)) {
  try {
    const s = JSON.parse(localStorage.getItem(long ? SAVE_LONG : SAVE) || 'null');
    return s && s.engine === 'opencurator' && s.mode === 'campaign' && s.game === (long ? LONG_ID : quick.world.id) ? s : null;
  } catch { return null; }
}
/** What the long campaign's snapshot must match: the engine's rules, so that a save from other rules is replayed instead. */
function rulesKey() {
  if (c.rulesKey) return c.rulesKey;
  const text = JSON.stringify([CW, c.context.events.map((e) => [e.name, e.year, e.conds.length, e.effects.length]), c.context.decisions.map((d) => d.name)]);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  c.rulesKey = h.toString(16);
  return c.rulesKey;
}
function writeSave() {
  if (online) return;   // online, the room keeps the game
  const key = c.long ? SAVE_LONG : SAVE;
  try {
    if (st.over) localStorage.removeItem(key);
    // The long campaign keeps the state itself too (a game of a hundred turns replays in seconds; this loads at once).
    else localStorage.setItem(key, JSON.stringify(c.long ? { ...saveCampaign(E, st, campFinds || []), year: st.year, rules: rulesKey(), state: st } : saveCampaign(E, st, campFinds || [])));
  } catch { /* a private window, or a full one: the campaign goes on unsaved */ }
}

// ------------------------------------------------------------------------------------- at one table

function readTableSave(long = !!(c && c.long)) {
  try {
    const s = JSON.parse(localStorage.getItem(long ? SAVE_LONG_TABLE : SAVE_TABLE) || 'null');
    return s && s.engine === 'opencurator' && s.mode === 'campaign-table' && s.game === (long ? LONG_ID : quick.world.id) && s.kind === 'campaign' ? s : null;
  } catch { return null; }
}
/** The table's save: its setup and log (tableFrom plays it again), who has ended the turn, what each has read. Extensible: readers ignore what they do not know. */
function writeTableSave() {
  if (!local) return;
  const key = c.long ? SAVE_LONG_TABLE : SAVE_TABLE;
  try {
    if (local.t.over) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify({ engine: 'opencurator', mode: 'campaign-table', v: 1, game: W.id, ...local.t.save(), done: [...local.done], seen: local.seen, turnSeen: local.turnSeen }));
  } catch { /* a private window: the campaign goes on unsaved */ }
}

/** Two to four curators on this device: the campaign table, every museum a person's. */
function beginTable({ seed, names, timeline, fair, start }) {
  const n = Math.max(2, Math.min(CABINETS.length, names.length));
  const t = createCampaignTable(E, { seed, players: CABINETS.slice(0, n).map((x) => x.name), names: names.slice(0, n), timeline, fair: !!fair, computer: 'careful', ...(start !== undefined ? { start } : {}) });
  playTable(t, { done: [], seen: {}, turnSeen: {} });
}

function resumeTable(saved) {
  let t;
  try {
    t = tableFrom(E, saved);
  } catch (e) {
    console.warn('The saved table does not replay:', e);
    try { localStorage.removeItem(c.long ? SAVE_LONG_TABLE : SAVE_TABLE); } catch { /* */ }
    $('c-resume-table').hidden = true;
    return;
  }
  playTable(t, saved);
}

function playTable(t, saved) {
  campFinds = null;   // a campaign at one table is played without finds
  local = { t, done: new Set(saved.done || []), next: null, seen: { ...(saved.seen || {}) }, turnSeen: { ...(saved.turnSeen || {}) } };
  online = localCtrl(local);
  st = t.st;
  Object.assign(ui, { selected: null, hover: null, pending: null, moving: null, region: null, building: false, bids: {}, tab: 'museum', viewing: null });
  history.replaceState(null, '', c.long ? '?long=table' : '?campaign=table');
  writeTableSave();
  advance();
}

/** The handle the page draws a table with, as online: who plays, who has ended, the moves. */
function localCtrl(L) {
  const t = L.t;
  const people = () => [...t.humans].sort((a, b) => a - b);
  return {
    kind: 'campaign', local: true, table: t, get st() { return t.st; },
    get seat() { return SEAT; },
    code: null, owner: true,
    nameOf: (seat) => t.nameOf(seat),
    cabinet: (seat) => CABINETS[seat],
    crest,
    status: (seat) => ((t.atFair ? !!t.fairChosen[seat] : L.done.has(seat)) ? 'done' : 'working'),
    who: (seat) => `curated by ${t.nameOf(seat)}`,
    get ended() { return t.atFair ? !!t.fairChosen[SEAT] : L.done.has(SEAT); },
    get atFair() { return t.atFair; },
    fairChoice: (seat) => (seat === SEAT ? t.fairChosen[seat] : null),
    act(cmd) {
      const op = roomCommand(t.st, SEAT, cmd);
      if (!op) return false;
      const r = t.command({ ...op, faction: SEAT });
      if (!r.ok) { P.toast(r.error.replace(/^\w/, (x) => x.toUpperCase()), 3200); return false; }
      writeTableSave();
      if (cmd.type === 'fair') setTimeout(advance, 650);
      return true;
    },
    endTurn() { L.done.add(SEAT); writeTableSave(); advance(); },
    get waitingFor() { return people().filter((s) => s !== SEAT && !(t.atFair ? t.fairChosen[s] : L.done.has(s))); },
    paused: false,
    tick() {},
    get fingerprints() { return []; },
    fingerprint: () => t.fingerprint(),
    get log() { return t.log.slice(); },
    away: [],
    release() {},
    pause() {},
    leave() { leaveTable(); },
  };
}

/** Who plays next at the table: at the fair, the first curator who has not picked; else the first who has not ended the turn. When all have, the step. */
function advance() {
  if (!local) return;
  const t = local.t;
  for (let guard = 0; guard < 8; guard++) {
    if (t.over) { writeTableSave(); st = t.st; SEAT = 0; showEnd(); return; }
    const people = [...t.humans].sort((a, b) => a - b);
    const next = people.find((s) => (t.atFair ? !t.fairChosen[s] : !local.done.has(s)));
    if (next !== undefined) { curtainFor(next); return; }
    const wasFair = t.atFair;
    const r = t.step();
    if (!wasFair) local.done.clear();
    local.report = r;
    writeTableSave();
  }
}

/** The curtain between curators: the next one's name; the others look away. */
function curtainFor(seat) {
  local.next = seat;
  const t = local.t;
  if ($('c-news').open) $('c-news').close();
  if ($('detail').open) $('detail').close();
  const f = t.st.fair;
  $('curtain-round').textContent = `Anno ${roman(t.st.year)} · ${yearsOf(t.st.turn)} · ${t.atFair ? `the dealers' fair, pick ${f.pick + 1} of ${f.picks}` : turnOf(t.st.turn)}`;
  $('curtain-name').textContent = t.nameOf(seat);
  $('curtain-note').textContent = t.atFair
    ? `${t.nameOf(seat)}, your pick at the fair, for ${t.st.museums[seat].name}. The others, look away: your hand and your purse are yours alone.`
    : `${t.nameOf(seat)}, your turn at ${t.st.museums[seat].name}. The others, look away: your ledger, storeroom, bids and answers are yours alone.`;
  P.show('curtain');
  $('curtain-btn').focus();
}

/** The curtain drawn back: the curator's museum, and their news. */
function drawBack() {
  if (!local || local.next === null || $('curtain').hidden) return false;
  SEAT = local.next;
  local.next = null;
  st = local.t.st;
  Object.assign(ui, { selected: null, hover: null, pending: null, moving: null, building: false, bids: {}, tab: 'museum', viewing: null });
  ui.seen = local.seen[SEAT] ?? 0;
  P.show('campaign');
  render();
  if (local.turnSeen[SEAT] !== st.turn) {
    local.turnSeen[SEAT] = st.turn;
    showNews(st.turn === 0 && !st.museums[SEAT].books.length ? { first: true } : { ended: yearsOf(st.turn - 1) });
  } else if (st.cards.length > ui.seen || (!atFair() && c.questions(st, SEAT).length)) showNews({});
  else if (local.report && local.report.fair) fairToast(local.report);
  return true;
}

function leaveTable() {
  writeTableSave();
  local = null; online = null; SEAT = 0;
  history.replaceState(null, '', homeHref());
  toTitle();
}

/** Back to the title page, the mode this campaign was in chosen. */
function toTitle() {
  eraLook(null);
  history.replaceState(null, '', homeHref());
  P.show('start');
  document.querySelector(`input[name=mode][value=${c.long ? 'long' : 'campaign'}]`).checked = true;
  document.querySelector('input[name=mode]').dispatchEvent(new Event('change'));
}

/** A campaign played alone; with the excavated finds in its storeroom when `finds` (their records) is given. */
function begin(setup, finds = null) {
  local = null; online = null; SEAT = 0;
  const s = { ...setup, players: setup.players.map((x) => x.slice(0, 32)) };
  st = finds ? newCampaignWith(E, s, finds) : c.newCampaign(s);
  campFinds = finds;
  ui.seen = 0; ui.selected = null; ui.region = null; ui.tab = 'museum'; ui.bids = {};
  writeSave();
  history.replaceState(null, '', c.long ? '?long=resume' : '?campaign=resume');
  P.show('campaign');
  render();
  showNews({ first: true });
}

function resume(saved) {
  local = null; online = null; SEAT = 0;
  try {
    // A long campaign's snapshot, if it is of these rules and this log; else the log, replayed.
    const snap = c.long && saved.state && saved.rules === rulesKey() && saved.state.log?.length === saved.log.length && saved.state.seed === saved.setup.seed;
    // Its finds (if it has them) made known first; then the snapshot, or the log replayed.
    const kept = P.finds ? P.finds.list : [];
    if (snap) { campFinds = prepareCampaign(E, saved, kept); st = saved.state; } else ({ st, records: campFinds } = loadCampaignWith(E, saved, kept));
  } catch (e) {
    console.warn('The saved campaign does not replay:', e);
    try { localStorage.removeItem(c.long ? SAVE_LONG : SAVE); } catch { /* */ }
    $('c-resume').hidden = true;
    return;
  }
  history.replaceState(null, '', c.long ? '?long=resume' : '?campaign=resume');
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
  const fair = cmd.type === 'fair' ? st.fair.taken.length : null;
  try {
    c.apply(st, { seat: SEAT, ...cmd });
  } catch (e) {
    P.toast(e.message.replace(/^\w/, (x) => x.toUpperCase()), 3200);
    return false;
  }
  writeSave();
  render();
  if (fair !== null) {
    // Alone, the pick is made at once, the rivals' with it.
    fairToast({ fair: true, picks: st.fair.taken.slice(fair) });
    if (!st.fair.open && c.questions(st, SEAT).length) setTimeout(() => showNews({}), 900);
  }
  return true;
}

function endTurn(force = false) {
  if (st.over) return;
  if (atFair()) { P.toast('The dealers\' fair comes first: take a work, or take nothing.', 2600); return; }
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
  useEngine(ctrl.table.engine);
  campFinds = null;   // online rooms are played without finds
  local = null;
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

/** The room ended the day: a pick at the fair made for everyone, or everyone's museum moved on a turn. */
function onlineStep(report) {
  if (!online) return;
  st = online.st;
  ui.selected = null; ui.pending = null; ui.moving = null; ui.building = false;
  if (report && report.fair) {
    render();
    fairToast(report);
    if (!atFair() && c.questions(st, SEAT).length) setTimeout(() => showNews({}), 1200);
    return;
  }
  ui.bids = {};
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
    const b = el('button', { type: 'button', class: `o-seat ${status}${s === SEAT ? ' me' : ''}`, title: `${online.nameOf(s)}, ${online.cabinet(s).name}: ${{ done: atFair() ? 'has chosen' : 'has ended the turn', working: atFair() ? 'choosing' : 'at work', computer: 'the computer', away: 'away' }[status] || ''}`, 'data-seat': s });
    b.append(online.crest(s), el('i', { class: 'o-mark' }));
    b.addEventListener('click', () => { ui.viewing = s; showTab(s === SEAT ? 'museum' : 'others'); });
    box.append(b);
  }
  const btn = $('c-end-turn');
  if (online.ended) {
    const w = online.waitingFor.map((x) => online.nameOf(x));
    btn.textContent = w.length ? `Waiting for ${w.length > 1 ? `${w.length} curators` : w[0]}…` : atFair() ? 'The picks are made…' : 'The turn ends…';
    btn.disabled = true;
  } else if (!atFair()) { btn.textContent = online.local ? 'End the turn, pass the device' : 'End the turn'; btn.disabled = false; }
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
    const room = online && !online.local;
    $('c-menu-seed').textContent = `${room ? `Room ${online.code} · ` : ''}${me().name} · seed ${st.seed} · ${st.timeline === 'history' ? 'history as it happened' : 'a history of chance'}${st.setup.fair ? ' · the dealers\' fair' : ''}${c.long ? ` · founded ${st.start}` : ''}`;
    $('c-menu').querySelector('h2').textContent = c.long ? 'The long campaign' : 'The campaign';
    $('c-abandon-btn').hidden = room;
    // The long campaign ends when its curators retire the museum: alone, at one table, or the room's host.
    const canRetire = c.long && !st.over && (!room || online.owner);
    $('c-retire-btn').hidden = !canRetire;
    $('c-retire-btn').dataset.sure = '';
    $('c-retire-btn').textContent = online && !online.local ? 'Retire the museums (for everyone)' : online ? 'Retire the museums' : 'Retire the museum';
    $('c-retire-note').hidden = !canRetire;
    $('c-leave-btn').textContent = room ? 'Leave the room' : 'Back to the title page';
    $('c-menu-note').textContent = room ? 'Reload, or come back with the room\'s link: the century is rebuilt from the room\'s log.'
      : online ? `Saved after every move, in this table's own place (a campaign played alone keeps its own): close the page and continue later with “Continue the campaign at this table”.` : 'Saved after every move: close the page and continue later.';
    $('c-menu').showModal();
  });
  $('c-leave-btn').addEventListener('click', () => {
    $('c-menu').close();
    if (online) { online.leave(); return; }
    toTitle();
  });
  $('c-retire-btn').addEventListener('click', () => {
    const b = $('c-retire-btn');
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = `Retire it now, in ${st.year}: its record is final`; return; }
    $('c-menu').close();
    retire();
  });
  $('c-abandon-btn').addEventListener('click', () => {
    const b = $('c-abandon-btn');
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Abandon it: the save is lost'; return; }
    b.dataset.sure = ''; b.textContent = 'Abandon this campaign';
    try { localStorage.removeItem(online && online.local ? (c.long ? SAVE_LONG_TABLE : SAVE_TABLE) : c.long ? SAVE_LONG : SAVE); } catch { /* */ }
    $('c-menu').close(); location.href = homeHref();
  });
  $('c-rules-btn').addEventListener('click', () => { $('c-menu').close(); eraLook(null); P.show('start'); const leaf = $(c.long ? 'long-rules' : 'campaign-rules'); leaf.open = true; leaf.scrollIntoView(); });
  $('c-news-ok').addEventListener('click', () => $('c-news').close());
  $('c-news').addEventListener('click', (e) => { if (e.target === $('c-news')) $('c-news').close(); });
  $('c-side-btn').addEventListener('click', () => $('c-side').classList.toggle('open'));
  $('c-side').addEventListener('click', (e) => { if (e.target === $('c-side')) $('c-side').classList.remove('open'); });
  $('c-confirm-btn').addEventListener('click', () => { if (ui.pending !== null) hang(ui.pending); });
  $('c-cancel-btn').addEventListener('click', () => { ui.pending = null; render(); });
  $('c-again-btn').addEventListener('click', () => begin({ seed: `museum-${Math.floor(1000 + Math.random() * 9000)}`, players: [st.museums[SEAT].name], timeline: st.timeline, ...(st.setup.fair ? { fair: true } : {}), ...(st.setup.start ? { start: st.setup.start } : {}) }, st.setup.finds && campFinds ? campFinds : null));
  $('c-title-btn').addEventListener('click', () => { if (online) { online.leave(); return; } toTitle(); });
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
  P.guide?.();   // the guide's row first (js/guide-ui.js): it only reads
  eraLook(c.long ? c.era(st) : null);
  renderBar();
  for (const b of document.querySelectorAll('#c-tabs [data-tab]')) {
    b.setAttribute('aria-selected', String(b.dataset.tab === ui.tab));
    if (b.dataset.tab === 'timeline') { const n = c.questions(st, SEAT).length; b.innerHTML = `The timeline${n ? ` <b class="badge">${n}</b>` : ''}`; }
    if (b.dataset.tab === 'auction') b.innerHTML = `The auction${Object.keys(st.lots.reduce((a, l) => (l.bids[SEAT] ? { ...a, x: 1 } : a), {})).length ? ' <b class="badge quiet">bid</b>' : ''}`;
    if (b.dataset.tab === 'world') b.innerHTML = `The world${me().expeditions.length ? ` <b class="badge quiet">${me().expeditions.length}</b>` : ''}`;
  }
  const endBtn = $('c-end-turn');
  endBtn.textContent = atFair() ? 'At the fair' : 'End the turn';
  endBtn.title = atFair() ? 'The dealers\' fair first: take a work, or nothing; then the rest of the turn' : '';
  endBtn.disabled = atFair();
  renderOnline();
  if (atFair() && online) { endBtn.textContent = online.ended ? $('c-end-turn').textContent : 'At the fair'; endBtn.disabled = true; }
  for (const p of document.querySelectorAll('#campaign .tab-panel')) p.hidden = p.dataset.panel !== ui.tab;
  $('c-tray').hidden = ui.tab !== 'museum';
  $('campaign').classList.toggle('no-tray', ui.tab !== 'museum');
  if (ui.tab === 'museum') { renderPlan(); renderStore(); renderSide(); renderPreview(); }
  else if (ui.tab === 'world') renderWorld();
  else if (ui.tab === 'auction') renderAuction();
  else if (ui.tab === 'ledger') renderLedger();
  else if (ui.tab === 'timeline') renderTimeline();
  else if (ui.tab === 'others' && online) renderOthers();
  P.guideTerms?.();
}

function renderBar() {
  const m = me();
  $('c-museum').textContent = m.name;
  const era = c.long ? c.era(st) : null;
  $('c-turn').innerHTML = `<span class="anno">Anno ${roman(st.year)}</span> <span>${yearsOf(st.turn)}</span> <span class="of">· ${era ? `<span class="era-name" title="${esc(era.text)}">${esc(era.short)}</span>` : turnOf(st.turn)}</span>${online ? '<span class="o-clock" id="o-clock"></span>' : ''}`;
  if (online) online.tick();
  const q = c.quality(st, SEAT);
  // Each figure with its word under it (and the whole sentence on hover): money, reputation, visitors, quality, condition.
  const stat = (cls, title, icon, value, word) => `<span class="stat ${cls}" title="${esc(title)}"><span class="stat-v"><i aria-hidden="true">${icon}</i>${value}</span><small class="stat-k">${word}</small></span>`;
  $('c-stats').innerHTML = [
    stat('', `Money${c.long ? ', in guineas of 1750' : ''}`, c.long ? 'gns' : '£', num(m.money), 'money'),
    stat('', 'Reputation, from 0 to 100', '❦', m.reputation, 'reputation'),
    stat('', 'Visitors expected this turn', '☉', num(q.visitors), 'visitors'),
    stat('wide', 'Quality: the plan\'s score and the fame of what is hung', '✦', q.quality, 'quality'),
    c.long ? stat(`wide cond ${m.condition < 60 ? 'low' : ''}`, 'Condition of the building and its works (0-100): crowds and unpaid conservation wear it', '⌂', m.condition, 'condition') : '',
  ].join('');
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
        if (isFind(w)) { btn.classList.add('is-find'); btn.append(P.findMark()); }
        const pv = museum.prov[id];
        if (pv && questioned(seat, id)) btn.append(el('span', { class: 'prov-mark spoils', title: provShort(seat, id) }, '⚑'));
        if (pv && pv.borrowed) btn.append(el('span', { class: 'prov-mark lent', title: pv.borrowed.lentBack ? 'Returned, and lent back for a time' : 'On loan to the museum' }, '↺'));
        if (interactive && ui.moving === i) btn.classList.add('match');
        btn.addEventListener('click', () => {
          if (!interactive) return P.openDetail ? openWork(id, seat) : null;
          if (ui.moving !== null && ui.moving !== i) return move(ui.moving, i);
          if (ui.moving === i) { ui.moving = null; return render(); }
          openWork(id);
        });
      } else if (interactive && atFair() && fairChosen() && fairChosen().cell === i) {
        const ch = fairChosen();
        btn.classList.add('chosen');
        btn.setAttribute('aria-label', `${work(ch.work).title}: chosen, bought when everyone has chosen`);
        const f = el('div', { class: 'frame ghosted' });
        f.append(el('img', { src: P.img(work(ch.work)), alt: '' }));
        btn.append(f, el('span', { class: 'chosen-tag' }, 'chosen'));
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
  if (inHand(ui.selected)) { fairTake(i); return; }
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
    const mine = atFair() ? fairChosen() : null;
    if (mine && mine.work) $('c-plan-note').textContent = `“${work(mine.work).title.slice(0, 48)}” is chosen`;
    box.innerHTML = `<span class="hint">${atFair() ? (mine || (online && online.ended) ? 'Bought when every curator has chosen. Meanwhile, look round the others\' museums.' : `The dealers' fair: ${touchy.matches ? 'tap' : 'choose'} a work in the dealer's offer below to see what it would add on every empty place.`) : me().store.length ? `${touchy.matches ? 'Tap' : 'Choose'} a work in the storeroom to hang it: free on an empty wall.` : 'Open a hung work to move, lend, sell or return it.'}</span>`;
    return;
  }
  const w = work(ui.selected);
  $('c-plan-note').textContent = `Hanging “${w.title.length > 54 ? `${w.title.slice(0, 52)}…` : w.title}”`;
  // (A place just hung, the work with it, is no place to preview: the page is being redrawn.)
  const p = at === null ? null : c.previewHang(st, SEAT, ui.selected, at);
  if (!p) { box.innerHTML = '<span class="hint">Every empty place shows the quality the work would add there.</span>'; return; }
  const s = p.after.score; const b = c.quality(st, SEAT).score;
  const parts = [['neighbours', s.adjacency - b.adjacency], ['lines', s.sequences - b.sequences], ['rooms', s.rooms - b.rooms], ['goals', s.goals - b.goals], ['vogue', s.fashion - b.fashion], ['fame', p.fame]].filter(([, v]) => v);
  const price = inHand(ui.selected) ? c.fairView(st, SEAT).hand.find((x) => x.work === ui.selected)?.price : null;
  box.innerHTML = `<span class="total">${p.quality > 0 ? `+${p.quality}` : p.quality} quality here${price ? ` · ${money(price)}` : ''}</span>
    <ul>${parts.map(([k, v]) => `<li><b>${v > 0 ? '+' : ''}${v}</b> ${k}</li>`).join('')}<li><b>${p.visitors >= 0 ? '+' : ''}${num(p.visitors)}</b> visitors a turn</li></ul>`;
}

function storeCard(id, { loan = null, coming = false } = {}) {
  const w = work(id);
  const m = me();
  const pv = m.prov[id];
  const fame = c.fame(st, id, SEAT).points;
  const card = el('div', { class: `card ${loan ? 'away' : ''}${isFind(w) ? ' is-find' : ''}`, role: 'option', tabindex: 0, 'aria-selected': String(ui.selected === id), 'data-work': id });
  card.innerHTML = `<div class="pic"><img src="${esc(P.img(w))}" alt="" decoding="async">${P.findBadge ? P.findBadge(w) : badgeHTML(w)}</div>
    <h4>${titleHTML(w, esc)}</h4>
    <p class="by">${esc(maker(w))} · ${esc(fmtDate(w))}</p>
    <div class="chips">${FACETS.map((f) => P.chip(f, w.tags[f], st.vogue.includes(`${f}:${w.tags[f]}`) ? 'vogue-tag' : '')).join('')}</div>
    <p class="card-foot"><span class="fame" title="Fame">✦ ${fame}</span><span class="prov ${questioned(SEAT, id) ? 'spoils' : ''}">${loan ? `on loan · back ${c.turnYears(loan.back, st)[0]}` : esc(provShort(SEAT, id))}</span></p>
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
  if (inHand(id)) {
    if (fairChosen() || (online && online.ended)) return;
    const h = c.fairView(st, SEAT).hand.find((x) => x.work === id);
    if (!h) return;
    if (!h.ok && ui.selected !== id) { P.toast(`${money(h.price)}: ${money(h.price - me().money)} more than the museum has.`, 2400); return; }
    ui.selected = ui.selected === id ? null : id;
    ui.pending = null;
    if (ui.selected && !me().cells.includes(null)) P.toast('Every place is hung: it would go to the storeroom.', 2600);
    render();
    return;
  }
  ui.selected = ui.selected === id ? null : id;
  ui.pending = null;
  if (ui.selected && !me().cells.includes(null)) P.toast('Every place is hung: take a work down, or build a wing.', 2600);
  render();
}

// ------------------------------------------------------------------------------------- the dealers' fair

/** Takes the selected work at the fair: hung at `cell`, or to the storeroom (null). */
function fairTake(cell) {
  const id = ui.selected;
  if (id === null || !atFair()) return;
  const h = c.fairView(st, SEAT).hand.find((x) => x.work === id);
  if (!h) return;
  const gain = cell === null ? null : c.previewHang(st, SEAT, id, cell)?.quality;
  if (act({ type: 'fair', work: id, cell })) {
    ui.selected = null; ui.pending = null; ui.hover = null;
    if (online) P.toast(`${work(id).title.slice(0, 44)}: ${cell === null ? 'for the storeroom' : `chosen, +${gain} quality`}, ${money(h.price)}.${online.local ? '' : ' It is bought when everyone has chosen.'}`, 2200);
    render();
  }
}

/** Takes nothing at this pick: the hand passes on whole. */
function fairPass() {
  if (!atFair() || fairChosen()) return;
  ui.selected = null; ui.pending = null; ui.hover = null;
  if (act({ type: 'fair', work: null }) && online && !online.local) P.toast('You take nothing this time.', 1600);
  render();
}

/** What a pick at the fair did, in a word: yours first, then the others'. */
function fairToast(report) {
  const rows = (report.picks || []).filter((x) => x.work || x.seat === SEAT);
  if (!rows.length) return;
  const mine = rows.find((x) => x.seat === SEAT);
  const others = rows.filter((x) => x.seat !== SEAT && x.work).map((x) => whoName(x.seat));
  const list = others.length > 1 ? `${others.slice(0, -1).join(', ')} and ${others.at(-1)}` : others[0];
  const t = mine && mine.work ? work(mine.work).title : '';
  const head = mine ? (mine.work ? `You took “${t.length > 34 ? `${t.slice(0, 32).trim()}…` : t}” for ${money(mine.price)}${mine.how === 'clock' ? ' (the clock ran out: your assistant chose)' : ''}.` : `You took nothing${mine.how === 'clock' ? ' (the clock ran out)' : ''}.`) : '';
  const closed = st.fair && !st.fair.open ? ' The fair closes.' : '';
  P.toast(`${head} ${others.length ? `${list} bought too.` : 'Nobody else bought.'}${closed}`.trim(), 3600);
}

/** The tray at the fair: the dealer's offer, its prices, and the pass. */
function renderFair() {
  const m = me();
  const v = c.fairView(st, SEAT);
  const mine = fairChosen();
  const waiting = online && online.ended;
  const box = $('c-store');
  box.replaceChildren();
  $('c-tray').classList.add('fair');
  $('c-store-title').textContent = `The dealers' fair · pick ${v.pick + 1} of ${v.picks}`;
  const from = v.passFrom !== null && v.pick > 0 ? ` Passed to you by ${whoName(v.passFrom)}.` : '';
  $('c-store-note').textContent = mine || waiting ? (online.waitingFor.length ? `Chosen. Waiting for ${online.waitingFor.map((s) => online.nameOf(s)).join(', ')}…` : 'Chosen. The picks are being made…')
    : ui.selected && inHand(ui.selected) ? (touchy.matches ? 'Tap a place to see what it adds, then tap again; or send it to the storeroom.' : 'Choose a place: each shows the quality it would add. Or send it to the storeroom.')
      : `Take one work and pay for it, or take nothing; the rest pass to ${whoName(v.passTo)}.${from} You have ${money(m.money)}.`;
  for (const h of v.hand) {
    const w = work(h.work);
    const fame = c.fame(st, h.work).points;
    const picked = mine && mine.work === h.work;
    const card = el('div', { class: `card${!h.ok ? ' dear' : ''}${mine || waiting ? (picked ? ' picked' : ' spent') : ''}`, role: 'option', tabindex: 0, 'aria-selected': String(ui.selected === h.work || picked), 'data-work': h.work });
    card.innerHTML = `<div class="pic"><img src="${esc(P.img(w))}" alt="" decoding="async"></div>
      <h4>${titleHTML(w, esc)}</h4>
      <p class="by">${esc(maker(w))} · ${esc(fmtDate(w))}</p>
      <div class="chips">${FACETS.map((f) => P.chip(f, w.tags[f], st.vogue.includes(`${f}:${w.tags[f]}`) ? 'vogue-tag' : '')).join('')}</div>
      <p class="card-foot"><span class="fame" title="Fame">✦ ${fame}</span><span class="price" title="The dealer's price">${money(h.price)}</span></p>
      ${h.ok ? '' : `<span class="short">${money(h.price - m.money)} short</span>`}
      <button class="info" type="button" aria-label="The full card">i</button>`;
    card.querySelector('.info').addEventListener('click', (e) => { e.stopPropagation(); openWork(h.work); });
    card.addEventListener('click', () => select(h.work));
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(h.work); } });
    box.append(card);
  }
  if (!v.hand.length) box.append(el('p', { class: 'store-empty' }, 'The dealers have nothing left.'));
  // The storeroom's works after the offer: free to hang meanwhile, the plan the picks are judged on.
  if (m.store.length) {
    box.append(el('div', { class: 'tray-divider' }, el('span', {}, `Your storeroom: ${m.store.length}, free to hang`)));
    for (const id of m.store) box.append(storeCard(id));
  }
  const bar = $('c-fair-bar');
  bar.hidden = false;
  bar.replaceChildren();
  if (!mine && !waiting) {
    if (ui.selected !== null && inHand(ui.selected)) {
      const h = v.hand.find((x) => x.work === ui.selected);
      const b = el('button', { type: 'button', class: 'btn small', id: 'c-fair-store' }, `To the storeroom · ${money(h.price)}`);
      b.addEventListener('click', () => fairTake(null));
      bar.append(b);
    }
    const p = el('button', { type: 'button', class: 'btn small', id: 'c-fair-pass' }, 'Take nothing');
    p.addEventListener('click', fairPass);
    bar.append(p);
  }
  $('c-confirm').hidden = !(ui.pending !== null && ui.selected !== null && me().cells[ui.pending] === null);
  if (ui.pending !== null && ui.selected !== null && me().cells[ui.pending] === null) $('c-confirm-btn').textContent = inHand(ui.selected) ? `Buy and hang it here · +${c.previewHang(st, SEAT, ui.selected, ui.pending).quality} · ${money(v.hand.find((x) => x.work === ui.selected).price)}` : `Hang it here · +${c.previewHang(st, SEAT, ui.selected, ui.pending).quality}`;
}

/** The fair's picks this turn, as everyone at it saw them. */
function fairPicksHTML() {
  const f = st.fair;
  if (!f || f.turn !== st.turn || !f.taken.length) return '';
  const rows = f.taken.filter((x) => x.work).map((x) => `<li><img src="${esc(P.img(work(x.work)))}" alt=""><span><span class="who">${esc(x.seat === SEAT ? 'You' : whoName(x.seat))}</span>, pick ${x.pick + 1}: <i>${esc(work(x.work).title.slice(0, 48))}</i>, ${money(x.price)}</span></li>`);
  const passes = f.taken.filter((x) => !x.work).length;
  return `<section class="panel"><h3>At the fair, ${yearsOf(f.turn)}</h3>${rows.length ? `<ul class="fair-picks">${rows.join('')}</ul>` : '<p class="hint">Nobody has bought yet.</p>'}${passes ? `<p class="hint">${passes} time${passes > 1 ? 's' : ''} a museum took nothing.</p>` : ''}${f.open ? '' : `<p class="hint">The fair is over; ${f.left ?? 0} works went back to the market.</p>`}</section>`;
}

function renderStore() {
  if (atFair()) { renderFair(); return; }
  $('c-tray').classList.remove('fair');
  $('c-store-title').textContent = 'The storeroom';
  $('c-fair-bar').hidden = true;
  const m = me();
  const box = $('c-store');
  box.replaceChildren();
  for (const id of m.store) box.append(storeCard(id));
  for (const l of m.loans) box.append(storeCard(l.work, { loan: l }));
  const upkeep = c.unitMoney('stored', st);
  const coming = m.expeditions.length ? ` ${m.expeditions.length} expedition${m.expeditions.length > 1 ? 's' : ''} away.` : '';
  $('c-store-note').textContent = m.store.length
    ? `${m.store.length} stored, ${money(upkeep)} a turn each.${m.loans.length ? ` ${m.loans.length} on loan.` : ''}${coming}`
    : `Empty.${m.loans.length ? ` ${m.loans.length} on loan.` : ''}${coming} Works come from the auction, expeditions, commissions and gifts.`;
  if (!m.store.length && !m.loans.length) box.append(el('p', { class: 'store-empty' }, 'The shelves are bare.'));
  $('c-confirm').hidden = !(ui.pending !== null && ui.selected !== null && me().cells[ui.pending] === null);
  if (ui.pending !== null && ui.selected !== null && me().cells[ui.pending] === null) $('c-confirm-btn').textContent = `Hang it here · +${c.previewHang(st, SEAT, ui.selected, ui.pending).quality}`;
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
  const fabric = c.unitMoney('wing', st);
  const sure = ui.building;
  const wingHtml = next ? `
    <div class="wing-next">
      <h4>${esc(next.name)}</h4><p>${esc(next.text)}</p>
      <p class="price">${money(next.cost)}<small> and ${money(fabric * (m.wings + 1))} a turn to keep (each wing costs more to keep than the last)</small></p>
      <button class="btn small ${sure ? 'primary' : ''}" id="c-build" type="button" ${m.money < next.cost || next.notYet ? 'disabled' : ''}>${next.notYet ? `Not before ${next.from}` : m.money < next.cost ? `${money(next.cost - m.money)} short` : sure ? `Build it: ${money(next.cost)} of your ${money(m.money)}` : `Build · ${money(next.cost)}`}</button>
    </div>
    <table class="wing-table"><caption>${c.long ? `The century's wings each cost ${CW.wingTable.growth}× the one before; the modern ones, from their years` : `Every wing costs ${CW.wingTable.growth}× the one before`}</caption>
      ${wings.map((w) => `<tr class="${w.built ? 'built' : w.next ? 'next' : ''}"><td>${esc(w.name)}</td><td>${w.places} places</td><td>${w.built ? 'built' : `${money(w.cost)}${w.notYet ? ` <small>from ${w.from}</small>` : ''}`}</td></tr>`).join('')}
    </table>` : '<p class="hint">Every wing is built.</p>';
  $('c-side').innerHTML = `${fairPicksHTML()}${c.long ? institutionHTML() : ''}
    <section class="panel score-panel"><h3>Quality</h3>
      <div class="score"><div class="big">${q.quality}<small>${num(q.visitors)} visitors this turn</small></div>${parts.map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('')}</div>
      <p class="hint">Visitors = (quality + ${CW.economy.taste_weight} × the public's taste for what is hung, ${Math.round(q.appeal)}) × ${CW.economy.visitors_per_point} × ${q.repFactor.toFixed(2)} for reputation × ${q.public.toFixed(2)} for the public's appetite${c.long ? ` × ${q.factor.toFixed(2)} for the age's tourism (${q.tourism}), the building's condition, exhibitions and protests${q.capped ? ', capped by timed tickets' : ''}` : ''}. Each pays ${money(CW.economy.ticket * 100 * (c.long ? c.era(st).ticket : 1))} per hundred.</p>
    </section>
    <section class="panel wings-panel"><h3>The building</h3>${wingHtml}</section>
    <section class="panel gazette"><h3>In vogue</h3><div class="vogue"><div class="tags">${st.vogue.map((t) => { const [f, v] = t.split(':'); return P.chip(f, v, 'vogue-tag'); }).join('')}</div>
      <p class="hint">What the public at home wants to see now: a point a work, and more visitors.</p></div></section>
    <section class="panel"><h3>The trustees' wishes</h3><div class="goals">${goals}</div></section>`;
  bindInstitution($('c-side'));
  P.guideTerms?.();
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
    const yrs = yearOfProv(pv);
    provLine = {
      founding: `In the founding collection, ${yrs}.`,
      bought: `Bought ${pv.from === 'auction' ? 'at auction' : pv.from ? `from ${pv.from}` : ''}, ${yrs}${pv.price ? `, for ${money(pv.price)}` : ''}.`,
      commissioned: `Commissioned, ${yrs}${pv.price ? `, for ${money(pv.price)}` : ''}.`,
      excavated: `Excavated with permission in ${regionName(pv.from)}, ${yrs}.`,
      spoils: `Taken as spoils ${pv.from && W.placeIndex.has(pv.from) ? `from ${regionName(pv.from)}` : 'in war'}, ${yrs}.`,
      gift: `A gift or bequest, ${yrs}.`,
      partnership: `Found in a partnership in ${regionName(pv.from)}, shared with the country, ${yrs}.`,
      borrowed: `On loan to the museum (${esc(String(pv.from || 'a partner').replace(/-/g, ' '))}), ${yrs}.`,
    }[pv.how] || provName(pv.how);
    if (isFind(w) && pv.how === 'excavated') {
      const x = w.excavation;
      provLine = say({ code: 'prov-line', excavator: x.excavator || '?', site: x.site_name || x.site || '?', trench: x.trench || '?', us: x.us || '?', year: yrs }, P.finds?.lang || 'en');
    }
    if (pv.looted) provLine += ' Its papers stop in the war years: it was looted.';
    if (pv.gaps) provLine += ' Bought after the UNESCO Convention without documented provenance.';
    if (pv.recovered) provLine += ` Seized in the war, recovered in ${pv.recovered}.`;
    if (pv.borrowed?.lentBack) provLine += ` Returned to ${regionName(pv.borrowed.from) || 'its owners'}, and lent back until ${c.turnYears(pv.borrowed.back, st)[0]}.`;
    else if (pv.borrowed) provLine += ` It goes back in ${c.turnYears(pv.borrowed.back, st)[0]}.`;
    if (pv.custody) provLine += ' Held in joint custody with those who asked for it.';
    if (pv.contested && !pv.custody) provLine += ' Its return has been asked for, and refused.';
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
      if (!(c.long && (pv.borrowed || pv.custody))) actions.push({ act: 'sell', label: c.long ? 'Deaccession: sell it' : 'Sell it', note: `${money(s.money)} now${s.doubtful ? ' (its papers make buyers wary)' : ''}, reputation ${s.reputation}${c.long && c.era(st).deaccession ? ' (the age frowns on it)' : ''}`, warn: true });
      if (c.long ? canReturn(id) : pv.how === 'spoils' || pv.contested) actions.push({ act: 'return', label: `Return it to ${regionName(pv.from && W.placeIndex.has(pv.from) ? pv.from : w.tags.place)}`, note: `reputation +${CW.economy.return_rep}${c.long ? ', goodwill +1' : ''}` });
    }
    if (c.long && pv.borrowed) actions.length = where === 'hung' ? 2 : where === 'stored' ? 1 : 0;
  }
  const html = `<section class="in-museum">
      <h3>${seat === SEAT ? 'In your museum' : `In ${esc(m.name)}`}</h3>
      <p class="prov-line ${pv && (pv.how === 'spoils' || pv.contested) ? 'spoils' : ''}"><span>Provenance</span> ${esc(provLine)}</p>
      ${where ? `<p><span>Where</span> ${where === 'hung' ? `Hung${room ? ` in ${esc(room)}` : ''}` : where === 'stored' ? 'In the storeroom' : `On loan, back in ${c.turnYears(loan.back, st)[0]}`}</p>` : ''}
      <p><span>Fame ${f.points}</span> ${f.why.length ? f.why.map((x) => `${esc(x.text)} ${x.points > 0 ? '+' : ''}${x.points}`).join(' · ') : 'nothing known of its maker, nothing in the records'}</p>
      <p><span>Worth</span> about ${money(c.value(st, id, pv ? seat : null))} on the market now</p>
      ${c.long ? longWorkHTML(id, seat) : ''}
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
        if (a.act === 'return') { if (act({ type: 'return', work: id })) P.toast(`Returned to ${regionName(pv.from && W.placeIndex.has(pv.from) ? pv.from : w.tags.place)}.`, 2600); }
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
  'mesoamerica': [0, -14], 'south-america': [0, -14], 'north-america': [0, -14], 'oceania': [0, 24],
};
// The long campaign's world has Oceania: Australia and New Guinea, which the century's map leaves out.
const COASTS_LONG = {
  australia: [[114, -22], [122, -18], [130, -12], [137, -12], [142, -10.7], [146, -19], [153, -26], [151, -34], [146, -39], [140, -38], [135, -35], [129, -31.5], [115, -34], [113.5, -26]],
  newGuinea: [[131, -1.5], [141, -2.6], [148, -6], [150, -10.3], [143, -9], [138, -8.4], [133, -4]],
  newZealand: [[172.7, -34.5], [178.5, -37.7], [175, -41.5], [171, -44], [167, -46.3], [170, -42], [174, -39]],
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
  const era = c.long ? c.era(st) : null;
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
    <g class="coast" filter="url(#rough)">${Object.values(c.long ? { ...COASTS, ...COASTS_LONG } : COASTS).map((p) => `<path d="${pathOf(p)}"/>`).join('')}</g>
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
      <text x="105" y="27" class="t1">${c.long && st.year >= 1914 ? 'The World' : 'A New Map of the World'}</text>
      <text x="105" y="45" class="t2">${c.long ? (st.year >= 1970 ? 'its partners and their routes' : st.year >= 1914 ? 'with the Routes of Steam and Air' : st.year >= 1850 ? 'with the Routes of Steam' : 'with the Routes of Commerce') : 'with the Routes of Commerce'}</text>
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
    return `<li class="${x.mode}"><b>${esc(dest)}</b> ${x.mode === 'spoils' ? '<span class="tag-spoils">for spoils</span>' : `<span class="tag-permit">${c.long && era.partnership ? 'a partnership' : 'with permission'}</span>`}<br><span>${esc(leg)}; expected home ${c.turnYears(Math.max(x.eta, st.turn + 1))[0]}</span></li>`;
  }).join('');
  const P0 = c.expeditionPlan(st, SEAT, ui.region, 'permit');
  const P1 = c.expeditionPlan(st, SEAT, ui.region, 'spoils');
  const name = regionName(ui.region);
  const card = (p, mode) => `
    <div class="exp-plan ${mode}">
      <h4>${c.long ? esc(mode === 'spoils' ? era.spoils_label || 'For spoils' : era.permit || 'With permission') : mode === 'spoils' ? 'For spoils' : 'With permission'}</h4>
      <p class="exp-sub">${mode === 'spoils' ? (c.long && !era.spoils ? 'Taking works by force is over: it is a crime now, and the market will not touch them.' : 'Take what can be carried: cheap and fast. The works are spoils.') : c.long && era.partnership ? 'Excavate with the country\'s scholars, the finds shared: fewer works, clean papers, and goodwill makes it cheaper.' : 'Dig and buy with the authorities\' leave: slower, dearer, above board.'}</p>
      ${p.path ? `<dl>
        <dt>Cost</dt><dd>${money(p.cost)}${p.wages ? ` + ${money(p.wages)} wages` : ''}</dd>
        <dt>Away</dt><dd>${p.turns} turn${p.turns > 1 ? 's' : ''} (${p.turns * CW.years} years), more if delayed</dd>
        <dt>Route</dt><dd>${p.path.map(regionName).map(esc).join(' → ')}</dd>
        <dt>Lost</dt><dd class="${p.lost >= 0.15 ? 'bad' : ''}">${odds(p.lost)}, with all it carries</dd>
        <dt>Delayed</dt><dd>${odds(p.delayed)}</dd>
        <dt>Brings</dt><dd>${p.finds} work${p.finds === 1 ? '' : 's'} made in ${esc(name)} by ${c.turnYears(st.turn, st)[1]} (${p.pool} left to find)</dd>
        ${mode === 'spoils' ? `<dt>Reputation</dt><dd class="bad">${p.reputation} on its return; requests for their return will follow</dd>` : ''}
      </dl>` : ''}
      <button class="btn ${mode === 'spoils' ? 'warn' : 'primary'}" type="button" data-send="${mode}" ${p.ok ? '' : 'disabled'}>${p.ok ? `Send it · ${money(p.cost)}` : esc(p.why || 'Not now')}</button>
    </div>`;
  $('c-world').innerHTML = `
    <div class="map-wrap"><div class="map-scroll">${svg}</div></div>
    <div class="world-side">
      <section class="panel"><h3>${esc(name)}</h3>
        ${closed(ui.region) ? `<p class="warn-line">Closed to travellers until ${c.turnYears(st.closed[ui.region], st)[0]}.</p>` : ''}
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
        <h3><button type="button" class="linkish" data-open="${lot.work}">${titleHTML(w, esc)}</button></h3>
        <p class="by">${esc(maker(w))} · ${esc(fmtDate(w))}</p>
        <div class="chips">${FACETS.map((f) => P.chip(f, w.tags[f], st.vogue.includes(`${f}:${w.tags[f]}`) ? 'vogue-tag' : '')).join('')}</div>
        <dl class="lot-facts"><dt>Estimate</dt><dd>${money(lot.estimate)}</dd><dt>Reserve</dt><dd>${money(lot.reserve)}</dd><dt>Fame</dt><dd>✦ ${fame}</dd>${c.long ? lotProvenance(lot.work) : ''}
          <dt>For you</dt><dd>${empty >= 0 ? `up to +${gain} quality, hung` : 'no empty place: it would wait in the storeroom'}</dd></dl>
        <p class="room-title">In the room</p><ul class="room">${room || '<li>nobody else, it seems</li>'}</ul>
        <div class="bid">
          <input type="range" min="${lot.reserve}" max="${Math.max(lot.reserve + 10, Math.min(m.money, Math.round(lot.estimate * 2.5)))}" step="5" value="${Math.min(amount, Math.max(lot.reserve, m.money))}" aria-label="Your bid" data-range="${i}">
          <label>${esc(CW.currency.prefix)}<input type="number" min="${lot.reserve}" step="5" value="${amount}" data-amount="${i}" aria-label="Your bid"></label>${CW.currency.suffix ? `<span class="cur">${esc(CW.currency.suffix)}</span>` : ''}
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
    ...m.loans.map((l) => [`Loan: ${work(l.work).title.slice(0, 36)}`, l.fee, `back ${c.turnYears(l.back, st)[0]}`]),
    [ruleName('wardens'), -hung * c.unitMoney('exhibited', st), `${hung} hung × ${money(c.unitMoney('exhibited', st))}`],
    [ruleName('storeroom'), -m.store.length * c.unitMoney('stored', st), `${m.store.length} stored × ${money(c.unitMoney('stored', st))}`],
    [ruleName('fabric'), -wingUnits * c.unitMoney('wing', st), `${m.wings} wing${m.wings > 1 ? 's' : ''}: ${Array.from({ length: m.wings }, (_, k) => money((k + 1) * c.unitMoney('wing', st))).join(' + ')}`],
    [ruleName('crew'), -m.expeditions.length * c.unitMoney('expedition', st), `${m.expeditions.length} away × ${money(c.unitMoney('expedition', st))}`],
    ...(c.long ? c.bills(st, SEAT).map((l) => [l.label, l.amount, l.note || '']) : []),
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
        ${c.long ? `<p>The age, ${esc(c.era(st).name)}: tourism ×${c.era(st).tourism}, the art market ×${c.era(st).prices}; a sale costs ${CW.sale.rep + c.era(st).deaccession} reputation. Condition ${m.condition}: visitors ×${(0.5 + m.condition / 200).toFixed(2)}.${m.crowd > 1 ? ` The rooms are crowded (${m.crowd.toFixed(1)}× what they hold well): the building wears.` : ''}</p>` : ''}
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
  if (k.id === 'era-begins' && c.long) return eraCardHTML(k, { fresh });
  const t = c.cardText(st, k);
  const works = k.vars?.works || (k.vars?.work ? [k.vars.work] : []);
  const src = c.long ? c.texts.sources?.[k.id] : null;
  return `<article class="tcard ${fresh ? 'fresh' : ''} ${k.seat !== null && k.seat !== undefined && k.seat !== SEAT ? 'other' : ''}">
    <p class="when">${yearsOf(k.turn)}</p><h4>${esc(t.title)}</h4><p>${esc(t.text)}</p>${src && !k.fiction ? `<p class="src"><a href="${esc(src)}" target="_blank" rel="noopener">Source ↗</a></p>` : ''}${k.vars?.url ? `<p class="src"><a href="${esc(k.vars.url)}" target="_blank" rel="noopener">The claim's source ↗</a></p>` : ''}
    ${works.length ? `<div class="thumbs">${works.slice(0, 5).map((id) => `<button type="button" data-open="${id}" title="${esc(work(id).title)}"><img src="${esc(P.img(work(id)))}" alt=""></button>`).join('')}</div>` : ''}
  </article>`;
}

function questionHTML(q) {
  // The question's words are its event's card (the card it raises, which may be shared by several events).
  const raised = c.context.eventByName.get(q.event)?.effects.find((x) => x.t === 'raise')?.id;
  const tid = c.texts.events[q.event] ? q.event : raised && c.texts.events[raised] ? raised : null;
  const ev = tid ? c.cardText(st, { id: tid, turn: q.turn, seat: q.seat, vars: q.vars, fiction: st.timeline === 'random' }) : { title: q.kind, text: '' };
  const kind = { request: 'A request for return', spoils: 'An offer of spoils', sale: 'A dealer\'s offer', claim: 'A claim', evacuate: 'War', exhibition: 'An exhibition', sponsor: 'A sponsor', protest: 'A protest', crowds: 'The crowds', display: 'The displays', conservators: 'A call for help', security: 'Security', 'open-access': 'Open access', 'digital-offer': 'An offer' }[q.kind] || 'A question';
  return `<article class="question" data-q="${q.id}">
    <p class="eyebrow">${kind}</p><h4>${esc(ev.title)}</h4><p>${esc(ev.text)}</p>
    <div class="thumbs">${q.works.map((id) => `<button type="button" data-open="${id}" title="${esc(work(id).title)}"><img src="${esc(P.img(work(id)))}" alt=""><span>${esc(work(id).title.slice(0, 40))}</span></button>`).join('')}</div>
    ${q.works.length ? `<p class="hint">Worth about ${money(q.value)} on the market.${q.kind === 'request' ? ` Returning it: reputation +${CW.economy.return_rep}. Keeping it: reputation falls now, and the question will be asked again in public.` : ''}${q.kind === 'claim' ? ` ${claimHint(q)}` : ''}</p>` : questionHint(q)}
    ${q.vars?.url ? `<p class="src"><a href="${esc(q.vars.url)}" target="_blank" rel="noopener">The claim's source ↗</a></p>` : ''}
    ${atFair() ? '<p class="fair-banner">Answer after the dealers\' fair.</p>' : ''}
    <div class="choices">${q.choices.map((ch) => `<button class="btn small ${ch.default ? '' : 'primary'}" type="button" data-choice="${ch.name}" ${ch.ok && !atFair() ? '' : 'disabled'}>${esc(ch.label)}${ch.price ? ` · ${money(ch.price)}` : ''}${ch.default ? '<small>if you say nothing</small>' : ''}</button>`).join('')}</div>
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
    // The long campaign shows the next few years' history only, and after the present, nothing.
    const shown = c.long ? next.filter((e) => e.year < st.year + 30).slice(0, 12) : next;
    future = shown.length ? `<section class="t-future"><h3><span>To come</span></h3><ul>${shown.map((e) => `<li><b>${e.year}</b> ${esc(c.texts.events[e.effects.find((x) => x.t === 'raise').id].title)}</li>`).join('')}</ul>${c.long && next.length > shown.length ? '<p class="hint">And more, further off.</p>' : ''}</section>`
      : c.long && st.year >= CW.present - 3 ? '<section class="t-future"><p class="hint">After the present, history is unwritten: the issues of the age come by chance.</p></section>' : '';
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
  const eraCard = c.long && !opts.before ? fresh.find((k) => k.id === 'era-begins') : null;
  const fairLine = atFair() ? `<p class="fair-banner">The dealers' fair opens the turn: ${st.fair.picks} picks from the dealer's offer, at the bottom of the museum's page. Take a work, or nothing; then the rest of the turn.</p>` : '';
  const summary = opts.first && c.long
    ? `<p class="lead">${esc(longOpening(m))}</p>${eraCardHTML({ id: 'era-begins', turn: st.turn, vars: { era: c.era(st).id } }, { fresh: true, first: true })}${fairLine}`
    : opts.first
    ? `<p class="lead">A hundred years to make a museum. ${m.store.length} works wait in the storeroom: hang them on the plan. The auction, the map and the ledger are in the tabs above.</p>${fairLine}`
    : book && opts.ended ? `<p class="lead">In ${opts.ended}: ${num(book.visitors)} visitors, quality ${book.quality}; the books closed at ${money(book.money)} (${book.items.reduce((a, x) => a + x.amount, 0) >= 0 ? '+' : '−'}${money(Math.abs(book.items.reduce((a, x) => a + x.amount, 0)))}), reputation ${book.reputation}.${book.unpaid ? ` <span class="bad">${money(book.unpaid)} of bills unpaid.</span>` : ''}</p>` : '';
  $('c-news-list').innerHTML = `${summary}${eraCard ? cardHTML(eraCard, { fresh: true }) : ''}${opts.first ? '' : fairLine}
    ${opts.before ? '<p class="lead">Questions are waiting. Answer them, or end the turn and let the answers marked "if you say nothing" stand.</p>' : ''}
    ${qs.map(questionHTML).join('')}
    ${!opts.before ? fresh.filter((k) => k !== eraCard).map((k) => cardHTML(k, { fresh: true })).join('') : ''}
    ${!opts.before && !fresh.length && !qs.length ? '<p class="hint">A quiet turn.</p>' : ''}`;
  bindCards($('c-news-list'));
  const ok = $('c-news-ok');
  ok.textContent = opts.before ? (qs.length ? 'End the turn anyway' : 'End the turn') : atFair() ? 'To the fair' : 'To work';
  ok.onclick = opts.before ? () => { $('c-news').close(); endTurn(true); } : () => $('c-news').close();
  if (!opts.before) ui.seen = st.cards.length;
  if (local) local.seen[SEAT] = ui.seen;
  render();
}

// ------------------------------------------------------------------------------------- the end

function showEnd() {
  eraLook(c.long ? c.era(st) : null);
  P.show('c-end');
  $('c-end-eyebrow').textContent = c.long ? `Anno ${roman(st.year)} · the museum retires` : 'Anno MDCCCL · the century judged';
  $('c-again-btn').textContent = c.long ? 'Another museum' : 'Another century';
  $('c-record').innerHTML = c.long ? recordHTML() : '';
  $('c-again-btn').hidden = !!online;
  // In a Discord call the game's end has the call's own choices above (js/activity.js): this one is the title page's.
  $('c-title-btn').textContent = online && !online.local && !document.body.classList.contains('is-activity') ? 'Leave the room' : 'The title page';
  const f = st.final;
  // At one table, the verdict is the best curator's; their museums all follow.
  const mine = online && online.local ? f.find((r) => r.seat < online.table.size) : f.find((r) => r.seat === SEAT);
  if (online && online.local) SEAT = mine.seat;
  $('c-end-title').textContent = mine.rank || 'A museum';
  $('c-end-sub').textContent = `${mine.name}, ${['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'][mine.place - 1] || `${mine.place}th`} of ${f.length}${c.long ? ` in ${lowerFirst(c.era(st).name)}` : ''}, with a standing of ${num(mine.standing)}.`;
  $('c-epilogue').innerHTML = c.epilogue(st, SEAT).map((x) => `<p>${esc(x.text)}</p>`).join('');
  const parts = (r) => r.parts;
  $('c-standings').innerHTML = `<table><thead><tr><th>Museum</th><th>Quality</th><th><span class="long">Visitors</span><span class="short">Visit.</span></th><th><span class="long">Reputation</span><span class="short">Rep.</span></th><th>Breadth</th><th>Money</th><th>Standing</th></tr></thead><tbody>
    ${f.map((r, k) => `<tr class="${k === 0 ? 'first' : ''} ${r.seat === SEAT ? 'mine' : ''}"><td>${esc(r.name)}${online && r.seat < online.table.size && online.table.names[r.seat] ? ` <small>${esc(online.nameOf(r.seat))}</small>` : ''}</td><td>${num(parts(r).quality)}</td><td title="${num(r.visitors)} visitors">${num(parts(r).visitors)}</td><td title="reputation ${r.reputation}">${num(parts(r).reputation)}</td><td title="${r.cultures} cultures, ${r.kinds} kinds">${num(parts(r).breadth)}</td><td title="${money(r.money)}">${num(parts(r).money)}</td><td class="total">${num(r.standing)}</td></tr>`).join('')}
  </tbody></table>
  <p class="hint">Standing = quality + visitors × ${CW.final.visitors}${c.long ? ` (the age's${CW.record.online ? `, and its online visitors × ${CW.record.online}` : ''})` : ''} + reputation × ${CW.final.reputation} + (cultures + kinds held) × ${CW.final.breadth} + money × ${CW.final.money}. You welcomed ${num(mine.visitors)} visitors ${c.long ? 'in this age' : 'in a century'}; you hold ${mine.works} works from ${mine.cultures} cultures${mine.spoils ? `, ${mine.spoils} of them spoils` : ''}.</p>`;
  const gal = $('c-end-museum');
  gal.innerHTML = `<section class="gallery"><h2>The museum in ${st.year}</h2><div class="plan-wrap"><div class="plan" id="c-end-plan"></div></div></section>`;
  renderPlan($('c-end-plan'), { interactive: false });
  // Online: the other curators' museums too.
  if (online) {
    for (let s = 0; s < online.table.size; s++) {
      if (s === SEAT) continue;
      const sec = el('section', { class: 'gallery' });
      sec.style.setProperty('--c', online.cabinet(s).colour);
      const h = el('h2', {}, online.crest(s), ` ${st.museums[s].name} in ${st.year}`);
      const wrap = el('div', { class: 'plan-wrap' });
      const plan = el('div', { class: 'plan' });
      wrap.append(plan);
      sec.append(h, el('p', { class: 'gal-sub' }, `${online.nameOf(s) !== st.museums[s].name ? `${online.nameOf(s)} · ` : ''}${online.who(s)}`), wrap);
      gal.append(sec);
      renderPlan(plan, { interactive: false, museum: st.museums[s], seat: s });
    }
  }
}

// ------------------------------------------------------------------------------------- the long campaign

const lowerFirst = (t) => t.charAt(0).toLowerCase() + t.slice(1);

/** What each start brings, on the title page. */
const START_NOTES = {
  1750: 'The whole story: a cabinet of curiosities in 1750, the century of revolutions, then the great museums, the wars, the public museum, the blockbuster, repatriation and open access, and the years after.',
  1850: 'From 1850: a museum of two wings, its collection bought, given and brought back from abroad over the century before; the world\'s fairs, photography, the colonial market.',
  1914: 'From 1914: a great museum on the eve of war, three wings and a hundred and fifty years of acquisitions. The first question is whether to evacuate.',
  1945: 'From 1945: a national museum reopening after the war; the state pays, claims for looted art begin, provenance starts to matter.',
  1975: 'From 1975: four wings, climate control, a storeroom full; touring exhibitions, sponsors, the shop, and the UNESCO rule on what you buy.',
  2020: 'Today, from 2020: a museum of the present, partly digitised, with claims at the door; after 2026, the future, by chance.',
};

/** A provenance's words (the engine's, long.js), as the cards say them; the first questionable one is the work's mark. */
const PROV_LABEL = {
  spoils: 'Taken as spoils', colonial: 'A colonial-era acquisition', looted: 'Looted in a war', gaps: 'Gaps in its papers (bought under the UNESCO rule)', claimed: 'A real-world claim', contested: 'Contested: kept after a claim',
  custody: 'Held in joint custody', clean: 'Clean provenance', bought: 'Bought', gift: 'A gift or bequest', founding: 'The founding collection', excavated: 'Excavated with permission', partnership: 'A partnership', borrowed: 'On loan to the museum', commissioned: 'Commissioned',
};
const QUESTIONED = ['spoils', 'colonial', 'looted', 'gaps', 'claimed', 'contested'];

const provWords = (seat, id) => (c.long && st.museums[seat].prov[id] ? c.provenance(st, seat, id) : []);
/** Whether a work's provenance is questioned: spoils, contested (and in the long campaign, colonial, looted, gaps, claimed). */
function questioned(seat, id) {
  const pv = st.museums[seat].prov[id];
  if (!pv) return false;
  if (!c.long) return pv.how === 'spoils' || pv.contested;
  return provWords(seat, id).some((w) => QUESTIONED.includes(w));
}
/** A work's provenance in a few words, for its card in the storeroom. */
function provShort(seat, id) {
  const pv = st.museums[seat].prov[id];
  if (pv && pv.how === 'excavated' && isFind(work(id))) return say('badge', P.finds?.lang || 'en');
  if (!c.long || !pv) return provName(pv?.how);
  const ws = provWords(seat, id);
  const q = QUESTIONED.find((w) => ws.includes(w));
  if (pv.borrowed) return pv.borrowed.lentBack ? 'Lent back' : 'On loan to us';
  if (ws.includes('custody')) return 'Joint custody';
  return q ? PROV_LABEL[q].replace(/ \(.*\)$/, '') : provName(pv.how);
}
/** Whether a work may be returned of the museum's own accord (its provenance questioned, and it the museum's to give). */
function canReturn(id) {
  const pv = me().prov[id];
  return !!pv && !pv.borrowed && !pv.custody && questioned(SEAT, id);
}

/** A work's long-campaign facts on its card: provenance in the game, the data's provenance and claim, its care, its image's rights. */
function longWorkHTML(id, seat) {
  const w = work(id);
  const pv = st.museums[seat].prov[id];
  const ws = pv ? provWords(seat, id) : [];
  const P0 = w.provenance || {};
  const text = P0.text ? (P0.text.length > 420 ? `${P0.text.slice(0, 400).replace(/\s+\S*$/, '')}…` : P0.text) : '';
  const flags = (P0.flags || []).map((f) => ({ 'colonial-era-acquisition': 'acquired in the colonial era', 'wartime-displacement': 'displaced in wartime', excavated: 'excavated', restituted: 'restituted', 'unknown-gaps': 'gaps in its history' })[f] || f);
  const care = c.care(id);
  const m = st.museums[seat];
  return `${pv ? `<p class="prov-words"><span>Its papers</span> ${ws.map((x) => `<b class="pw ${QUESTIONED.includes(x) ? 'bad' : x === 'clean' ? 'good' : ''}">${esc(PROV_LABEL[x] || x)}</b>`).join(' ')}</p>` : ''}
    <p class="prov-real"><span>As the source records it</span> ${text ? `${esc(text)} <small>(${esc(P0.from || 'its source')})</small>` : 'No provenance beyond its museum\'s credit line.'}${flags.length ? ` <small class="flags">The source notes: ${esc(flags.join(', '))}.</small>` : ''}</p>
    ${P0.claim ? `<p class="prov-claim"><span>A claim</span> ${esc(P0.claim.text)} ${P0.claim.url ? `<a href="${esc(P0.claim.url)}" target="_blank" rel="noopener">Source ↗</a>` : ''}</p>` : ''}
    <p><span>Care</span> a need of ${care.toFixed(1)} (its material and age): ${money(care * CW.care.cost * c.era(st).care * (m.climate ? CW.care.climate : 1))} a turn on the walls now${m.digital?.[id] ? '; digitised' : ''}${w.image ? '' : '; in copyright: its image cannot be released'}</p>`;
}

/** A lot's provenance, at the auction: documented, or with gaps (a risk under the UNESCO rule), looted. */
function lotProvenance(id) {
  const looted = st.looted?.[id];
  const risk = c.unescoRisk(st, id);
  const doc = c.documented(id);
  return `<dt>Papers</dt><dd class="${looted || risk ? 'bad' : ''}">${looted ? 'they stop in the war years: looted' : doc ? 'a documented provenance' : risk ? 'gaps, under the UNESCO rule: a claim may follow' : 'a credit line, no more'}</dd>`;
}

/** The institution: the age, the building's condition and crowds, the grants and sponsors, the projects of the age. */
function institutionHTML() {
  const m = me();
  const era = c.era(st);
  const cap = c.capacity(st, SEAT);
  const q = c.quality(st, SEAT);
  const on = c.online(st, SEAT);
  const incomes = c.bills(st, SEAT).filter((l) => l.amount > 0);
  const names = c.texts.projects || {};
  const projects = c.projects(st, SEAT).filter((p) => p.done || p.ok || !/^not yet/.test(p.why || '')).map((p) => {
    const n = names[p.id] || { name: p.id, text: '' };
    const state = p.id === 'timed' ? (m.timed ? 'on' : 'off') : p.done ? (p.id === 'tour' ? 'on tour' : 'done') : '';
    const label = p.id === 'timed' ? (m.timed ? 'Lift the cap' : 'Cap the crowds') : p.id === 'tour' ? `Send ${p.works?.length || 0} works · ${money(p.fee || 0)} a turn` : p.cost ? `${n.name} · ${money(p.cost)}` : n.name;
    const tour = p.id === 'tour' && p.works?.length && !p.done ? `<small class="tour-works">${p.works.slice(0, 6).map((x) => esc(work(x).title.slice(0, 28))).join(' · ')}</small>` : '';
    return `<li class="project ${state ? 'is-done' : ''}"><b>${esc(n.name)}</b>${state ? ` <span class="state">${state}</span>` : ''}<p>${esc(n.text)}</p>${tour}
      ${(!p.done || p.id === 'timed') ? `<button class="btn small" type="button" data-project="${p.id}" ${p.ok ? '' : 'disabled'}>${esc(p.ok ? label : p.why)}</button>` : ''}</li>`;
  }).join('');
  return `<section class="panel institution"><h3>The institution</h3>
    <p class="era-line"><b>${esc(era.name)}</b>${esc(era.text)}</p>
    <div class="gauge"><span>Condition</span><i style="--v:${m.condition}%" class="${m.condition < 60 ? 'low' : ''}"></i><b>${m.condition}</b></div>
    <div class="gauge"><span>Crowds</span><i style="--v:${Math.min(100, (q.visitors / cap) * 66)}%" class="${q.visitors > cap ? 'low' : ''}"></i><b>${num(q.visitors)} / ${num(cap)}</b></div>
    <p class="hint">${q.visitors > cap ? 'More visitors than the hung places hold well: the building wears, and conservation costs more. More places, climate control or timed tickets help.' : 'The hung places hold this many visitors well.'}${on.digitised ? ` Online: ${num(on.visitors)} visitors a turn, ${on.digitised} works digitised${on.released ? `, ${on.released} released` : ''}${on.inCopyright ? ` (${on.inCopyright} in copyright, not releasable)` : ''}.` : ''}</p>
    ${incomes.length ? `<table class="accounts">${incomes.map((l) => `<tr><td>${esc(l.label)}</td><td class="in">+${money(l.amount)}</td></tr>`).join('')}</table>` : ''}
    ${projects ? `<ul class="projects">${projects}</ul>` : ''}
  </section>`;
}

function bindInstitution(root) {
  root.querySelectorAll('[data-project]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.project;
    const t = c.project(st, SEAT, id);
    if (t.cost && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = `Fund it: ${money(t.cost)} of your ${money(me().money)}`; return; }
    fund(id);
  }));
}

/** Funds a project of the age. */
function fund(id) {
  const name = c.texts.projects?.[id]?.name || id;
  if (act({ type: 'project', id })) P.toast(id === 'timed' ? (me().timed ? 'Timed tickets: no more visitors than the rooms hold well.' : 'The cap is lifted.') : id === 'tour' ? 'The exhibition sets out on its tour.' : `${name}: done.`, 2600);
}

/** The curators retire the museum: the campaign ends, its record final. */
function retire() {
  if (!c.long || st.over) return;
  if (!act({ type: 'retire' })) return;
  if (online && online.local) { writeTableSave(); if (local.t.over) { st = local.t.st; showEnd(); } return; }
  if (!online) { writeSave(); showEnd(); }
}

/** What answering a claim does. */
function claimHint() {
  return `Return it: reputation +${CW.economy.return_rep} or more, and goodwill (partners lend you works, and partnerships cost less). Return it and borrow it back: it stays on your walls for a while, then goes. Share its custody: it stays, at a cost, and the question is settled. Keep it: reputation falls now; a contested work on the walls keeps visitors away, and the debate goes on.`;
}

/** What a question without works is about (war, exhibitions, sponsors...). */
function questionHint(q) {
  const m = st.museums[q.seat];
  const hung = m.cells.filter(Boolean).length;
  const t = {
    evacuate: `Evacuating packs ${hung} works and empties the galleries for two turns, at a cost for each work; visitors fall to a quarter. Open, the museum may be bombed where the war is fought, and its works seized.`,
    exhibition: 'Hosting it costs money and needs climate control (the lenders insist); the crowds are larger for a turn.',
    sponsor: 'A sponsor pays every turn; its name may draw protests in years to come.',
    protest: 'Ending the sponsorship loses its money and mends the museum\'s name; keeping it costs reputation.',
    crowds: 'Timed tickets cap the visitors at what the rooms hold well: fewer tickets, a building that rests.',
    display: 'Rewriting the displays costs money and earns reputation; the public\'s taste for the world\'s art grows.',
    conservators: 'Sending them costs money and earns reputation and goodwill.',
    security: 'An audit costs money, mends the building and the museum\'s name.',
    'open-access': 'Releasing the images of the works in the public domain earns reputation and three times the online visitors.',
    'digital-offer': 'The collection digitised for nothing, its images another\'s: a little reputation lost.',
  }[q.kind];
  return t ? `<p class="hint">${esc(t)}</p>` : '';
}

/** An era's card: its name, what it holds, and the standing in the age that ended. */
function eraCardHTML(k, { fresh = false, first = false } = {}) {
  const era = CW.eras.find((e) => e.id === k.vars?.era) || c.era(st);
  const rules = [
    era.spoils ? 'spoils may still be taken' : 'no more spoils',
    era.unesco ? 'the UNESCO rule: buy without papers, and claims follow' : null,
    era.climate ? 'climate control' : null, era.tour ? 'touring exhibitions' : null, era.shop ? 'the museum shop' : null,
    era.digital ? 'digitisation' : null, era.open ? 'open access' : null, era.timed ? 'timed tickets' : null,
    era.grant ? `a public grant of about ${money(era.grant)} a turn` : null, era.sponsor ? 'sponsors' : null,
    `tourism ×${era.tourism}`, `the art market ×${era.prices}`,
  ].filter(Boolean);
  const last = !first && st.eraStand?.length ? st.eraStand[st.eraStand.length - 1] : null;
  const row = last ? last.rows.find((r) => r.seat === SEAT) : null;
  const prevEra = last ? CW.eras.find((e) => e.id === last.era) : null;
  return `<article class="tcard era-card ${fresh ? 'fresh' : ''}" data-era="${esc(era.style)}">
    <p class="when">${first ? 'Founded' : `From ${yearsOf(k.turn).slice(0, 4)}`}</p><h4>${esc(era.name)}</h4><p>${esc(era.text)}</p>
    <p class="era-rules">${esc(rules.join(' · '))}</p>
    ${row ? `<p class="era-verdict">In ${esc(lowerFirst(prevEra.name))}, ${esc(me().name)} stood <b>${['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'][row.place - 1] || `${row.place}th`} of ${last.rows.length}</b>, with a standing of ${num(row.standing)}.</p>` : ''}
  </article>`;
}

/** The first news of a long campaign: the year it starts in, and what it brings. */
function longOpening(m) {
  const s0 = CW.starts.find((x) => x.id === st.setup.start) || CW.starts[0];
  return `${s0 ? s0.text : ''} ${m.cells.filter(Boolean).length ? `${m.cells.filter(Boolean).length} works are hung` : ''}${m.store.length ? `${m.cells.filter(Boolean).length ? ', ' : ''}${m.store.length} wait in the storeroom: hang them on the plan` : ''}. The campaign has no last turn: retire the museum from the menu when you choose.`;
}

/** The lifetime record, at the end: the eras and the museum's place in each, its best decade, peaks, firsts. */
function recordHTML() {
  const R = c.record(st, SEAT);
  const ord = (n) => ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'][n - 1] || `${n}th`;
  const firsts = R.firsts.map((f) => `<li><b>${f.year}</b> ${esc(c.texts.firsts?.[f.key] || f.key)}</li>`).join('');
  return `<section class="record">
    <h2>The record of ${esc(me().name)}, ${R.founded} to ${st.year}</h2>
    <div class="record-facts">
      <div><span>Visitors</span><b>${num(R.visitors)}</b>${R.online ? `<small>and ${num(R.online)} online</small>` : ''}</div>
      ${R.bestDecade ? `<div><span>Its best decade</span><b>the ${R.bestDecade.decade}s</b><small>${num(R.bestDecade.visitors)} visitors</small></div>` : ''}
      ${R.peak ? `<div><span>Its finest hour</span><b>quality ${R.peak.quality}</b><small>in ${R.peak.year}</small></div>` : ''}
      ${R.repPeak ? `<div><span>Its best name</span><b>reputation ${R.repPeak.value}</b><small>in ${R.repPeak.year}</small></div>` : ''}
      <div><span>Claims</span><b>${R.claims}</b><small>${R.returned} work${R.returned === 1 ? '' : 's'} returned</small></div>
      ${R.destroyed ? `<div><span>Lost in war</span><b>${R.destroyed}</b><small>works destroyed</small></div>` : ''}
    </div>
    ${R.eras.length ? `<table class="era-table"><thead><tr><th>The age</th><th>Years</th><th>Place</th><th>Standing</th></tr></thead><tbody>${R.eras.map((e) => { const era = CW.eras.find((x) => x.id === e.era); return `<tr class="${e.place === 1 ? 'first' : ''}"><td>${esc(era ? era.name : e.era)}</td><td>${e.from}–${e.to}</td><td>${e.place ? `${ord(e.place)} of ${e.of}` : '—'}</td><td>${e.standing === null ? '—' : num(e.standing)}</td></tr>`; }).join('')}</tbody></table>` : ''}
    ${firsts ? `<h3>Firsts</h3><ul class="firsts">${firsts}</ul>` : '<p class="hint">No firsts: other museums led the way.</p>'}
  </section>`;
}
