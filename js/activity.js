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
// - The call's faces (their Discord pictures) on the cabinets of the curators signed with their names.
// - A link to another site opens through Discord (openExternalLink), which asks first; so do the
//   terms and the privacy policy, at their address on the site (outsideHref).
import { APP_ID, MAPPINGS, SERVICE, activityParams, roomCode, seatFor, curatorFaces, displayName, avatarUrl, leavesGame, outsideHref, clientReferrer } from './activity-core.js';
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

  const state = { sdk, me: null, people: [], room: null, joined: null, opened: null };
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
  function join(code) {
    state.joined = code;
    box.say('Joining the call\'s table…');
    page.together.join(code, true);
  }
  /** On the title page, every few seconds: is the call's table set? Then to its lobby, unless this curator left it. */
  async function poll() {
    clearTimeout(timer);
    if (page.isTitle() && !dialogOpen()) {
      const r = await ask();
      if (page.isTitle() && !dialogOpen()) {
        if (r.code && r.code !== state.joined) { join(r.code); return; }
        if (r.code) box.back(r.host, () => join(r.code));
        else if (r.wait) box.say(`${r.host || 'Someone'} is setting the table for this call…`);
        else if (r.error) box.say('The call\'s table cannot be reached just now; trying again…', true);
        else box.offer(setTable);
      }
    }
    timer = setTimeout(poll, 4000);
  }
  async function setTable() {
    const r = await ask({ claim: true });
    if (r.code) { join(r.code); return; }
    if (r.wait) { box.say(`${r.host || 'Someone'} is setting the table for this call…`); return; }
    if (!r.host) { box.say('The call\'s table cannot be reached just now.', true); return; }
    page.together.open();
    // Keeps the right to set the table while the dialog is open (it lapses 45 seconds after).
    clearInterval(lease);
    lease = setInterval(() => { if (dialogOpen() && !state.opened) ask({ claim: true }); else clearInterval(lease); }, 15000);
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
      if (state.opened === code) return;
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
    autoSeat(msg, pick) {
      if (pending && Date.now() - pending.at < 4000) return;
      const s = seatFor(state.me.id, [...state.people.map((p) => p.id), state.me.id], new Set(msg.taken.map(([f]) => f)), msg.families.length);
      if (s === null) return;
      pending = { seat: s, at: Date.now() };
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
      const invite = el('button', { type: 'button', class: 'btn small' }, 'Invite to the call…');
      invite.addEventListener('click', () => sdk.commands.openInviteDialog().catch(() => page.toast('Discord did not open its invitations here.')));
      return el('div', { class: 'call-lobby' },
        el('p', { class: 'hint' }, msg.started
          ? (seated ? 'Everyone in this call plays at this table.' : 'You are watching this call\'s table: take over a cabinet the computer plays to join the game.')
          : full && !seated ? 'Every cabinet has a curator: you watch this one; the host can open a bigger table next time.'
            : 'Everyone in this call comes to this table: each sits at a free cabinet as they open Wunderkammer.'),
        el('ul', { class: 'call-people', id: 'call-people' }, ...peopleItems()),
        el('div', { class: 'actions' }, invite));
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
    back(host, fn) {
      line.textContent = `${host || 'Someone'}'s table is set for this call.`;
      line.classList.remove('error');
      actions.replaceChildren(btn('Back to the call\'s table', 'btn primary', fn));
    },
    people(n) { $('call-count').textContent = n > 1 ? `${n} people in this call have Wunderkammer open.` : n === 1 ? 'Only you have Wunderkammer open in this call so far.' : ''; },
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
