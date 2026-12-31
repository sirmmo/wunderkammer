// Playing together online, through the Lilienstern game server (js/net.js): the room (open one,
// or join one by its code or a `?join=CODE` link), the lobby (the cabinets, who sits where, the
// pace, the seed), and the game itself, which is OpenCurator's table
// (vendor/opencurator/src/table.js) run by every browser on the room's log.
//
// The quick game: one pick is one of the server's days. Each curator chooses a work from their
// hand and a place for it (`hang`); once the room has it, the page ends the day for them; when
// all have (or the clock runs out), the step hangs every pick at once and the hands pass. A pick
// the clock overtakes is made by the table (the best-scoring move); empty seats are computer
// curators (the simulator's strategies). The page (js/main.js) draws it all through `ctrl`.
// Two to twenty cabinets (js/cabinets.js). A curator the clock overtakes twice in a row is handed
// to the computer by the table, alike in every browser; their page then ends each pick for them, so
// the room does not wait, and asks for the seat back (`claim`) when they come back; picking again
// takes it back too, and the host can give it back from the menu (`wake`).
//
// The campaign: two to four curators' museums share the century with the computer's rivals. Each
// curator's commands (hang, bid, send an expedition...) go to the room and apply as they come; the
// page ends the turn for a curator when they say so; when all have (or the clock runs out), the step
// resolves the turn for everyone at once. A museum whose curator has left is played by the
// computer (the simulator's careful curator). The campaign's page (js/campaign.js) draws it.
// With the dealers' fair, each turn begins with the fair, one pick a day as in the quick game:
// each curator sends the work they take, and where (`hang` with the fair's pick number as `turn`),
// or a pass; the page ends the day for them once the room has it, and the step makes every pick.
//
// After every step each browser sends the server a fingerprint of its game; if they differ, the
// server has everyone replay the log.
import { createTable, createCampaignTable, follow, cleanName, roomCommand } from '../vendor/opencurator/src/table.js';
import * as Net from './net.js';
import { el, roman } from './util.js';
import { CABINETS, crest, MAX_ONLINE, BIG_TABLE } from './cabinets.js';
import { paceAdvice, seatsWord } from './table-ui.js';

export { CABINETS, crest };

const $ = (id) => document.getElementById(id);
const NAME = 'wunderkammer.name';

/** How the computer's curators play (the simulator's strategies). */
export const STYLES = [
  ['planner', 'Masters', 'plans rooms and goals'],
  ['goals', 'Collectors', 'chases the goal cards'],
  ['greedy', 'Magpies', 'takes what scores now'],
  ['random', 'Novices', 'hangs as it comes'],
];
const styleName = (s) => (STYLES.find((x) => x[0] === s) || STYLES[0])[1];
/** What the dialog is set to open: 'quick' (the draft), 'campaign' or 'long' (the long campaign). */
const dialogKind = () => { const v = document.querySelector('input[name=o-kind]:checked')?.value; return v === 'campaign' || v === 'long' ? v : 'quick'; };
const isCampaign = (kind) => kind === 'campaign' || kind === 'long';

/** The files the rules come from: every browser in a room must have the same. */
const RULE_FILES = [
  ...['engine', 'game', 'rules', 'rng', 'glassbox', 'toml', 'params', 'simulate', 'table', 'campaign', 'campaign-game', 'script', 'simulate-campaign', 'long'].map((f) => `vendor/opencurator/src/${f}.js`),
  ...['game.toml', 'params.toml', 'taste.gbx', 'campaign.toml', 'campaign.gbx', 'history.cur', 'museum.cur'].map((f) => `game/${f}`),
  'data/artworks.json',
];
/** And the long campaign's, for a room that plays it. */
const LONG_FILES = [
  ...['long.toml', 'long-campaign.toml', 'long.gbx', 'history-modern.cur', 'museum-long.cur', 'future.cur', 'campaign.json', 'long.json'].map((f) => `game/${f}`),
  'data/artworks-long.json',
];
const longVersion = () => Net.rulesVersion([...RULE_FILES, ...LONG_FILES].map((f) => new URL(`../${f}`, import.meta.url).href)).catch(() => '');
const ORD_RIVALS = ['None: only the curators', 'One: Dresden', 'Two: Dresden and the Hermitage', 'The century\'s three: Dresden, the Hermitage, the Vatican', 'Four: and the Smithsonian (1846)', 'Five: and the Met (1870)', 'Six: and Tokyo (1872)', 'All seven: and the Louvre Abu Dhabi (2017)'];


export function initOnline(page) {
  let net = null;
  let inbox = Promise.resolve();
  // Inside a Discord Activity (js/activity.js): the call's room instead of codes and links, the
  // curator's name from Discord, the call's faces on the cabinets. Null everywhere else.
  let act = null;

  const myName = () => { if (act) return cleanName(act.name()); try { return cleanName(localStorage.getItem(NAME)) || ''; } catch { return ''; } };
  const keepName = (n) => { try { localStorage.setItem(NAME, cleanName(n)); } catch { /* private window */ } };
  const send = (msg) => !!net && !!net.conn && net.conn.send(msg);
  const hello = () => send({ t: 'hello', game: Net.GAME_ID, code: net.code, token: net.token, have: net.started ? net.log.length : 0 });

  // ----------------------------------------------------------------------------------- the dialog

  /** The dialog: the draft or the campaign, each with its own settings; `kind` chooses one, else the title page's mode does. */
  function openDialog(kind = null) {
    const mode = document.querySelector('input[name=mode]:checked')?.value;
    const k = ['campaign', 'quick', 'long'].includes(kind) ? kind : mode === 'campaign' || mode === 'long' ? mode : 'quick';
    document.querySelector(`input[name=o-kind][value=${k}]`).checked = true;
    $('o-name').value = myName();
    $('o-seed').value = '';
    syncKind();
    $('o-error').textContent = '';
    const code = new URLSearchParams(location.search).get('join');
    if (code) $('o-code').value = code;
    // In a Discord call the room is the call's: no code to join, the name is the one Discord shows.
    const joinHalf = document.querySelector('#o-setup .o-half:last-child');
    if (joinHalf) joinHalf.hidden = !!act;
    document.querySelector('#o-setup .o-name').hidden = !!act;
    document.querySelector('#o-setup .eyebrow').textContent = act ? 'For everyone in this call' : 'Each on their own device';
    $('o-title').textContent = act ? 'Set the table' : 'Play online';
    if (act) {
      const n = act.people();
      $('o-seats').value = String(Math.max(2, Math.min(MAX_ONLINE, Math.max(n, 2))));
      const c = document.querySelector(`input[name=o-cseats][value="${Math.max(2, Math.min(4, n))}"]`);
      if (c) c.checked = true;
      syncSeats();
    }
    $('o-setup').showModal();
  }

  /** Shows the settings of the kind chosen in the dialog. */
  function syncKind() {
    const kind = dialogKind();
    const camp = isCampaign(kind);
    for (const e of document.querySelectorAll('#o-setup .o-quick')) e.hidden = camp;
    for (const e of document.querySelectorAll('#o-setup .o-camp')) e.hidden = !camp;
    for (const e of document.querySelectorAll('#o-setup .o-long')) e.hidden = kind !== 'long';
    // The rivals: the century's three, or the long campaign's seven (each from its year).
    const sel = $('o-rivals');
    const n = kind === 'long' ? 7 : 3;
    if (sel.options.length !== n + 1) {
      const labels = kind === 'long' ? ORD_RIVALS : ['None: only the curators', 'One: Dresden', 'Two: Dresden and the Hermitage', 'All three: Dresden, the Hermitage, the Vatican'];
      sel.replaceChildren(...labels.map((t, i) => el('option', { value: i, selected: i === n }, t)).reverse());
    }
    const seed = $('o-seed').value;
    if (!seed || /^(museum|cabinet)-\d{4}$/.test(seed)) $('o-seed').value = `${camp ? 'museum' : 'cabinet'}-${Math.floor(1000 + Math.random() * 9000)}`;
    $('o-host').textContent = kind === 'long' ? 'Open a room for the long campaign' : camp ? 'Open a room for the campaign' : 'Open a room for the draft';
  }

  // ----------------------------------------------------------------------------------- the cabinets, 2 to 20

  /** The quick game's cabinets, as the dialog's stepper says. */
  const quickSeats = () => Math.max(2, Math.min(MAX_ONLINE, Number($('o-seats').value) || 4));
  /** Shows the number of cabinets; above six, a minute a pick instead of no limit, and a word if there is none. */
  function syncSeats(changed = false) {
    const n = quickSeats();
    $('o-seats-n').textContent = String(n);
    $('o-seats-word').textContent = seatsWord(n);
    $('o-seats-less').disabled = n <= 2;
    $('o-seats-more').disabled = n >= MAX_ONLINE;
    if (changed && n > BIG_TABLE && $('o-pace').value === 'wait') $('o-pace').value = 'limit-60';
    const note = $('o-pace-note');
    note.hidden = !(dialogKind() === 'quick' && n > BIG_TABLE && $('o-pace').value === 'wait');
    note.textContent = 'With no limit, every pick waits for the slowest of the curators. A minute a pick is better at a big table; a curator who misses two picks in a row is handed to the computer until they come back.';
  }
  function stepSeats(d) { $('o-seats').value = String(Math.max(2, Math.min(MAX_ONLINE, quickSeats() + d))); syncSeats(true); }

  function readName() {
    if (act) return myName() || 'Curator';
    const n = cleanName($('o-name').value);
    if (!n) { $('o-error').textContent = 'Sign your name first: the others will see it.'; $('o-name').focus(); return null; }
    keepName(n);
    return n;
  }

  // ----------------------------------------------------------------------------------- the line

  function drop() {
    if (net) { const old = net; net = null; old.conn?.close(); }
    clearTimeout(clock);
  }

  async function netStart(code, long = false) {
    drop();
    const n = { token: act?.token() || Net.token(), code, owner: false, faction: null, log: [], started: false, away: new Set(), ready: new Set(), readySent: false, pending: null, deadline: null, paused: false, table: null, ctrl: null, signed: false, fps: [] };
    net = n;
    // A long campaign's room checks the long campaign's files too.
    n.version = await (long ? longVersion() : Net.rulesVersion(RULE_FILES.map((f) => new URL(`../${f}`, import.meta.url).href)).catch(() => ''));
    n.long = long;
    try {
      n.conn = await Net.connect((msg) => {
        inbox = inbox.then(() => (net === n ? serverMessage(msg) : null)).catch((e) => {
          console.error(e);
          if (net === n) { page.toast(`${e.message}: asking the room for the game again…`, 6000); setTimeout(() => send({ t: 'resync' }), 2500); }
        });
      }, (s) => {
        if (net !== n) return;
        if (s === 'lost') { if (n.started) page.toast('Lost the line to the room: trying again…', 4000); } else {
          if (n.started) page.toast('Connected again.');
          n.readySent = false;
          hello();
        }
      });
    } catch {
      if (net === n) net = null;
      throw new Error('The game server cannot be reached, so online play is not available here. You can still play together on this device.');
    }
  }

  async function host() {
    const name = readName();
    if (!name) return;
    const kind = dialogKind();
    const camp = isCampaign(kind);
    const seats = camp ? Number(document.querySelector('input[name=o-cseats]:checked').value) : quickSeats();
    const seed = $('o-seed').value.trim() || `${camp ? 'museum' : 'cabinet'}-${Math.floor(1000 + Math.random() * 9000)}`;
    const params = camp
      ? { v: 1, kind, seed, seats, rivals: Number($('o-rivals').value), timeline: $('o-timeline').value, fair: $('o-fair').checked, host: name, ...(kind === 'long' ? { start: $('o-start').value } : {}) }
      : { v: 1, kind: 'quick', seed, seats, computer: $('o-style').value, host: name };
    $('o-host').disabled = true;
    $('o-error').textContent = kind === 'long' ? 'Unpacking the long campaign, and opening a room…' : 'Opening a room…';
    try {
      if (kind === 'long') await page.longEngine();
      await netStart(null, kind === 'long');
      net.owner = true;
      send({
        t: 'create', game: Net.GAME_ID, token: net.token, version: net.version, pace: camp ? $('o-tpace').value : $('o-pace').value, seat: 0,
        params,
        seed: Net.hashSeed(seed),
        families: CABINETS.slice(0, seats).map((c, i) => ({ i, name: c.name, color: c.colour })),
      });
    } catch (e) {
      $('o-error').textContent = e.message;
    } finally {
      $('o-host').disabled = false;
    }
  }

  async function join(text, direct = false) {
    const code = Net.cleanCode(text);
    if (!direct && !readName()) return;
    if (!code) { $('o-error').textContent = 'Type the room\'s code.'; return; }
    if (direct) lobbyMessage(code, 'Joining the room…');
    else $('o-error').textContent = 'Joining…';
    try {
      await netStart(code);
      hello();
    } catch (e) {
      netError(e.message);
    }
  }

  function netError(msg) {
    // The call's room is gone (Lilienstern closes rooms idle for hours): the call sets a new table.
    if (act && /^No room with that code/.test(msg)) { const code = net?.code; drop(); act.roomGone(code); return; }
    if ($('o-setup').open) { $('o-error').textContent = msg; return; }
    lobbyMessage(net?.code || '', msg, true);
  }

  function lobbyMessage(code, text, bad = false) {
    $('lobby-box').replaceChildren(
      el('p', { class: 'eyebrow' }, 'A room at the Salon'),
      el('h1', { class: 'masthead small' }, code ? `Room ${code}` : 'Playing online'),
      el('p', { class: bad ? 'error' : 'hint' }, text),
      el('div', { class: 'actions' }, button('Back to the title page', 'btn', () => leave())));
    page.show('lobby');
  }

  const invite = (code) => `${location.origin}${location.pathname}?join=${code}`;
  function setJoin(code) {
    if (act) return;   // the call is the room: no code on the frame's address
    const u = new URL(location.href);
    u.searchParams.delete('seed');
    u.searchParams.delete('campaign');
    if (code) u.searchParams.set('join', code); else u.searchParams.delete('join');
    history.replaceState(null, '', u);
  }

  function button(text, cls, onclick, attrs = {}) {
    const b = el('button', { type: 'button', class: cls, ...attrs }, text);
    b.addEventListener('click', onclick);
    return b;
  }

  // ----------------------------------------------------------------------------------- the lobby

  function showLobby(msg) {
    if ($('o-setup').open) $('o-setup').close();
    const p = msg.params || {};
    const taken = new Map(msg.taken.map(([f, w, gone]) => [f, { w, gone }]));
    const seated = msg.taken.some(([, w]) => w === 'you');
    const same = !net.version || !msg.version || msg.version === net.version;
    // Above six cabinets the seats are a grid of tiles, each saying in a word who sits there.
    const big = msg.families.length > BIG_TABLE;
    const rows = msg.families.map((f) => {
      const t = taken.get(f.i);
      const cab = CABINETS[f.i] || {};
      let status;
      if (t) {
        const who = t.w === 'you' ? (big ? 'You' : `You, ${myName() || 'curator'}`) : t.w === 'host' ? (big ? `Host${p.host ? `: ${p.host}` : ''}` : `The host${p.host ? `, ${p.host}` : ''}`) : 'A friend';
        status = [el('span', { class: `who ${t.w}` }, who), t.gone ? el('small', {}, ' · away') : ''];
        if (t.gone && !seated && msg.started) status.push(button('Take over', 'btn small', () => pickSeat(f.i), { 'data-f': f.i }));
      } else if (msg.started) {
        status = [el('span', { class: 'who computer' }, isCampaign(p.kind) || big ? 'The computer' : `The computer · ${styleName(p.computer)}`), seated ? '' : button('Take over', 'btn small', () => pickSeat(f.i), { 'data-f': f.i })];
      } else {
        status = seated ? [el('span', { class: 'who free' }, big ? 'Free' : 'Free: a friend sits here, or the computer will')]
          : [button(big ? 'Sit' : 'Sit here', 'btn small primary', () => pickSeat(f.i), { 'data-f': f.i, disabled: !same, 'aria-label': `Sit at ${f.name}` })];
      }
      return el('div', { class: `seatrow${big ? ' seattile' : ''}${t ? ' taken' : ''}${t && t.w === 'you' ? ' mine' : ''}`, style: `--c:${f.color}`, 'data-f': f.i },
        crest(f.i), el('div', { class: 'seat-name' }, el('b', {}, f.name), el('small', {}, cab.city || '')), el('div', { class: 'seat-status' }, ...status));
    });
    let pace;
    if (msg.owner && !msg.started) {
      const s = el('select', { 'aria-label': 'The pace', id: 'lobby-pace' });
      for (const [v, t] of isCampaign(p.kind) ? Net.TURN_PACES : Net.PACES) s.append(el('option', { value: v, selected: v === msg.pace }, t));
      s.addEventListener('change', (e) => send({ t: 'pace', pace: e.target.value }));
      pace = el('label', { class: 'lobby-pace' }, 'Pace ', s);
    } else pace = el('p', { class: 'lobby-pace' }, 'Pace: ', el('b', {}, Net.paceName(msg.pace)));
    const people = msg.taken.length;
    // A big table without a limit waits for its slowest curator at every pick: a minute is suggested.
    const advice = isCampaign(p.kind) ? '' : paceAdvice(Math.max(people, Number(p.seats) || 0), msg.pace, msg.owner && !msg.started ? () => send({ t: 'pace', pace: 'limit-60' }) : null);
    const what = isCampaign(p.kind) ? 'museum' : 'cabinet';
    const how = msg.started ? (seated ? 'The game is under way.' : `The game is under way: take over a ${what} the computer plays, or one whose curator is away.`)
      : msg.owner ? (people < 2 ? `Send a friend the link. Or begin now: empty ${what}s are the computer's.` : `Begin when everyone is seated; empty ${what}s are the computer's.`)
        : seated ? (act && msg.taken.some(([, w, gone]) => w === 'host' && gone) ? 'The host has left the room.' : 'The host begins the game.') : `Choose your ${what}.`;
    const link = el('input', { readonly: true, value: invite(msg.code), 'aria-label': 'Invite link', class: 'invite-link' });
    link.addEventListener('focus', () => link.select());
    // In a Discord call: everyone in the call comes to this table; each sits at a free cabinet.
    if (act && !seated && !msg.started) act.autoSeat(msg, pickSeat);
    $('lobby-box').replaceChildren(
      el('p', { class: 'eyebrow' }, 'A room at the Salon'),
      el('h1', { class: 'masthead small' }, 'Room ', el('span', { class: 'code' }, msg.code)),
      el('p', { class: 'lobby-sub' }, isCampaign(p.kind)
        ? `${p.kind === 'long' ? `The long campaign, from ${p.start === '2020' ? 'today' : p.start} on` : 'The campaign, 1750 to 1850'} · ${p.rivals ? `${['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'][p.rivals]} rival museum${p.rivals > 1 ? 's' : ''}` : 'no rival museums'} · ${p.timeline === 'random' ? 'a history of chance' : 'history as it happened'} · ${p.fair ? 'with the dealers\' fair' : 'no fair'} · seed `
        : `Four rounds of five picks · the computer's curators: ${styleName(p.computer).toLowerCase()} · seed `, el('code', {}, p.seed || '')),
      act ? act.lobbyNote(msg, seated) : el('div', { class: 'invite' }, link, button('Copy the link', 'btn small', () => copy(invite(msg.code)))),
      big ? el('p', { class: 'seat-count' }, `${people} of ${msg.families.length} cabinets have a curator${msg.started ? '' : '; the computer takes the rest'}.`) : '',
      el('div', { class: `seatlist${big ? ' seatgrid' : ''}` }, ...rows),
      pace,
      advice,
      act ? '' : nameField(),
      el('p', { class: 'hint' }, how),
      same ? '' : el('p', { class: 'error' }, 'This room plays another version of Wunderkammer: reload the page (all of you).'),
      el('div', { class: 'actions' },
        msg.owner && !msg.started ? button('Begin', 'btn primary', (e) => { e.target.disabled = true; send({ t: 'begin' }); }, { id: 'lobby-begin', disabled: !same }) : '',
        button('Leave the room', 'btn', () => leave())));
    page.show('lobby');
  }

  /** The curator's name, changeable in the lobby (the game signs the cabinet with it). */
  function nameField() {
    const i = el('input', { maxlength: 24, value: myName(), placeholder: 'as the others will see it', spellcheck: 'false', id: 'lobby-name', autocomplete: 'nickname' });
    i.addEventListener('change', () => { keepName(i.value); i.value = myName(); });
    return el('label', { class: 'lobby-name' }, 'Your name ', i);
  }

  function pickSeat(f) {
    send({ t: 'pick', faction: f });
    document.querySelectorAll('#lobby-box button[data-f]').forEach((b) => { b.disabled = true; });
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); page.toast('Invite link copied.'); } catch { page.toast(text, 8000); }
  }

  // ----------------------------------------------------------------------------------- the room's messages

  async function serverMessage(msg) {
    if (msg.t === 'lobby') {
      net.code = msg.code;
      net.owner = msg.owner;
      // The host's table is open (in a call, the call's table from now on): said once, before the game.
      if (act && msg.owner && !msg.started) act.roomOpen(msg.code);
      // A long campaign's room: its engine, and the version of its files, before the lobby compares them.
      if (msg.params?.kind === 'long' && !net.long) {
        try { await page.longEngine(); } catch { netError('The long campaign could not be unpacked here.'); return; }
        net.version = await longVersion();
        net.long = true;
      }
      if (net.started && msg.started && msg.taken.some(([, w]) => w === 'you')) return;
      net.started = false;
      setJoin(msg.code);
      showLobby(msg);
    } else if (msg.t === 'start') {
      net.code = msg.code;
      net.owner = msg.owner;
      if (net.started && msg.from > 0 && msg.from === net.log.length) { for (const c of msg.commands) follow1(c); after(); } else await launch(msg);
    } else if (msg.t === 'cmd') {
      if (!net.started) return;
      if (msg.seq !== net.log.length + 1) { send({ t: 'resync' }); return; }
      onCommand(msg.cmd);
    } else if (msg.t === 'step') {
      if (!net.started) return;
      if (msg.seq !== net.log.length + 1) { send({ t: 'resync' }); return; }
      onStep();
    } else if (msg.t === 'away') {
      net.away = new Set(msg.away);
      net.ready = new Set(msg.ready);
      if (net.started) after();
    } else if (msg.t === 'clock') {
      net.paused = msg.paused;
      net.deadline = msg.ms === null || msg.ms === undefined ? null : performance.now() + msg.ms;
      tick();
    } else if (msg.t === 'note') {
      if (net.started) page.toast(String(msg.msg).replace('; the days go on without waiting.', ': the picks go on without waiting.'), 3200);
    } else if (msg.t === 'err') {
      if (net.started && net.claiming) {
        // An older room server takes no `claim`: picking a work takes the cabinet back as well.
        net.claiming = false;
        page.toast('The computer is picking for you: choose a work to take your cabinet back.', 4200);
        maybeReady();
      } else if (net.started) { page.toast(msg.msg, 3200); net.pending = null; page.refresh(); } else if (act && act.seatRefused(msg.msg)) hello(); else netError(msg.msg);
    }
  }

  /** One command of the room's log on this browser's table. */
  function follow1(c) {
    const r = follow(net.table, c);
    net.log.push(c);
    return r;
  }

  async function launch(msg) {
    const s = msg.settings || {};
    const p = s.params || {};
    let table;
    const camp = isCampaign(p.kind);
    try {
      const n = Math.max(camp ? 1 : 2, Math.min(MAX_ONLINE, Number(p.seats) || 2));
      const players = CABINETS.slice(0, n).map((c) => c.name);
      // The long campaign plays on its own engine (its works, its rules), loaded once.
      const engine = p.kind === 'long' ? await page.longEngine() : page.engine;
      table = camp
        ? createCampaignTable(engine, { seed: String(p.seed), players, humans: s.players || [], timeline: p.timeline === 'random' ? 'random' : 'history', rivals: Number(p.rivals ?? (p.kind === 'long' ? 7 : 3)), fair: !!p.fair, computer: 'careful', ...(p.kind === 'long' ? { start: String(p.start || '1750') } : {}) })
        : createTable(page.engine, { seed: String(p.seed), players, humans: s.players || [], computer: p.computer || 'planner' });
    } catch (e) {
      netError(`This room cannot be played here: ${e.message}`);
      return;
    }
    Object.assign(net, { started: true, faction: msg.faction, log: [], readySent: false, wantReady: false, pending: null, params: p, table, signed: false, launches: (net.launches || 0) + 1 });
    const t0 = performance.now();
    for (const c of msg.commands || []) follow1(c);
    // How long the game took to rebuild from the log (for the curious, and the tests).
    net.rebuilt = { ms: performance.now() - t0, commands: (msg.commands || []).length, at: table.kind === 'quick' ? table.st.turn : table.st.turn };
    setJoin(msg.code);
    net.ctrl = camp ? campaignController() : controller();
    if (camp) page.campaign.enterOnline(net.ctrl); else page.enterOnline(net.ctrl);
    if (table.over) { gameOver(); if (!camp) page.showEnd(); return; }
    sign();
    // Back in the room (a reload, the link again) while the computer picks for this curator: the seat back.
    if (!camp && net.launches === 1 && table.isAuto(net.faction)) net.claiming = request({ op: 'claim' });
    maybeReady();
  }

  /** Signs this curator's cabinet with their name, once, if it is not signed so already. */
  function sign() {
    const name = myName();
    if (net.signed || !name || net.table.names[net.faction] === name) return;
    net.signed = request({ op: 'sign', name });
  }

  function after() {
    if (net.table.kind === 'campaign') page.campaign.onlineRefresh(); else page.refresh();
    maybeReady();
  }

  function onCommand(c) {
    const t = net.table;
    const wasHuman = t.humans.has(c.faction);
    const wasAuto = !!t.isAuto?.(c.faction);
    const r = follow1(c);
    const mine = c.faction === net.faction;
    if (t.kind === 'campaign') {
      if (mine && c.op === 'hang' && c.turn !== undefined) {
        // A pick at the fair: once the room has it, this curator's day is done.
        net.pending = null;
        if (r.ok && t.atFair && c.turn === t.engine.campaign.fairPickNo(t.st)) net.wantReady = true;
      }
      if (mine && !r.ok && c.op !== 'sign') page.toast(`That did not count: ${r.error}.`, 3600);
      if (c.op === 'claim' && !mine) page.toast(`A friend now runs ${t.st.museums[c.faction].name}.`);
      if (c.op === 'release') {
        page.toast(mine ? 'The host has handed your museum to the computer.' : `The computer now runs ${t.st.museums[c.faction].name}.`, 3600);
        if (mine) { hello(); return; }
      }
      // The host retired the museums (the long campaign): the record, for everyone.
      if (c.op === 'retire' && r.ok && t.over) { gameOver(); page.campaign.onlineStep(null); return; }
      after();
      return;
    }
    if (mine && c.op === 'hang') {
      net.pending = null;
      if (!r.ok) page.toast(`That pick did not count: ${r.error}.`, 3600);
      else if (c.turn === t.st.turn) net.wantReady = true;
    }
    if (mine && c.op === 'swap') page.toast(r.ok ? 'Rehung.' : `The rehang did not count: ${r.error}.`);
    // Who has chosen shows in the bar; once this curator waits, a word as each of the others does.
    if (!mine && c.op === 'hang' && r.ok && t.hasChosen(net.faction)) page.toast(`${t.nameOf(c.faction)} has chosen.`, 1400);
    if (c.op === 'claim' && c.faction !== net.faction && !wasHuman) page.toast(`A friend now curates ${t.st.players[c.faction].name}.`);
    // A curator the computer was picking for is back (they picked, claimed their seat, or the host woke it).
    if (wasAuto && !t.isAuto(c.faction) && r.ok) {
      if (c.faction === net.faction) { net.autoReady = false; net.claiming = false; page.toast(c.op === 'wake' ? 'The host has given you your cabinet back.' : 'Your cabinet is yours again: pick as before.', 3200); } else page.toast(`${t.nameOf(c.faction)} is back.`, 1800);
    }
    if (c.op === 'wake' && r.ok && c.seat !== c.faction) {
      const s = c.seat;
      if (s === net.faction) page.toast('The host has given you your cabinet back.', 3200);
      else if (net.faction === c.faction) page.toast(`${t.nameOf(s)} has their cabinet back.`, 1800);
    }
    if (c.op === 'release') {
      page.toast(c.faction === net.faction ? 'The host has handed your cabinet to the computer.' : `The computer now curates ${t.st.players[c.faction].name}.`, 3600);
      if (c.faction === net.faction) { hello(); return; }
    }
    after();
  }

  function onStep() {
    const t = net.table;
    const round = t.st.round;
    const t0 = performance.now();
    const r = follow1({ op: 'step' });
    // How long each step takes here (every computer curator's pick, and the hands passing).
    (net.stepTimes ||= []).push(performance.now() - t0);
    net.readySent = false;
    net.wantReady = false;
    net.pending = null;
    net.ready = new Set();
    const fp = t.fingerprint();
    net.fps.push({ seq: net.log.length, fp });
    send({ t: 'fp', seq: net.log.length, fp });
    if (t.kind === 'campaign') {
      page.campaign.onlineStep(r);
      if (t.over) gameOver();
      return;
    }
    page.refresh({ step: r });
    if (r) {
      const me = r.picks.find((x) => x.seat === net.faction);
      const w = me && page.engine.work(me.work);
      if (t.over) page.toast('The last works are hung: the exhibition opens.', 2400);
      else if (r.handed?.includes(net.faction)) page.toast('You have missed two picks: the computer picks for you now. Choose a work to take your cabinet back.', 6000);
      else if (me && me.how === 'clock') page.toast(`The clock ran out: your assistant hung “${w.title.slice(0, 48)}” where it scored most.`, 4200);
      else if (r.handed?.length) page.toast(`${r.handed.map((s) => t.nameOf(s)).join(', ')} ${r.handed.length > 1 ? 'have' : 'has'} missed two picks: the computer picks for ${r.handed.length > 1 ? 'them' : 'them'} until they are back.`, 3200);
      else if (t.st.round !== round) {
        const dir = page.engine.passDirection(t.st);
        page.toast(`Round ${roman(t.st.round + 1)}. Fresh hands, passed to the ${dir > 0 ? 'left' : 'right'}. In vogue: ${t.st.vogue.map((x) => page.label(...x.split(':'))).join(', ')}.`, 4200);
      } else page.toast(`Every work is hung. The hands pass to the ${page.engine.passDirection(t.st) > 0 ? 'left' : 'right'}.`, 1800);
    }
    if (t.over) { gameOver(); setTimeout(() => { if (net && net.table === t) page.showEnd(); }, 1200); return; }
    maybeReady();
  }

  /** The game is over: the room is told (Lilienstern keeps it, finished); in a Discord call, the call's table is free again. */
  function gameOver() {
    send({ t: 'over' });
    if (act && net) act.gameOver(net.code);
  }

  /** Ends the pick for this curator, once their choice is in the room's log. */
  function maybeReady() {
    if (!net || !net.started || net.readySent || net.table.over) return;
    const t = net.table;
    if (!t.humans.has(net.faction)) return;
    // While the computer picks for this curator, the page ends each pick for them: the room does not wait.
    if (t.kind === 'quick' && t.isAuto(net.faction)) {
      if (net.claiming) return;   // the claim is on its way: this pick is theirs again
      net.readySent = send({ t: 'ready' }); net.autoReady = true; page.refresh(); return;
    }
    if (!net.wantReady && !(t.kind === 'quick' && t.chosen[net.faction]) && !(t.kind === 'campaign' && t.atFair && t.fairChosen[net.faction])) return;
    net.readySent = send({ t: 'ready' });
    net.wantReady = false;
    if (t.kind === 'campaign') page.campaign.onlineRefresh(); else page.refresh();
  }

  function request(cmd) {
    if (!send({ t: 'req', cmd })) { page.toast('Not connected to the room: wait a moment.'); return false; }
    return true;
  }

  // ----------------------------------------------------------------------------------- the clock

  let clock = null;
  function tick() {
    clearTimeout(clock);
    const e = $('o-clock');
    if (e && net) {
      const left = net.deadline === null ? null : Math.max(0, net.deadline - performance.now());
      e.textContent = net.paused ? 'paused' : left === null ? '' : clockText(left);
      e.classList.toggle('late', left !== null && left < 10500 && !net.paused);
    }
    if (net && net.deadline !== null) clock = setTimeout(tick, 500);
  }
  const clockText = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  // ----------------------------------------------------------------------------------- the page's handle

  /** What the page needs to draw an online game and send its curator's moves. */
  function controller() {
    const n = net;
    const t = n.table;
    return {
      kind: 'quick', table: t, get st() { return t.st; },
      get seat() { return n.faction; },
      get code() { return n.code; },
      get owner() { return n.owner; },
      nameOf: (seat) => t.nameOf(seat),
      cabinet: (seat) => CABINETS[seat],
      crest: (seat) => (act ? act.face(t.nameOf(seat), crest(seat)) : crest(seat)),
      /** This curator's own choice this turn (the others' stay private until the step). */
      chosen: (seat) => (seat === n.faction ? t.chosen[seat] || (n.pending && n.pending.turn === t.st.turn ? n.pending : null) : null),
      hasChosen: (seat) => t.hasChosen(seat) || (seat === n.faction && !!n.pending && n.pending.turn === t.st.turn),
      /** A seat's state: you, chosen, choosing, computer, away. */
      status(seat) {
        if (t.over) return t.isComputer(seat) ? 'computer' : 'done';
        if (t.isComputer(seat)) return 'computer';
        if (t.isAuto(seat)) return 'auto';
        if (t.hasChosen(seat) || (seat === n.faction && n.pending)) return 'chosen';
        if (n.away.has(seat)) return 'away';
        return 'choosing';
      },
      who: (seat) => (t.isComputer(seat) ? `the computer · ${styleName(n.params.computer).toLowerCase()}` : t.isAuto(seat) ? `${seat === n.faction ? 'you' : 'a curator'}, away: the computer picks` : seat === n.faction ? 'you' : 'a curator'),
      /** Whether the computer is picking for this seat's curator (two picks missed). */
      isAuto: (seat) => t.isAuto(seat),
      get size() { return t.size; },
      /** This curator takes their cabinet back from the computer. */
      claim() { return request({ op: 'claim' }); },
      /** The host gives a curator their cabinet back (the computer stops picking for them). */
      wake(seat) { return request({ op: 'wake', seat }); },
      /** The seats the computer is picking for, their curators away. */
      get autos() { return [...t.auto].sort((a, b) => a - b); },
      /** How long each step took here, and the rebuild from the log (ms). */
      get times() { return { steps: (n.stepTimes || []).slice(), rebuilt: n.rebuilt || null }; },
      hang(work, cell) {
        if (t.hasChosen(n.faction) || n.pending) return false;
        const cmd = { op: 'hang', work, at: cell, turn: t.st.turn };
        if (!request(cmd)) return false;
        n.pending = { work, cell, turn: t.st.turn };
        return true;
      },
      swap(a, b) { return request({ op: 'swap', a, b }); },
      get waitingFor() { return t.waiting.filter((s) => s !== n.faction && !n.away.has(s)); },
      get paused() { return n.paused; },
      tick,
      /** The fingerprints this browser sent after each step: { seq, fp }. */
      get fingerprints() { return n.fps.slice(); },
      fingerprint: () => t.fingerprint(),
      get log() { return n.log.slice(); },
      /** The seats whose curator is away (the host may hand them to the computer). */
      get away() { return [...n.away].filter((s) => !t.isComputer(s)); },
      release(seat) { send({ t: 'release', faction: seat }); },
      pause() { send({ t: 'pause' }); },
      leave,
    };
  }

  /** What the campaign's page needs: this curator's museum, the others', the turn's end. */
  function campaignController() {
    const n = net;
    const t = n.table;
    const ended = () => n.readySent || n.ready.has(n.faction);
    return {
      kind: 'campaign', table: t, get st() { return t.st; },
      get seat() { return n.faction; },
      get code() { return n.code; },
      get owner() { return n.owner; },
      nameOf: (seat) => t.nameOf(seat),
      cabinet: (seat) => CABINETS[seat],
      crest: (seat) => (act ? act.face(t.nameOf(seat), crest(seat)) : crest(seat)),
      /** A museum's state this turn: done (its curator has ended the turn), working, computer, away. */
      status(seat) {
        if (t.isComputer(seat)) return 'computer';
        if (n.ready.has(seat) || (seat === n.faction && ended())) return 'done';
        if (n.away.has(seat)) return 'away';
        return 'working';
      },
      who: (seat) => (t.isComputer(seat) ? 'the computer' : seat === n.faction ? 'you' : `curated by ${t.nameOf(seat)}`),
      get ended() { return ended(); },
      /** Whether the day is a pick at the dealers' fair. */
      get atFair() { return t.atFair; },
      /** This curator's pick at the fair this day ({ work, cell }; work null for a pass), until the step makes it; the others' stay private. */
      fairChoice: (seat) => (seat === n.faction ? t.fairChosen[seat] || (n.pending && n.pending.no === t.engine.campaign.fairPickNo(t.st) ? n.pending : null) : null),
      /** A command of this curator's museum: tried on a copy first (to say at once why it is refused), then sent to the room. */
      act(cmd) {
        const op = roomCommand(t.st, n.faction, cmd);
        if (!op) return false;
        if (cmd.type === 'fair') {
          if (!t.atFair || t.fairChosen[n.faction] || n.pending) return false;
          const v = t.engine.campaign.fairView(t.st, n.faction);
          const h = cmd.work ? v.hand.find((x) => x.work === cmd.work) : null;
          if (cmd.work && (!h || !h.ok)) { page.toast(h ? `It costs £${h.price}: more than the museum has.` : 'That work is not in your hand.', 3200); return false; }
          if (!request(op)) return false;
          n.pending = { work: cmd.work || null, cell: cmd.cell ?? null, no: op.turn };
          return true;
        }
        try {
          t.engine.campaign.apply(structuredClone(t.st), { seat: n.faction, ...cmd });
        } catch (e) {
          page.toast(e.message.replace(/^\w/, (x) => x.toUpperCase()), 3200);
          return false;
        }
        return request(op);
      },
      endTurn() {
        if (ended()) return;
        n.readySent = send({ t: 'ready' });
        if (!n.readySent) page.toast('Not connected to the room: wait a moment.');
      },
      get waitingFor() { return [...t.humans].filter((s) => s !== n.faction && !n.ready.has(s) && !n.away.has(s)).sort((a, b) => a - b); },
      get paused() { return n.paused; },
      tick,
      get fingerprints() { return n.fps.slice(); },
      fingerprint: () => t.fingerprint(),
      get log() { return n.log.slice(); },
      get away() { return [...n.away].filter((s) => !t.isComputer(s)); },
      release(seat) { send({ t: 'release', faction: seat }); },
      pause() { send({ t: 'pause' }); },
      leave,
    };
  }

  function leave() {
    if (net) drop();
    setJoin(null);
    page.leaveOnline();
    if (act) act.left();
  }

  // The buttons.
  $('o-open').addEventListener('click', () => openDialog());
  document.querySelectorAll('input[name=o-kind]').forEach((r) => r.addEventListener('change', syncKind));
  $('o-host').addEventListener('click', host);
  $('o-seats').addEventListener('input', () => syncSeats(true));
  $('o-seats-less').addEventListener('click', () => stepSeats(-1));
  $('o-seats-more').addEventListener('click', () => stepSeats(1));
  $('o-pace').addEventListener('change', () => syncSeats());
  // After the dialog shows one kind or the other, the pace's warning again (it belongs to the draft).
  $('o-open').addEventListener('click', () => syncSeats());
  document.querySelectorAll('input[name=o-kind]').forEach((r) => r.addEventListener('change', () => syncSeats()));
  syncSeats();
  $('o-join').addEventListener('click', () => join($('o-code').value));
  $('o-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); join($('o-code').value); } });
  $('o-setup').addEventListener('click', (e) => { if (e.target === $('o-setup')) $('o-setup').close(); });

  return {
    open: openDialog, join, leave,
    get net() { return net; },
    get ctrl() { return net && net.ctrl; },
    myName,
    /** Inside a Discord Activity: its hooks (js/activity.js). */
    attachActivity(hooks) { act = hooks; },
    get activity() { return act; },
  };
}
