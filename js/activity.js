// Wunderkammer as a Discord Activity (the Embedded App SDK, vendor/discord-sdk/), loaded by
// js/main.js only when the page is Discord's frame (js/activity-core.js activityParams). Outside
// Discord nothing here runs, and the SDK is never fetched.
//
// - The SDK starts (ready), the curator signs in (authorize, with the `identify` scope only; the
//   code goes to our service, wunderkammer-activity, which asks Discord for a token with the
//   client secret; authenticate), and the call's people are read and followed.
// - Every request the game makes to another host goes through Discord's proxy: patchUrlMappings
//   rewrites the room server's WebSocket and our service's address to /.proxy/... on the
//   Activity's host (MAPPINGS in js/activity-core.js; README.md has the Developer Portal's table).
// - The call's room: the instance's room id (roomCode) names, at our service, the Lilienstern room
//   the call plays in. Whoever sets the table first (the title page's "Set the table") hosts it; the
//   others are brought to its lobby as they open the game, each sitting at a free cabinet
//   (seatFor); late comers take over a cabinet the computer plays, as anyone online can.
// - The end of the call's game frees the call's table (the service is told the room is `done`,
//   and this device remembers it: overRooms), so that the finished room is never joined again,
//   by a reload or a relaunch either. The end screen then offers a new table for the call (whoever
//   sets it brings everyone along: those still at the end screen, in a lobby, or on the title page)
//   and the title page. A lobby whose host has gone before the game began, and a call's table under
//   way that this curator has left, offer a new table too: nothing keeps the call at a dead table.
// - The call's faces (their Discord pictures) on the cabinets of the curators signed with their names.
// - A link to another site opens through Discord (openExternalLink), which asks first; so do the
//   terms and the privacy policy, at their address on the site (outsideHref).
import { APP_ID, MAPPINGS, SERVICE, activityParams, roomCode, seatFor, curatorFaces, displayName, avatarUrl, leavesGame, outsideHref, clientReferrer, overRooms, hostGone } from './activity-core.js';
import { el } from './util.js';

const SDK_URL = new URL('../vendor/discord-sdk/sdk.mjs', import.meta.url).href;
const $ = (id) => document.getElementById(id);

const within = (p, ms, what) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(what)), ms))]);

export async function startActivity(page) {
  const params = activityParams(location.search);
  document.body.classList.add('is-activity', `activity-${params.platform}`);
  const box = callBox();
  box.say('Opening Wunderkammer in this call…');

  const { DiscordSDK, patchUrlMappings } = await import(SDK_URL);
  patchUrlMappings(MAPPINGS);
  keepClient();
  const sdk = new DiscordSDK(APP_ID);
  await within(sdk.ready(), 20000, 'Discord did not answer');
  guardLinks(sdk, page.toast);

  const state = { sdk, me: null, people: [], room: null, joined: null, opened: null, over: new Set() };
  try {
    const { code } = await sdk.commands.authorize({ client_id: APP_ID, response_type: 'code', state: '', prompt: 'none', scope: ['identify'] });
    const res = await fetch(`${SERVICE}/token`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
    if (!res.ok) throw new Error(`the sign-in was refused (${res.status})`);
    state.access = (await res.json()).access_token;
    state.me = (await sdk.commands.authenticate({ access_token: state.access })).user;
  } catch (e) {
    box.say(`Not signed in with Discord (${e.message || e.code || 'declined'}): you can still play on this device, alone or passing it round.`, true);
    return state;
  }

  // The call's people, and their changes.
  const peopleChanged = () => { renderPeople(); };
  try { state.people = (await sdk.commands.getInstanceConnectedParticipants()).participants || []; } catch { state.people = []; }
  try { await sdk.subscribe('ACTIVITY_INSTANCE_PARTICIPANTS_UPDATE', (d) => { state.people = d.participants || []; peopleChanged(); }); } catch { /* the list stays as it was read */ }
  const meIn = () => state.people.find((p) => p.id === state.me.id);
  const myName = () => displayName(meIn() || state.me) || 'Curator';
  state.room = await roomCode(sdk.instanceId);
  // The call's rooms whose games are over, as this device remembers them.
  const OVER = `wunderkammer.discord.${state.room}.over`;
  try { state.over = new Set(overRooms(localStorage.getItem(OVER))); } catch { /* no storage: this session's only */ }
  const ended = $('end') && callEnd();

  // ------------------------------------------------------------------------- the call's room

  async function ask(extra = {}) {
    try {
      const r = await fetch(`${SERVICE}/room`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.access}` },
        body: JSON.stringify({ room: state.room, ...extra }),
      });
      return r.ok ? await r.json() : { error: r.status };
    } catch { return { error: 'offline' }; }
  }

  let timer = null;
  let lease = null;
  const dialogOpen = () => $('o-setup').open;
  const net = () => page.together.net;
  /** Tells the service a room's game is over (with `stale`, for a service that knows no `done`). */
  const release = (code) => ask({ stale: code, done: code });
  function join(code) {
    // A finished room is never the call's table again: the service is told once more.
    if (state.over.has(code)) { release(code); return false; }
    state.joined = code;
    box.say('Joining the call\'s table…');
    page.together.join(code, true);
    return true;
  }
  /** Where this curator is, for the call's table: the title page, the end of the call's game, a lobby (before its game, or watching it), or at play. */
  function where() {
    if (page.isTitle()) return 'title';
    const n = net();
    if (!n) return null;
    if (state.over.has(n.code) && (!$('end').hidden || !$('c-end').hidden)) return 'end';
    if (!$('lobby').hidden && !n.started && n.code) return 'lobby';
    return null;
  }
  /** Asks the service, and never takes a finished room for the call's table. */
  async function table(extra = {}) {
    let r = await ask(extra);
    if (r.code && state.over.has(r.code)) {
      r = await release(r.code);
      if (r.code && state.over.has(r.code)) r = {};
    }
    return r;
  }
  /**
   * Every few seconds: on the title page, is the call's table set? Then to its lobby, unless this
   * curator left it. At the end of the call's game, or in a lobby: a new table for the call? Then to it.
   */
  async function poll() {
    clearTimeout(timer);
    const at = where();
    if (at && !dialogOpen()) {
      const r = await table();
      if (where() === at && !dialogOpen()) {
        if (at === 'title') {
          if (r.code && r.code !== state.joined) join(r.code);
          else if (r.code) box.back(r.host, () => join(r.code), () => setTable({ stale: r.code }));
          else if (r.wait) box.say(`${r.host || 'Someone'} is setting the table for this call…`);
          else if (r.error) box.say('The call\'s table cannot be reached just now; trying again…', true);
          else box.offer(() => setTable());
        } else if (at === 'end') {
          if (r.code) {
            page.toast(`${r.host || 'Someone'} has set a new table for this call: going there.`, 4000);
            page.together.leave();
            join(r.code);
          } else if (r.wait) ended.say(`${r.host || 'Someone'} is setting a new table for this call: you will be brought to it.`);
          else if (r.error) ended.say('The call\'s table cannot be reached just now; trying again…', true);
          else ended.offer();
        } else if (at === 'lobby' && r.code && r.code !== net().code) {
          // The call's table is another now (this one's host left, or someone set a new one): everyone goes there.
          page.toast(`${r.host || 'Someone'} has set a new table for this call: going there.`, 4000);
          page.together.leave();
          join(r.code);
        }
      }
    }
    // Always again (at a lobby too, where a new table for the call may be set): one loop, however poll was called.
    clearTimeout(timer);
    timer = setTimeout(poll, 4000);
  }
  /** Sets the table for the call; `extra` frees the one it had first (`stale`: one left, or a lobby without its host). */
  async function setTable(extra = {}) {
    const r = await table({ claim: true, ...extra });
    if (r.code) { join(r.code); return; }
    if (r.wait) { box.say(`${r.host || 'Someone'} is setting the table for this call…`); return; }
    if (!r.host) { box.say('The call\'s table cannot be reached just now.', true); return; }
    page.together.open();
    // Keeps the right to set the table while the dialog is open (it lapses 45 seconds after).
    clearInterval(lease);
    lease = setInterval(() => { if (dialogOpen() && !state.opened) ask({ claim: true }); else clearInterval(lease); }, 15000);
  }
  /** From the end of a game or a lobby: back to the title page, and a new table for the call there. */
  function newTable(extra = {}) {
    page.together.leave();
    setTable(extra);
  }
  if (ended) {
    ended.wire({ set: () => newTable(), title: () => page.together.leave() });
  }

  let pending = null;   // the cabinet asked for in the lobby, until the room answers
  page.together.attachActivity({
    name: myName,
    people: () => Math.max(1, state.people.length),
    /** The room server's token for this curator in this call: kept on this device, so a relaunch keeps the seat. */
    token() {
      const k = `wunderkammer.discord.${state.room}`;
      try {
        let t = localStorage.getItem(k);
        if (!t) { t = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem(k, t); }
        return t;
      } catch { return null; }
    },
    async roomOpen(code) {
      if (state.opened === code || state.over.has(code)) return;
      state.opened = code;
      state.joined = code;
      clearInterval(lease);
      const r = await ask({ code });
      // Another table was set for this call meanwhile (a lapsed lease): everyone goes to that one.
      if (r.code && r.code !== code) { page.toast('Another table was set for this call: going there.', 4000); page.together.leave(); join(r.code); }
    },
    async roomGone(code) {
      state.joined = null;
      state.opened = null;
      if (code) await ask({ stale: code });
      page.show('start');
      poll();
    },
    /** The call's game is over (at its end, or on coming back to a finished room): the call's table is free again. */
    gameOver(code) {
      if (!code) return;
      if (!state.over.has(code)) {
        state.over.add(code);
        try { localStorage.setItem(OVER, JSON.stringify(overRooms(localStorage.getItem(OVER), code))); } catch { /* this session's only */ }
      }
      if (state.joined === code) state.joined = null;
      if (state.opened === code) state.opened = null;
      ended?.offer();
      release(code).then(() => poll());
    },
    /** Out of the room (back to the title page): the end's call box goes, the title page's is asked at once. */
    left() {
      ended?.hide();
      poll();
    },
    autoSeat(msg, pick) {
      // A cabinet asked for in this room a moment ago (not in the last room: tables follow each other quickly now).
      if (pending && pending.code === msg.code && Date.now() - pending.at < 4000) return;
      const s = seatFor(state.me.id, [...state.people.map((p) => p.id), state.me.id], new Set(msg.taken.map(([f]) => f)), msg.families.length);
      if (s === null) return;
      pending = { seat: s, at: Date.now(), code: msg.code };
      setTimeout(() => pick(s), Math.floor(Math.random() * 250));
    },
    /** Someone took the cabinet first: ask the room again, and sit at another. */
    seatRefused(text) {
      if (!pending || !/taken|already/i.test(String(text))) return false;
      pending = null;
      return true;
    },
    lobbyNote(msg, seated) {
      const full = !msg.started && msg.taken.length >= msg.families.length;
      const gone = hostGone(msg);
      const invite = el('button', { type: 'button', class: 'btn small' }, 'Invite to the call…');
      invite.addEventListener('click', () => sdk.commands.openInviteDialog().catch(() => page.toast('Discord did not open its invitations here.')));
      // A table that cannot begin (its host has gone), or one under way that this curator only watches: a new one for the call.
      const fresh = gone || (msg.started && !seated) ? el('button', { type: 'button', class: gone ? 'btn small primary' : 'btn small', id: 'call-new-table' }, 'Set a new table for this call') : '';
      if (fresh) fresh.addEventListener('click', () => newTable({ stale: msg.code }));
      return el('div', { class: 'call-lobby' },
        el('p', { class: gone ? 'error' : 'hint' }, gone
          ? 'The host has left before beginning: this table cannot begin. Set a new one for the call, and everyone here is brought to it.'
          : msg.started
            ? (seated ? 'Everyone in this call plays at this table.' : 'You are watching this call\'s table: take over a cabinet the computer plays to join the game, or set a new table for the call (those playing here play on).')
            : full && !seated ? 'Every cabinet has a curator: you watch this one; the host can open a bigger table next time.'
              : 'Everyone in this call comes to this table: each sits at a free cabinet as they open Wunderkammer.'),
        el('ul', { class: 'call-people', id: 'call-people' }, ...peopleItems()),
        el('div', { class: 'actions' }, fresh, invite));
    },
    face(name, crestEl) {
      const f = curatorFaces([name], state.people).get(0);
      if (!f || !f.avatar) return crestEl;
      const img = el('img', { class: 'face', src: f.avatar, alt: '', width: 22, height: 22, loading: 'lazy', referrerpolicy: 'no-referrer' });
      img.addEventListener('error', () => img.remove());
      const w = el('span', { class: 'face-wrap', title: f.name });
      w.append(crestEl, img);
      return w;
    },
  });

  function peopleItems() {
    return state.people.map((p) => {
      const a = avatarUrl(p, 32);
      const pic = a ? el('img', { src: a, alt: '', width: 20, height: 20, referrerpolicy: 'no-referrer' }) : el('span', { class: 'call-initial', 'aria-hidden': 'true' }, (displayName(p)[0] || '?').toUpperCase());
      if (a) pic.addEventListener('error', () => pic.replaceWith(el('span', { class: 'call-initial', 'aria-hidden': 'true' }, (displayName(p)[0] || '?').toUpperCase())));
      return el('li', { class: p.id === state.me.id ? 'me' : '' }, pic, el('span', {}, displayName(p) + (p.id === state.me.id ? ' (you)' : '')));
    });
  }
  function renderPeople() {
    const ul = $('call-people');
    if (ul) ul.replaceChildren(...peopleItems());
    box.people(state.people.length);
  }

  box.people(state.people.length);
  poll();
  return state;
}

/** After the frame has reloaded itself, the SDK still answers the Discord client that framed it (clientReferrer). */
function keepClient() {
  const K = 'wunderkammer.discord.client';
  let kept = null;
  try { kept = sessionStorage.getItem(K); } catch { /* no storage: the referrer as it is */ }
  const r = clientReferrer(document.referrer, location.origin, kept);
  try { if (r.keep && r.keep !== kept) sessionStorage.setItem(K, r.keep); } catch { /* */ }
  if (r.use && r.use !== document.referrer) Object.defineProperty(document, 'referrer', { configurable: true, get: () => r.use });
}

/** The title page's line for the call: what is happening, and the button to set the table. */
function callBox() {
  let box = $('call-box');
  if (!box) {
    box = el('div', { class: 'call-box', id: 'call-box', role: 'status' },
      el('p', { class: 'call-line', id: 'call-line' }),
      el('div', { class: 'actions', id: 'call-actions' }),
      el('p', { class: 'call-count', id: 'call-count' }));
    // At the head of the title page's choices, where the call sees it first.
    $('setup').before(box);
  }
  const line = $('call-line');
  const actions = $('call-actions');
  const btn = (text, cls, fn) => { const b = el('button', { type: 'button', class: cls }, text); b.addEventListener('click', fn); return b; };
  return {
    say(text, bad = false) { line.textContent = text; line.classList.toggle('error', bad); actions.replaceChildren(); },
    offer(fn) {
      line.textContent = 'Play together with everyone in this call: one of you sets the table (the draft or the campaign), and the others are brought to it.';
      line.classList.remove('error');
      if (!actions.querySelector('[data-set]')) actions.replaceChildren(btn('Set the table for this call', 'btn primary', fn));
      actions.firstChild.dataset.set = '';
    },
    back(host, fn, anew) {
      line.textContent = `${host || 'Someone'}'s table is set for this call, and you have left it: go back to it, or set a new one for the call (those at the old one play on there).`;
      line.classList.remove('error');
      actions.replaceChildren(btn('Back to the call\'s table', 'btn primary', fn), ...(anew ? [btn('Set a new table instead', 'btn', anew)] : []));
    },
    people(n) { $('call-count').textContent = n > 1 ? `${n} people in this call have Wunderkammer open.` : n === 1 ? 'Only you have Wunderkammer open in this call so far.' : ''; },
  };
}

/**
 * The end of the call's game, on both end screens (the draft's and the campaign's): the call's
 * table is free, a new one for the call, or the title page (to play alone meanwhile). Under the
 * verdict, where it is seen before the standings.
 */
function callEnd() {
  const boxes = [['end', 'end-sub'], ['c-end', 'c-end-sub']].map(([screen, after]) => {
    let b = $(screen).querySelector('.call-end');
    if (!b) {
      b = el('div', { class: 'call-box call-end', role: 'status', hidden: true },
        el('p', { class: 'call-line' }),
        el('div', { class: 'actions' }),
        el('p', { class: 'call-count' }));
      $(after).after(b);
    }
    return b;
  });
  let fns = { set() {}, title() {} };
  const btn = (text, cls, fn, id) => { const b = el('button', { type: 'button', class: cls, 'data-call': id }, text); b.addEventListener('click', fn); return b; };
  let said = null;
  const fill = (text, bad, withSet, note) => {
    // Said again every few seconds: drawn again only when it changes (a button keeps its focus).
    const key = JSON.stringify([text, bad, withSet]);
    if (said === key && !boxes[0].hidden) return;
    said = key;
    for (const b of boxes) {
      b.hidden = false;
      const line = b.querySelector('.call-line');
      line.textContent = text;
      line.classList.toggle('error', bad);
      b.querySelector('.actions').replaceChildren(
        ...(withSet ? [btn('Set a new table for this call', 'btn primary', () => fns.set(), 'set')] : []),
        btn('Back to the title page', 'btn', () => fns.title(), 'title'));
      b.querySelector('.call-count').textContent = note;
    }
  };
  return {
    wire(f) { fns = f; },
    offer() { fill('The game is over, and the call\'s table is free.', false, true, 'Whoever sets the next table brings everyone in this call to it. The title page lets you play on your own meanwhile; Discord\'s own button closes the Activity.'); },
    say(text, bad = false) { fill(text, bad, bad, ''); },
    hide() { said = null; for (const b of boxes) b.hidden = true; },
  };
}

/** Links to other sites (and the terms and privacy pages) leave Discord only through Discord's own dialog; files from the page are not opened from the frame. */
function guardLinks(sdk, toast) {
  const open = (url) => sdk.commands.openExternalLink({ url }).catch(() => toast('Discord did not open the link.'));
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    const to = a && outsideHref(a.href, location.origin);
    if (!to) return;
    e.preventDefault();
    open(to);
  }, true);
  const native = window.open.bind(window);
  window.open = (url, ...rest) => {
    if (url && leavesGame(String(url), location.origin)) { open(new URL(String(url), location.href).href); return null; }
    if (String(url || '').startsWith('blob:')) { toast('Files open on the game\'s own page (ingmmo.com/wunderkammer), not inside Discord.', 5200); return null; }
    return native(url, ...rest);
  };
}
