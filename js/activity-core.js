// Wunderkammer as a Discord Activity: the parts that need no SDK and no page, so that the tests can
// check them (tests/activity.test.mjs) and every build can carry them at no cost. js/activity.js
// does the rest, and is loaded only inside Discord.
//
// Inside Discord the game is a frame on https://<application id>.discordsays.com, whose every
// request goes through Discord's proxy: the page itself (the URL mapping `/`, ingmmo.com/wunderkammer)
// and, under /.proxy/, the mappings below (README.md, *Discord*, has the table for the Developer
// Portal). The room of a call is the Activity's instance: everyone who opens Wunderkammer in the
// same voice channel shares its `instance_id`, and so its room, without a code.

/** The Discord application (public, as is its key). */
export const APP_ID = '1588084298362261668';
/** The server's Discord guild for testing (docs only: the Activity works in any guild). */
export const TEST_GUILD = '816974264108187708';

/** Where each of the game's other hosts is reached inside Discord: `/.proxy/<prefix>` on the Activity's own host. */
export const MAPPINGS = [
  // Lilienstern's room server (wss://lilienstern.fantasymaps.org/ws).
  { prefix: '/.proxy/lil', target: 'lilienstern.fantasymaps.org' },
  // Our small service: the OAuth2 code exchange, the call's room, the image proxy.
  { prefix: '/.proxy/wk', target: 'wk-activity.fantasymaps.org' },
];
/** The service's routes, as the page calls them (same-origin, through the proxy). */
export const SERVICE = '/.proxy/wk';

/**
 * The Activity's launch parameters, from the page's query string, or null outside Discord.
 * Discord opens the frame with `frame_id`, `instance_id` and `platform` (desktop or mobile), and
 * the guild's and channel's ids; the SDK needs the first three, so without them this is not Discord.
 */
export function activityParams(search) {
  const q = new URLSearchParams(search || '');
  const frameId = q.get('frame_id');
  const instanceId = q.get('instance_id');
  const platform = q.get('platform');
  if (!frameId || !instanceId || (platform !== 'desktop' && platform !== 'mobile')) return null;
  return { frameId, instanceId, platform, guildId: q.get('guild_id'), channelId: q.get('channel_id') };
}

/** The query parameters Discord gave the frame, to keep on every reload (else the SDK cannot start). */
const KEEP = ['frame_id', 'instance_id', 'platform', 'guild_id', 'channel_id', 'location_id', 'referrer_id', 'custom_id', 'mobile_app_version'];
export function launchQuery(search) {
  const q = new URLSearchParams(search || '');
  const out = new URLSearchParams();
  for (const k of KEEP) if (q.has(k)) out.set(k, q.get(k));
  const s = out.toString();
  return s ? `?${s}` : '';
}

/**
 * The address to reload the page at, for "back to the title page": the path alone on the web
 * (as the game always did), the path and Discord's parameters inside an Activity.
 */
export function homeHref(loc = globalThis.location, hash = '') {
  const q = activityParams(loc.search) ? launchQuery(loc.search) : '';
  return `${loc.pathname}${q}${hash}`;
}

// The call's room id: eight characters of Lilienstern's alphabet for room codes (letters and
// digits, upper case), from a SHA-256 of the application and the instance. Lilienstern's own codes
// are five characters of it, so this one can never be taken for one of them; it names the call's room at our
// service, which keeps the Lilienstern code of the room the call plays in (Lilienstern makes its
// codes itself). Base 32 without 0, 1, I and O, which read alike.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export async function roomCode(instanceId, appId = APP_ID) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`wunderkammer/${appId}/${instanceId}`)));
  let out = '';
  let acc = 0;
  let bits = 0;
  for (const b of bytes) {
    acc = (acc << 8) | b;
    bits += 8;
    while (bits >= 5 && out.length < 8) { bits -= 5; out += ALPHABET[(acc >> bits) & 31]; }
    acc &= 0xff;
    if (out.length === 8) break;
  }
  return out;
}
export const isRoomCode = (s) => /^[A-HJ-NP-Z2-9]{8}$/.test(String(s || ''));

/**
 * Rewrites a URL as the SDK's patchUrlMappings does (vendor/discord-sdk): a URL on one of the
 * mapped hosts goes to `<scheme>://<this host>/.proxy/<prefix>/<its path>`, its query kept; any
 * other is left as it is. The SDK patches fetch, XMLHttpRequest and WebSocket with the same rule;
 * this one is for the code that wants to say where it connects (and for the tests).
 */
export function proxied(url, host, mappings = MAPPINGS) {
  const u = new URL(url);
  for (const m of mappings) {
    if (u.host !== m.target) continue;
    const path = u.pathname.replace(/^\//, '');
    return `${u.protocol}//${host}${m.prefix}/${path}${u.search}`;
  }
  return u.href;
}

/** The name a participant goes by in the call: the server nickname, the display name, the username. */
export const displayName = (p) => String((p && (p.nickname || p.global_name || p.username)) || '').trim();
/** As the game signs a cabinet (OpenCurator's cleanName: no markup, no control characters, 24 letters). */
export const signName = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);

/**
 * A participant's picture, when they have one of their own: Discord's CDN, 64 pixels. Without one,
 * null (the cabinet's crest stays: Discord's default pictures are its own artwork, not ours to show).
 */
export function avatarUrl(p, size = 64) {
  if (!p || !p.id || !p.avatar || !/^(a_)?[0-9a-f]{32}$/.test(p.avatar) || !/^\d{5,25}$/.test(p.id)) return null;
  return `https://cdn.discordapp.com/avatars/${p.id}/${p.avatar}.png?size=${size}`;
}

/** Discord ids are numbers too long for a double: compared by length, then as text. */
const byId = (a, b) => (a.length - b.length) || (a < b ? -1 : a > b ? 1 : 0);

/**
 * Which cabinet a participant takes in the lobby, before the game: the call's people in the order
 * of their ids (every browser sees the same order), each wanting the free cabinet of their rank, so
 * that people who join at once seldom ask for the same one; null when every cabinet is taken (then
 * they watch the lobby, or take over a cabinet once the game is under way, as anyone online can).
 * If two ask for one anyway, the room gives it to one, and the other asks again (js/activity.js).
 */
export function seatFor(meId, participantIds, taken, seats) {
  const free = [];
  for (let s = 0; s < seats; s++) if (!taken.has(s)) free.push(s);
  if (!free.length) return null;
  const ids = [...new Set(participantIds.map(String))].sort(byId);
  let rank = ids.indexOf(String(meId));
  if (rank < 0) rank = ids.length;
  return free[rank % free.length];
}

/**
 * The call's faces on the game's curators: for each seat whose cabinet is signed with the name a
 * participant goes by, that participant's name and picture. A cabinet signed with a name nobody in
 * the call has (the computer's, a player from outside the call) gets none. Two people with one
 * name: the first in the call's order.
 */
export function curatorFaces(seatNames, participants) {
  const byName = new Map();
  for (const p of [...participants].sort((a, b) => byId(String(a.id), String(b.id)))) {
    const n = signName(displayName(p)).toLowerCase();
    if (n && !byName.has(n)) byName.set(n, p);
  }
  const faces = new Map();
  seatNames.forEach((name, seat) => {
    const p = name ? byName.get(signName(name).toLowerCase()) : null;
    if (p) faces.set(seat, { id: p.id, name: displayName(p), avatar: avatarUrl(p) });
  });
  return faces;
}

/** How many cabinets a table for the call starts with: everyone in it, at least two; the draft seats up to twenty, the campaign four. */
export const seatsForCall = (people, campaign = false) => Math.max(2, Math.min(campaign ? 4 : 20, people | 0));

/** Whether a link leaves the game (another site: inside Discord it opens only through Discord, which asks first). */
export function leavesGame(href, origin) {
  try {
    const u = new URL(href, origin);
    return /^https?:$/.test(u.protocol) && u.origin !== origin;
  } catch { return false; }
}

/** The game's public site, where its pages have their lasting addresses. */
export const SITE = 'https://ingmmo.com/wunderkammer/';
/** The game's own pages that are read, not played: the terms and the privacy policy. */
const PAGES = /(^|\/)(terms|privacy)\.html$/;

/**
 * Where a link opens outside the game, or null when it stays inside: another site as it is; the
 * terms and the privacy policy at their public address on the site (in the Activity's frame they
 * would replace the game, and their way back would lose Discord's parameters).
 */
export function outsideHref(href, origin) {
  if (leavesGame(href, origin)) return new URL(href, origin).href;
  try {
    const u = new URL(href, `${origin}/`);
    const m = u.origin === origin && PAGES.exec(u.pathname);
    return m ? `${SITE}${m[2]}.html${u.search}${u.hash}` : null;
  } catch { return null; }
}

/**
 * The Discord client the SDK answers. The SDK posts to `document.referrer`, the page that framed
 * the game; but a page that reloads itself (back to the title page, a reload) has itself as its
 * referrer, and the SDK would then talk to nobody. So the client's address is kept for the frame's
 * session, and given back when the referrer is the game's own: `use` is the referrer the SDK
 * should see, `keep` what to remember.
 */
export function clientReferrer(referrer, origin, kept) {
  let own = !referrer;
  try { own = own || new URL(referrer).origin === origin; } catch { own = true; }
  if (!own) return { use: referrer, keep: referrer };
  return { use: kept || referrer || '', keep: kept || null };
}

/**
 * The call's rooms whose games are over, as this device remembers them (the latest `keep`, kept
 * with the call's room id, so a reload or a relaunch in the same call knows them too): such a room
 * is never the call's table again (js/activity.js; the service remembers them as well, `done`).
 * `text` is what was kept (JSON, or nothing); `add` a room just over. Answers the list to keep.
 */
export function overRooms(text, add = null, keep = 8) {
  let list = [];
  try { const v = JSON.parse(text || '[]'); if (Array.isArray(v)) list = v.filter((c) => typeof c === 'string' && /^[A-Z0-9]{4,8}$/.test(c)); } catch { /* nothing kept */ }
  if (add && /^[A-Z0-9]{4,8}$/.test(add)) list = [...list.filter((c) => c !== add), add];
  return list.slice(-keep);
}

/** Whether the host of a room's lobby has gone (their seat taken and away) before the game began: the call needs another table. */
export const hostGone = (msg) => !!msg && !msg.started && msg.taken.some(([, who, gone]) => who === 'host' && gone);
