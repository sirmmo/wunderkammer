// The Discord Activity's pure parts (js/activity-core.js): knowing Discord's frame, the call's room
// id from its instance, the URL mappings (checked against the SDK's own rewriting), the call's
// people at the cabinets and on them, links, and the reloads that keep Discord's parameters. The
// whole Activity, in a fake Discord, is tests/activity/run.sh.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  APP_ID, MAPPINGS, activityParams, launchQuery, homeHref, roomCode, isRoomCode, proxied,
  displayName, signName, avatarUrl, seatFor, curatorFaces, seatsForCall, leavesGame, outsideHref, SITE, clientReferrer, overRooms, hostGone,
} from '../js/activity-core.js';
import { cleanName } from '../vendor/opencurator/src/table.js';

const LAUNCH = '?instance_id=i-1311111111111111111-gc-816974264108187708-900000000000000001&location_id=gc-816974264108187708-900000000000000001&launch_id=1&referrer_id=2&custom_id=&frame_id=fd3a1b&platform=desktop&guild_id=816974264108187708&channel_id=900000000000000001';

test('Discord\'s frame is known by its frame_id, instance_id and platform; any other page is not', () => {
  const a = activityParams(LAUNCH);
  assert.equal(a.instanceId, 'i-1311111111111111111-gc-816974264108187708-900000000000000001');
  assert.equal(a.frameId, 'fd3a1b');
  assert.equal(a.platform, 'desktop');
  assert.equal(a.guildId, '816974264108187708');
  assert.equal(activityParams(LAUNCH.replace('desktop', 'mobile')).platform, 'mobile');
  for (const s of ['', '?join=ABCDE', '?seed=cabinet-1&players=A,B', '?frame_id=x&platform=desktop', '?frame_id=x&instance_id=y', '?frame_id=x&instance_id=y&platform=tv']) assert.equal(activityParams(s), null, s);
});

test('reloads keep Discord\'s parameters inside the Activity, and the web\'s address is as it was', () => {
  const q = launchQuery(`${LAUNCH}&join=ABCDE&seed=x`);
  assert.ok(q.includes('frame_id=fd3a1b') && q.includes('instance_id=') && q.includes('platform=desktop') && q.includes('guild_id='));
  assert.ok(!q.includes('join=') && !q.includes('seed='));
  assert.equal(homeHref({ pathname: '/wunderkammer/', search: '?join=ABCDE' }), '/wunderkammer/');
  assert.equal(homeHref({ pathname: '/wunderkammer/', search: '' }, '#rules'), '/wunderkammer/#rules');
  assert.ok(homeHref({ pathname: '/', search: LAUNCH }).startsWith('/?'));
  assert.ok(activityParams(homeHref({ pathname: '/', search: LAUNCH }).slice(1)));
});

test('the call\'s room id: eight characters, the same for everyone in the instance, another for another', async () => {
  const id = 'i-1311111111111111111-gc-816974264108187708-900000000000000001';
  const a = await roomCode(id);
  assert.ok(isRoomCode(a), a);
  assert.equal(await roomCode(id), a);
  assert.notEqual(await roomCode(`${id}2`), a);
  assert.notEqual(await roomCode(id, '1'), a, 'another application, another room');
  // Never one of Lilienstern's own codes (five characters), and as Lilienstern cleans a code it stays.
  assert.equal(a.length, 8);
  assert.equal(a.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8), a);
  // A fixed vector, so that the service and any other client can derive it alike.
  assert.equal(await roomCode('i-test'), await roomCode('i-test'));
  const seen = new Set();
  for (let i = 0; i < 2000; i++) seen.add(await roomCode(`i-${i}`));
  assert.equal(seen.size, 2000, 'no collisions in two thousand instances');
});

test('the URL mappings rewrite as the SDK\'s patchUrlMappings does', async () => {
  const host = `${APP_ID}.discordsays.com`;
  globalThis.window = { location: { host, protocol: 'https:', origin: `https://${host}` } };
  const sdk = await import('../vendor/discord-sdk/sdk.mjs');
  const cases = [
    'wss://lilienstern.fantasymaps.org/ws',
    'https://wk-activity.fantasymaps.org/token',
    'https://wk-activity.fantasymaps.org/img/images.metmuseum.org/CRDImages/ad/web-large/DP1.jpg',
    'https://wk-activity.fantasymaps.org/room?x=1',
    'https://ingmmo.com/wunderkammer/data/artworks.json',
    `https://${host}/data/packs/index.json`,
  ];
  for (const u of cases) assert.equal(proxied(u, host), sdk.attemptRemap({ url: new URL(u), mappings: MAPPINGS }).toString(), u);
  assert.equal(proxied('wss://lilienstern.fantasymaps.org/ws', host), `wss://${host}/.proxy/lil/ws`);
  assert.equal(proxied('https://wk-activity.fantasymaps.org/token', host), `https://${host}/.proxy/wk/token`);
  assert.equal(proxied('https://ingmmo.com/x', host), 'https://ingmmo.com/x', 'other hosts are left alone');
  // The game's own server address is one of the mapped ones.
  const net = readFileSync(new URL('../js/net.js', import.meta.url), 'utf8');
  const server = /SERVER = '([^']+)'/.exec(net)[1];
  assert.ok(proxied(server, host).startsWith(`wss://${host}/.proxy/lil/`));
  delete globalThis.window;
});

test('the call at the lobby: everyone wants a different free cabinet; none when all are taken', () => {
  const ids = ['300000000000000003', '300000000000000001', '1000000000000000002', '300000000000000002'];
  const taken = new Set([0]);
  const seats = ids.map((id) => seatFor(id, ids, taken, 4));
  assert.ok(seats.every((s) => s !== null && !taken.has(s)));
  assert.deepEqual(seats, ids.map((id) => seatFor(id, [...ids].reverse(), taken, 4)), 'the same in every browser, whatever order Discord lists them');
  const three = ids.slice(0, 3).map((id) => seatFor(id, ids.slice(0, 3), new Set([0]), 4));
  assert.equal(new Set(three).size, 3, 'three people, three free cabinets: three different ones');
  assert.equal(seatFor(ids[0], ids, new Set([0, 1, 2, 3]), 4), null);
  assert.equal(seatFor('9', ids, new Set([0, 2]), 4) === 1 || seatFor('9', ids, new Set([0, 2]), 4) === 3, true, 'someone not yet in the list still gets a free one');
  assert.equal(seatsForCall(1), 2);
  assert.equal(seatsForCall(7), 7);
  assert.equal(seatsForCall(30), 20);
  assert.equal(seatsForCall(9, true), 4);
});

test('the call\'s faces on the cabinets signed with their names; no Discord default pictures', () => {
  const people = [
    { id: '300000000000000001', username: 'alice', global_name: 'Alice Ashmole', avatar: 'a'.repeat(32) },
    { id: '300000000000000002', username: 'bob', global_name: null, avatar: null, nickname: 'Bob of the Ark' },
    { id: '300000000000000003', username: 'c<a>rla', global_name: '  Carla   da   Verona  ', avatar: 'a_' + 'b'.repeat(32) },
  ];
  assert.equal(displayName(people[1]), 'Bob of the Ark', 'the server nickname first');
  assert.equal(displayName(people[0]), 'Alice Ashmole');
  for (const p of people) assert.equal(signName(displayName(p)), cleanName(displayName(p)), 'signed as OpenCurator signs');
  const faces = curatorFaces(['Alice Ashmole', 'The computer', 'bob of the ark', 'Carla da Verona', null], people);
  assert.equal(faces.get(0).avatar, `https://cdn.discordapp.com/avatars/300000000000000001/${'a'.repeat(32)}.png?size=64`);
  assert.equal(faces.has(1), false);
  assert.equal(faces.get(2).name, 'Bob of the Ark');
  assert.equal(faces.get(2).avatar, null, 'no picture of his own: none (the crest stays)');
  assert.ok(faces.get(3).avatar.includes('/a_'));
  assert.equal(faces.has(4), false);
  assert.equal(avatarUrl({ id: '1', avatar: 'x' }), null);
  assert.equal(avatarUrl({ id: '300000000000000001', avatar: '"><script>' }), null);
  assert.equal(avatarUrl({ id: '300000000000000001' }), null);
});

test('links that leave the game, and the Discord client kept across the frame\'s own reloads', () => {
  const o = `https://${APP_ID}.discordsays.com`;
  assert.equal(leavesGame('https://ingmmo.com/little-wonders/', o), true);
  assert.equal(leavesGame('https://www.wikidata.org/wiki/Q1', o), true);
  assert.equal(leavesGame('#rules', o), false);
  assert.equal(leavesGame('data/export/', o), false);
  assert.equal(leavesGame(`${o}/x`, o), false);
  assert.equal(leavesGame('blob:https://x/1', o), false);
  assert.equal(leavesGame('mailto:x@example.org', o), false);
  // What opens outside: other sites as they are, the terms and the privacy policy at the site's address.
  assert.equal(SITE, 'https://ingmmo.com/wunderkammer/');
  assert.equal(outsideHref('https://www.wikidata.org/wiki/Q1', o), 'https://www.wikidata.org/wiki/Q1');
  assert.equal(outsideHref(`${o}/terms.html`, o), 'https://ingmmo.com/wunderkammer/terms.html');
  assert.equal(outsideHref(`${o}/privacy.html?lang=it#it-online`, o), 'https://ingmmo.com/wunderkammer/privacy.html?lang=it#it-online');
  assert.equal(outsideHref('privacy.html', o), 'https://ingmmo.com/wunderkammer/privacy.html');
  assert.equal(outsideHref(`${o}/index.html`, o), null);
  assert.equal(outsideHref(`${o}/data/export/`, o), null);
  assert.equal(outsideHref('#rules', o), null);
  assert.equal(outsideHref('mailto:x@example.org', o), null);
  assert.deepEqual(clientReferrer('https://discord.com/', o, null), { use: 'https://discord.com/', keep: 'https://discord.com/' });
  assert.deepEqual(clientReferrer(`${o}/?frame_id=1`, o, 'https://discord.com/'), { use: 'https://discord.com/', keep: 'https://discord.com/' });
  assert.deepEqual(clientReferrer('', o, 'https://ptb.discord.com/'), { use: 'https://ptb.discord.com/', keep: 'https://ptb.discord.com/' });
  assert.deepEqual(clientReferrer(`${o}/`, o, null), { use: `${o}/`, keep: null });
});

test('the page loads the Activity only inside Discord, and the builds stay as they were', () => {
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.match(main, /if \(activityParams\(location\.search\)\) \{\s*import\('\.\/activity\.js'\)/);
  assert.doesNotMatch(main, /from '\.\/activity\.js'/, 'never a static import');
  const act = readFileSync(new URL('../js/activity.js', import.meta.url), 'utf8');
  assert.doesNotMatch(act, /from '\.\.\/vendor\/discord-sdk/, 'the SDK only by a dynamic import');
  assert.doesNotMatch(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), /discord/i, 'the offline copy never keeps it');
  assert.doesNotMatch(readFileSync(new URL('../tools/assemble.sh', import.meta.url), 'utf8'), /discord/i, 'Wavedash and itch builds carry no SDK');
  assert.match(readFileSync(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8'), /vendor\/discord-sdk/, 'the site does');
  // No Discord logos or artwork in the game: only the name.
  for (const f of ['index.html', 'style.css', 'js/activity.js']) assert.doesNotMatch(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), /embed\/avatars|discord.*\.svg|clyde/i, f);
});

test('the call\'s finished rooms: remembered, the latest few, never anything else', () => {
  assert.deepEqual(overRooms(null), []);
  assert.deepEqual(overRooms('not json'), []);
  assert.deepEqual(overRooms('{"a":1}'), []);
  assert.deepEqual(overRooms(null, 'ABCDE'), ['ABCDE']);
  assert.deepEqual(overRooms('["ABCDE"]', 'ABCDE'), ['ABCDE']);
  assert.deepEqual(overRooms('["ABCDE","x<y",3]', 'QWERT'), ['ABCDE', 'QWERT']);
  assert.deepEqual(overRooms('["ABCDE","QWERT"]', 'ABCDE'), ['QWERT', 'ABCDE']);
  assert.deepEqual(overRooms(JSON.stringify(['AAAAA', 'BBBBB', 'CCCCC']), 'DDDDD', 3), ['BBBBB', 'CCCCC', 'DDDDD']);
  assert.deepEqual(overRooms('[]', 'lower'), []);
});

test('a lobby whose host has gone before the game began', () => {
  assert.equal(hostGone({ started: false, taken: [[0, 'host', true], [1, 'you', false]] }), true);
  assert.equal(hostGone({ started: false, taken: [[0, 'host', false], [1, 'you', false]] }), false);
  assert.equal(hostGone({ started: true, taken: [[0, 'host', true], [1, 'you', false]] }), false);
  assert.equal(hostGone({ started: false, taken: [[0, 'you', true]] }), false);
  assert.equal(hostGone(null), false);
});
