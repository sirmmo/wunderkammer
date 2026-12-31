// The Activity's headless smoke (tests/activity/run.sh starts what it needs): three people in one
// fake Discord call (parent.html), the game in each one's frame through the emulated proxy, a
// local Lilienstern and wunderkammer-activity. Checks the SDK's start (ready, authorize with
// `identify`, the code exchange, authenticate, the participants and their updates), the call's
// room (one sets the table, the others are brought to its lobby and seated), a pick made by all
// three, the faces on the cabinets, a reload that keeps the seat, links through
// openExternalLink, the image proxy, and that the page outside Discord never loads the SDK.
// Screenshots go to $SHOTS (default ./shots).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const SHOTS = process.env.SHOTS || 'shots';
mkdirSync(SHOTS, { recursive: true });
const GAME = 'https://127.0.0.1:18443/';
const instance = `i-${Date.now()}-gc-816974264108187708-900000000000000001`;
const browser = await chromium.launch({ args: ['--ignore-certificate-errors'] });
const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// A one-pixel picture for Alice's Discord avatar (the CDN, routed here).
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN4v6TjPwAHrgMQ6fM6/gAAAABJRU5ErkJggg==', 'base64');

async function person(user, { w = 1024, h = 576, platform = 'desktop', mobile = false } = {}) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: w, height: h + 24 }, ...(mobile ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
  await ctx.route('https://cdn.discordapp.com/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://localhost:3333/parent.html?user=${user}&instance=${instance}&platform=${platform}&w=${w}&h=${h}`);
  const frame = await (await page.waitForSelector('iframe')).contentFrame();
  return { user, page, frame, errors };
}
const shot = (p, name) => p.page.screenshot({ path: `${SHOTS}/${name}.png` });
const inFrame = (p, fn, arg) => p.frame.evaluate(fn, arg);
const until = async (p, fn, arg, ms = 15000) => { await p.frame.waitForFunction(fn, arg, { timeout: ms }); };

// ------------------------------------------------------------------------- outside Discord
{
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  const page = await ctx.newPage();
  const asked = [];
  page.on('request', (r) => asked.push(r.url()));
  await page.goto(GAME);
  await page.waitForFunction(() => /ready/.test(document.getElementById('loading').textContent), null, { timeout: 30000 });
  await wait(800);
  check(!asked.some((u) => u.includes('discord-sdk') || u.includes('/.proxy/')), 'outside Discord the SDK and the proxy are never asked for');
  check(await page.evaluate(() => !document.getElementById('call-box') && !document.body.classList.contains('is-activity') && !document.querySelector('.online-call').hidden), 'outside Discord the title page is as it was');
  await ctx.close();
}

// ------------------------------------------------------------------------- online on the web, as before: a code and a link
{
  const server = encodeURIComponent('wss://127.0.0.1:18443/.proxy/lil/ws');
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  const host = await ctx.newPage();
  await host.goto(`${GAME}?server=${server}`);
  await host.waitForFunction(() => /ready/.test(document.getElementById('loading').textContent), null, { timeout: 30000 });
  await host.evaluate(() => { document.getElementById('o-open').click(); document.getElementById('o-name').value = 'Webhost'; document.getElementById('o-host').click(); });
  await host.waitForFunction(() => document.querySelector('#lobby-box .code'), null, { timeout: 15000 });
  const code = await host.evaluate(() => document.querySelector('#lobby-box .code').textContent);
  const link = await host.evaluate(() => document.querySelector('.invite-link')?.value);
  check(/^[A-Z0-9]{5}$/.test(code) && link.endsWith(`?join=${code}`), `on the web a room still has a code and a link (${code})`);
  const guest = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage();
  await guest.addInitScript(() => localStorage.setItem('wunderkammer.name', 'Webguest'));
  await guest.goto(`${GAME}?server=${server}&join=${code}`);
  await guest.waitForFunction(() => document.querySelector('#lobby-box button[data-f]'), null, { timeout: 30000 });
  await guest.evaluate(() => document.querySelector('#lobby-box button[data-f]').click());
  await host.waitForFunction(() => document.querySelectorAll('#lobby-box .seatrow.taken').length === 2, null, { timeout: 10000 });
  await host.evaluate(() => document.getElementById('lobby-begin').click());
  const both = await Promise.all([host, guest].map((p) => p.waitForFunction(() => window.__wunderkammer.online && !document.getElementById('play').hidden, null, { timeout: 20000 }).then(() => true, () => false)));
  check(both.every(Boolean), 'and two browsers play it, with no Discord anywhere');
  await ctx.close();
}

// ------------------------------------------------------------------------- three people in a call
const alice = await person('alice');
await until(alice, () => document.querySelector('#call-box [data-set]'), null, 30000);
const rpcA = await alice.page.evaluate(() => window.__rpc);
for (const c of ['HANDSHAKE', 'AUTHORIZE', 'AUTHENTICATE', 'GET_ACTIVITY_INSTANCE_CONNECTED_PARTICIPANTS', 'SUBSCRIBE']) check(rpcA.seen.includes(c), `the SDK sent ${c}`);
check(JSON.stringify(rpcA.scopes) === '["identify"]', 'authorize asks for identify only');
check(await inFrame(alice, () => document.body.classList.contains('is-activity') && document.querySelector('.online-call').offsetParent === null), 'inside Discord: the call box instead of "Play online"');
const room = await inFrame(alice, () => window.__wunderkammer.activity?.room);
check(/^[A-HJ-NP-Z2-9]{8}$/.test(room || ''), `the call's room id is derived from the instance (${room})`);
await shot(alice, 'activity-title-desktop');

// A link to another site goes through Discord (and the game stays).
await inFrame(alice, () => document.getElementById('for-children').click());
await wait(400);
check((await alice.page.evaluate(() => window.__rpc.links)).some((u) => u.startsWith('https://ingmmo.com/little-wonders')), 'a link to another site opens with openExternalLink');
check(await inFrame(alice, () => !document.getElementById('start').hidden), 'and the game stays where it was');
// The terms and the privacy policy open outside too, at their address on the site.
await inFrame(alice, () => document.querySelector('.fine-print a[href="privacy.html"]').click());
await wait(400);
check((await alice.page.evaluate(() => window.__rpc.links)).includes('https://ingmmo.com/wunderkammer/privacy.html'), 'the privacy policy opens at ingmmo.com with openExternalLink');
check(await inFrame(alice, () => !document.getElementById('start').hidden && !/(terms|privacy)\.html$/.test(location.pathname)), 'and the frame keeps the game');

// The image proxy, through the emulated Discord proxy.
const img = await inFrame(alice, async () => {
  const a = await fetch('/.proxy/wk/img/images.metmuseum.org/CRDImages/ad/web-large/DP157241.jpg');
  const b = await fetch('/.proxy/wk/img/evil.example/x.jpg');
  return { a: a.status, type: a.headers.get('content-type'), b: b.status };
});
check(img.a === 200 && img.type === 'image/jpeg', `the image proxy serves an allowlisted image (${img.a} ${img.type})`);
check(img.b === 403, 'and refuses another host');

const bob = await person('bob');
const carla = await person('carla', { w: 390, h: 700, platform: 'mobile', mobile: true });
await until(bob, () => document.querySelector('#call-box [data-set]'), null, 30000);
await until(carla, () => document.querySelector('#call-box [data-set]'), null, 30000);
await until(alice, () => /3 people/.test(document.getElementById('call-count').textContent), null, 8000).then(() => check(true, 'participant updates reach the page (3 people in the call)'), () => check(false, 'participant updates reach the page'));
await shot(carla, 'activity-title-mobile');

// Alice sets the table: the dialog, with as many cabinets as the call has people.
await inFrame(alice, () => document.querySelector('#call-box [data-set]').click());
await until(alice, () => document.getElementById('o-setup').open);
check(await inFrame(alice, () => document.getElementById('o-seats').value === '3' && document.querySelector('#o-setup .o-half:last-child').hidden && document.querySelector('#o-setup .o-name').hidden), 'the dialog: three cabinets, no code, no name to type');
await until(bob, () => /setting the table/.test(document.getElementById('call-line').textContent), null, 8000).then(() => check(true, 'the others see that Alice is setting the table'), () => check(false, 'the others see that Alice is setting the table'));
await shot(alice, 'activity-dialog-desktop');
await inFrame(alice, () => { document.getElementById('o-pace').value = 'wait'; document.getElementById('o-host').click(); });
await until(alice, () => !document.getElementById('lobby').hidden && document.querySelector('#lobby-box .code'));

// Bob and Carla are brought to the lobby, and each sits at a free cabinet.
for (const p of [bob, carla]) {
  await until(p, () => !document.getElementById('lobby').hidden && document.querySelector('#lobby-box .seatrow.mine'), null, 20000)
    .then(() => check(true, `${p.user} is brought to the lobby and seated`), () => check(false, `${p.user} is brought to the lobby and seated`));
}
await until(alice, () => document.querySelectorAll('#lobby-box .seatrow.taken').length === 3, null, 10000).then(() => check(true, 'three cabinets taken'), () => check(false, 'three cabinets taken'));
check(await inFrame(alice, () => !document.querySelector('#lobby-box .invite-link') && document.querySelectorAll('#call-people li').length === 3), 'the lobby lists the call, with no invite link');
await shot(alice, 'activity-lobby-desktop');
await shot(carla, 'activity-lobby-mobile');
await inFrame(alice, () => document.querySelector('#call-lobby button, .call-lobby button')?.click());
await wait(300);
check((await alice.page.evaluate(() => window.__rpc.invites)) === 1, '"Invite to the call" opens Discord\'s invitations');

// Alice begins; everyone plays one pick.
await inFrame(alice, () => document.getElementById('lobby-begin').click());
for (const p of [alice, bob, carla]) await until(p, () => window.__wunderkammer.online && !document.getElementById('play').hidden, null, 20000);
check(true, 'the game starts for all three');
const names = await inFrame(alice, () => window.__wunderkammer.online.table.names);
await until(alice, () => window.__wunderkammer.online.table.names.filter(Boolean).length === 3, null, 10000).catch(() => {});
const signed = await inFrame(alice, () => window.__wunderkammer.online.table.names);
check(signed.includes('Alice Ashmole') && signed.includes('Bob') && signed.includes('Carla'), `the cabinets are signed with the Discord names (${JSON.stringify(signed)})`);
await until(bob, () => document.querySelector('#curators .face-wrap img.face'), null, 8000).then(() => check(true, 'Alice\'s Discord picture is on her cabinet in the bar'), () => check(false, 'Alice\'s Discord picture is on her cabinet'));
check(await inFrame(bob, () => document.querySelectorAll('#curators .face-wrap').length === 1), 'Bob and Carla, with no picture of their own, keep their crests');
const seatBob = await inFrame(bob, () => window.__wunderkammer.online.seat);
const pick = () => { const w = window.__wunderkammer; const st = w.state; const s = w.online.seat; w.select(st.hands[s][0]); w.hang(st.museums[s].cells.indexOf(null)); return s; };
for (const p of [alice, bob, carla]) await inFrame(p, pick);
await until(alice, () => window.__wunderkammer.state.pick === 1, null, 15000).then(() => check(true, 'the first pick is made by all three and the hands pass'), () => check(false, 'the first pick'));
await wait(500);
const fps = [];
for (const p of [alice, bob, carla]) fps.push(await inFrame(p, () => window.__wunderkammer.online.fingerprint()));
check(new Set(fps).size === 1, 'every browser plays the same game (one fingerprint)');
await shot(alice, 'activity-play-desktop');
await shot(carla, 'activity-play-mobile');

// Bob reloads the Activity: back at his own cabinet, the game rebuilt from the room's log.
await bob.frame.evaluate(() => location.reload());
await wait(1000);
bob.frame = await (await bob.page.waitForSelector('iframe')).contentFrame();
const back = await until(bob, () => window.__wunderkammer?.online && !document.getElementById('play').hidden, null, 30000).then(() => true, () => false);
check(back, 'after a reload Bob is back in the game');
if (!back) {
  await shot(bob, 'debug-reload');
  console.log(await inFrame(bob, () => ({ referrer: document.referrer, line: document.getElementById('call-line')?.textContent, lobby: document.getElementById('lobby-box')?.textContent.slice(0, 300), screens: [...document.querySelectorAll('.screen')].filter((x) => !x.hidden).map((x) => x.id), url: location.search })), bob.errors, await bob.page.evaluate(() => window.__rpc.seen.slice(-12)));
  process.exit(1);
}
check(await inFrame(bob, (s) => window.__wunderkammer.online.seat === s && window.__wunderkammer.state.pick === 1, seatBob), 'at the same cabinet, at the same pick');
check(await inFrame(bob, () => new URLSearchParams(location.search).has('frame_id') && !new URLSearchParams(location.search).has('join')), 'the frame keeps Discord\'s parameters and gets no room code');

// ------------------------------------------------------------------------- the end of the call's game
// The draft to its end (twenty picks, all three picking), then the call's table is free again: the
// end screen offers a new table and the title page, a reload lands on the title page, the finished
// room is never joined again, and a new table brings everyone (from the end screen and the title page).
const playOne = () => {
  const w = window.__wunderkammer;
  const o = w.online;
  if (!o || !document.getElementById('end').hidden || o.table.over) return 'over';
  if (o.hasChosen(o.seat)) return 'wait';
  const st = w.state;
  w.select(st.hands[o.seat][0]);
  w.hang(st.museums[o.seat].cells.indexOf(null));
  return 'picked';
};
const room1 = await inFrame(alice, () => window.__wunderkammer.online.code);
for (let i = 0; i < 400; i++) {
  const r = [];
  for (const p of [alice, bob, carla]) r.push(await inFrame(p, playOne).catch(() => 'wait'));
  if (r.every((x) => x === 'over')) break;
  await wait(150);
}
const allEnd = await Promise.all([alice, bob, carla].map((p) => until(p, () => !document.getElementById('end').hidden, null, 15000).then(() => true, () => false)));
check(allEnd.every(Boolean), 'the draft plays to its end for all three');
for (const p of [alice, bob, carla]) await until(p, () => !document.querySelector('#end .call-end').hidden && document.querySelector('#end .call-end [data-call=set]'), null, 10000).catch(() => {});
check(await inFrame(alice, () => !document.querySelector('#end .call-end').hidden && !!document.querySelector('#end .call-end [data-call=set]') && !!document.querySelector('#end .call-end [data-call=title]') && !document.getElementById('end-title-btn').hidden),
  'the end screen offers "Set a new table for this call" and "Back to the title page"');
check(await inFrame(alice, () => document.getElementById('again-btn').hidden && document.getElementById('same-btn').hidden), 'and no local "Another game" that would leave the call behind');
await shot(alice, 'activity-end-desktop');
await shot(carla, 'activity-end-mobile');
await inFrame(carla, () => document.querySelector('#end .call-end').scrollIntoView({ block: 'center' }));
await shot(carla, 'activity-end-mobile-box');
// The service: the call's table is free (the finished room is no longer its table).
const asked = await inFrame(alice, async () => {
  const a = window.__wunderkammer.activity;
  const r = await fetch('/.proxy/wk/room', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${a.access}` }, body: JSON.stringify({ room: a.room }) });
  return r.json();
});
check(!asked.code, `the call's table is free once the game is over (${JSON.stringify(asked)})`);
check(await inFrame(alice, (c) => window.__wunderkammer.activity.over.has(c) && JSON.parse(localStorage.getItem(`wunderkammer.discord.${window.__wunderkammer.activity.room}.over`)).includes(c), room1), 'the finished room is remembered on the device');

// Bob goes back to the title page from the end: "Set the table", not "Back to the call's table".
await inFrame(bob, () => document.querySelector('#end .call-end [data-call=title]').click());
await until(bob, () => !document.getElementById('start').hidden && document.querySelector('#call-box [data-set]'), null, 10000)
  .then(() => check(true, '"Back to the title page": the title page offers to set the table for the call'), () => check(false, '"Back to the title page": the title page offers to set the table'));
check(await inFrame(bob, () => !/Back to the call/.test(document.getElementById('call-box').textContent) && !window.__wunderkammer.together.net), 'and never the finished table');
// Bob reloads: the title page again, with "Set the table", not the finished room.
await bob.frame.evaluate(() => location.reload());
await wait(1000);
bob.frame = await (await bob.page.waitForSelector('iframe')).contentFrame();
await until(bob, () => document.querySelector('#call-box [data-set]'), null, 30000).then(() => check(true, 'a reload after the end lands on the title page with "Set the table"'), () => check(false, 'a reload after the end lands on the title page with "Set the table"'));
await wait(4500);   // a poll or more
check(await inFrame(bob, () => !document.getElementById('start').hidden && !window.__wunderkammer.together.net && document.getElementById('end').hidden), 'and stays there (the finished room is not joined)');
await shot(bob, 'activity-title-after-end');

// Alice sets a new table from the end screen: Carla (still at the end) and Bob (title page) are brought to it.
await inFrame(alice, () => document.querySelector('#end .call-end [data-call=set]').click());
await until(alice, () => document.getElementById('o-setup').open, null, 10000).then(() => check(true, '"Set a new table for this call" opens the dialog'), () => check(false, '"Set a new table for this call" opens the dialog'));
await until(carla, () => /setting a new table/.test(document.querySelector('#end .call-end .call-line').textContent), null, 10000)
  .then(() => check(true, 'Carla, at the end, sees that Alice is setting a new table'), () => check(false, 'Carla sees that Alice is setting a new table'));
await inFrame(alice, () => { document.getElementById('o-pace').value = 'wait'; document.getElementById('o-host').click(); });
await until(alice, () => !document.getElementById('lobby').hidden && document.querySelector('#lobby-box .code'), null, 15000);
const room2 = await inFrame(alice, () => window.__wunderkammer.together.net.code);
check(room2 && room2 !== room1, `a new room for the call (${room1} → ${room2})`);
for (const p of [bob, carla]) {
  await until(p, (c) => !document.getElementById('lobby').hidden && window.__wunderkammer.together.net?.code === c && document.querySelector('#lobby-box .seatrow.mine'), room2, 20000)
    .then(() => check(true, `${p.user} is brought to the new table and seated`), () => check(false, `${p.user} is brought to the new table and seated`));
}
check((await Promise.all([alice, bob, carla].map((p) => inFrame(p, () => window.__wunderkammer.together.net?.code)))).every((c) => c === room2), 'nobody is in the finished room');

// The host leaves before beginning: the others' lobby says so and offers a new table, which brings them all.
await alice.page.close();
await until(bob, () => document.getElementById('call-new-table'), null, 15000).then(() => check(true, 'the host gone, the lobby offers a new table for the call'), () => check(false, 'the host gone, the lobby offers a new table'));
await shot(carla, 'activity-lobby-host-gone-mobile');
await inFrame(bob, () => document.getElementById('call-new-table').click());
await until(bob, () => document.getElementById('o-setup').open, null, 10000);
await inFrame(bob, () => { document.getElementById('o-pace').value = 'wait'; document.getElementById('o-host').click(); });
await until(bob, () => !document.getElementById('lobby').hidden && document.querySelector('#lobby-box .code'), null, 15000);
const room3 = await inFrame(bob, () => window.__wunderkammer.together.net.code);
await until(carla, (c) => window.__wunderkammer.together.net?.code === c && document.querySelector('#lobby-box .seatrow.mine'), room3, 20000)
  .then(() => check(true, `Carla is brought from the hostless lobby to Bob's new table (${room3})`), async () => {
    check(false, 'Carla is brought to Bob\'s new table');
    console.log(await inFrame(carla, () => ({ net: window.__wunderkammer.together.net?.code, started: window.__wunderkammer.together.net?.started, screens: [...document.querySelectorAll('.screen')].filter((x) => !x.hidden).map((x) => x.id), lobby: document.getElementById('lobby-box').textContent.slice(0, 400), line: document.getElementById('call-line').textContent })), carla.errors.slice(-5));
    await shot(carla, 'debug-carla-room3');
  });
check(room3 !== room2 && room3 !== room1, 'a third room, neither of the others');

const errs = [alice, bob, carla].flatMap((p) => p.errors.map((e) => `${p.user}: ${e}`)).filter((e) => !/favicon|ERR_CERT|Failed to load resource/.test(e));
check(errs.length === 0, `no page errors${errs.length ? `: ${errs.slice(0, 5).join(' | ')}` : ''}`);
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED` : '\nall passed');
process.exit(failures.length ? 1 : 0);
