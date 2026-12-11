// The finds of an OpenDorf realm (js/finds.js): the link from the realm's Academy read, the
// hand-off ArchaeoDig leaves in localStorage (`opendorf.finds`) read for that realm, and its digs
// brought in as registers labelled with the realm's name, never doubled when the player comes again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engineFromDir } from '../vendor/opencurator/src/node.js';
import {
  OPENDORF_KEY, opendorfLink, realmFinds, realmCollection, importRealm, safeUrl, readCollections, writeCollections, allFinds, say, WORDS, LIMITS,
} from '../js/finds.js';

const engine = await engineFromDir(new URL('../game/', import.meta.url).pathname);
const W = engine.world;
const sample = JSON.parse(readFileSync(new URL('./fixtures/archaeodig-collection.json', import.meta.url), 'utf8'));
const memory = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };

/** A dig's collection as ArchaeoDig exports it: the sample's finds, with the dig's own ids. */
const dig = (tag, n = 3) => { const c = structuredClone(sample); c.id = `archaeodig-${tag}`; c.title = `Finds from ${tag} (ArchaeoDig)`; c.works = c.works.slice(0, n).map((w) => ({ ...w, id: `${w.id}-${tag}` })); return c; };
const handoff = (realms) => JSON.stringify({ v: 1, realms });
const realmOf = (digs, extra = {}) => ({ name: 'Vallombrosa', back: 'https://ingmmo.com/opendorf/?realm=r1', updated: '2026-12-11T10:00:00.000Z', digs, ...extra });

test('the link from an OpenDorf realm\'s Academy is read; anything else is not one', () => {
  assert.deepEqual(opendorfLink('?from=opendorf&realm=r1&realmName=Vallombrosa&back=https%3A%2F%2Fingmmo.com%2Fopendorf%2F'), { realm: 'r1', realmName: 'Vallombrosa', back: 'https://ingmmo.com/opendorf/' });
  assert.equal(opendorfLink('?realm=r1'), null);
  assert.equal(opendorfLink(''), null);
  assert.equal(opendorfLink('?from=elsewhere&realm=r1'), null);
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', '/opendorf/', '//x.example/', 'ftp://ingmmo.com/', 'https://a:b@ingmmo.com/']) {
    assert.equal(opendorfLink(new URLSearchParams({ from: 'opendorf', realm: 'r1', back: bad })).back, '', bad);
    assert.equal(safeUrl(bad), '', bad);
  }
  const l = opendorfLink(new URLSearchParams({ from: 'opendorf', realm: 'r1', realmName: `<b>${'x'.repeat(100)}</b>\n` }));
  assert.equal(l.realmName.length, 60);
  assert.ok(!/\n/.test(l.realmName));
  for (const lang of ['it', 'en']) for (const k of ['od-title', 'od-offer', 'od-offer-lede', 'od-bring', 'od-later', 'od-none', 'od-imported', 'od-skipped', 'od-back', 'od-back-tip']) assert.ok(WORDS[lang][k], `${lang}: ${k}`);
  assert.equal(say({ code: 'od-offer', realm: 'Vallombrosa', n: 7, m: 2 }, 'en'), 'Finds from Vallombrosa: 7 finds from 2 excavations. Bring them into your museum?');
  assert.equal(say({ code: 'od-none', realm: 'Vallombrosa' }, 'it'), 'Nessun reperto da Vallombrosa, per ora: scava prima le sue rovine in ArchaeoDig.');
});

test('the realm\'s finds in the hand-off: its digs with finds, newest first; nothing when absent', () => {
  const mem = memory();
  assert.deepEqual(realmFinds('r1', mem), { name: '', back: '', digs: [] });
  mem.setItem(OPENDORF_KEY, '{oops');
  assert.deepEqual(realmFinds('r1', mem).digs, []);
  mem.setItem(OPENDORF_KEY, handoff({
    r1: realmOf({
      'r1-0-0': { site: 'harbour', name: 'Porto di Sotto', updated: '2026-12-11T09:00:00.000Z', collection: dig('a') },
      'r1-1-0': { site: 'wreck', name: 'Lo scafo', updated: '2026-12-11T10:00:00.000Z', collection: dig('b', 2) },
      'r1-2-0': { site: 'fen', name: 'Empty', updated: '2026-12-11T11:00:00.000Z', collection: { ...dig('c'), works: [] } },
      'r1-3-0': { site: 'fen', name: 'Broken', updated: '2026-12-11T11:00:00.000Z', collection: 'nope' },
    }),
    r2: realmOf({ 'r2-0-0': { site: 'villa', name: 'Villa', updated: 'x', collection: dig('z') } }, { name: 'Other' }),
  }));
  const r = realmFinds('r1', mem);
  assert.equal(r.name, 'Vallombrosa');
  assert.equal(r.back, 'https://ingmmo.com/opendorf/?realm=r1');
  assert.deepEqual(r.digs.map((d) => [d.dig, d.site, d.name]), [['r1-1-0', 'wreck', 'Lo scafo'], ['r1-0-0', 'harbour', 'Porto di Sotto']]);
  assert.deepEqual(realmFinds('r3', mem).digs, []);
  assert.deepEqual(realmFinds('', mem).digs, []);
  assert.deepEqual(realmFinds('__proto__', mem).digs, []);
  assert.deepEqual(realmFinds('constructor', mem).digs, []);
  // A way back kept in the hand-off is checked as the link's is.
  mem.setItem(OPENDORF_KEY, handoff({ r1: realmOf({}, { back: 'javascript:alert(1)' }) }));
  assert.equal(realmFinds('r1', mem).back, '');
});

test('importing a realm: each dig a register labelled with the realm\'s name, checked as any other; again, no duplicates', () => {
  const mem = memory();
  mem.setItem(OPENDORF_KEY, handoff({ r1: realmOf({
    'r1-0-0': { site: 'harbour', name: 'Porto di Sotto', updated: '2026-12-11T09:00:00.000Z', collection: dig('a') },
    'r1-1-0': { site: 'wreck', name: 'Lo scafo', updated: '2026-12-11T10:00:00.000Z', collection: dig('b', 2) },
  }) }));
  // A register imported by hand before stays as it is.
  const before = [{ id: 'reg-12345678', title: 'By hand', works: [{ ...sample.works[0], id: 'dig-by-hand' }] }];
  const { digs } = realmFinds('r1', mem);
  const one = realmCollection('r1', 'Vallombrosa', digs[0], W);
  assert.deepEqual(one.errors, []);
  assert.equal(one.collection.title, 'Vallombrosa: Lo scafo');
  assert.match(one.collection.id, /^reg-[0-9a-f]{8}$/);
  assert.deepEqual(one.collection.opendorf, { realm: 'r1', dig: 'r1-1-0' });
  const r = importRealm(before, 'r1', 'Vallombrosa', digs, W, '2026-12-11');
  assert.equal(r.collections, 2);
  assert.equal(r.finds, 5);
  assert.equal(r.replaced, 0);
  assert.deepEqual(r.skipped, []);
  assert.deepEqual(r.list.map((c) => c.title), ['By hand', 'Vallombrosa: Lo scafo', 'Vallombrosa: Porto di Sotto']);
  assert.ok(r.list.slice(1).every((c) => c.works.every((w) => w.set === 'excavated' && w.excavation && w.source === 'archaeodig')));
  assert.equal(allFinds(r.list).length, 6);
  assert.equal(writeCollections(r.list, mem), null);
  // Coming again, with a dig grown since and the realm renamed: the same registers, replaced.
  const grown = JSON.parse(mem.getItem(OPENDORF_KEY));
  grown.realms.r1.digs['r1-0-0'].collection = dig('a', 3);
  grown.realms.r1.digs['r1-1-0'].collection = dig('b', 3);
  mem.setItem(OPENDORF_KEY, JSON.stringify(grown));
  const again = importRealm(readCollections(mem), 'r1', 'Vallombrosa Nuova', realmFinds('r1', mem).digs, W, '2026-12-12');
  assert.equal(again.collections, 2);
  assert.equal(again.replaced, 2);
  assert.equal(again.list.length, 3);
  assert.deepEqual(again.list.map((c) => c.id).sort(), r.list.map((c) => c.id).sort());
  assert.deepEqual(again.list.slice(1).map((c) => c.title).sort(), ['Vallombrosa Nuova: Lo scafo', 'Vallombrosa Nuova: Porto di Sotto']);
  assert.equal(allFinds(again.list).length, 7);
  // The same dig seed in another realm is another register.
  const other = importRealm(again.list, 'r2', 'Altrove', [{ dig: 'r1-0-0', site: 'harbour', name: 'Porto', collection: dig('q') }], W);
  assert.equal(other.list.length, 4);
  // Nothing in the hand-off: nothing changes.
  const none = importRealm(again.list, 'r9', 'Nessuno', realmFinds('r9', mem).digs, W);
  assert.equal(none.collections, 0);
  assert.deepEqual(none.list, again.list);
});

test('a realm\'s dig that cannot come in is said so, and the others still come', () => {
  const bad = { ...dig('x'), format: 'something-else' };
  const late = dig('y', 1); late.works[0] = { ...late.works[0], year_start: 1800, year_end: 1900, year: 1850, excavation: { ...late.works[0].excavation, date_range: [1800, 1900] } };
  const digs = [
    { dig: 'd1', site: 'fen', name: 'Not a collection', collection: bad },
    { dig: 'd2', site: 'fen', name: 'Too late', collection: late },
    { dig: 'd3', site: 'wreck', name: 'Good', collection: dig('g') },
  ];
  const r = importRealm([], 'r1', 'Vallombrosa', digs, W);
  assert.equal(r.collections, 1);
  assert.deepEqual(r.skipped.map((s) => [s.dig, s.problems[0].code]), [['d1', 'not-collection'], ['d2', 'none-valid']]);
  // The registers' own limits hold: no more than LIMITS.collections.
  const full = Array.from({ length: LIMITS.collections }, (_, i) => ({ id: `reg-${String(i).padStart(8, '0')}`, title: `R${i}`, works: [] }));
  const f = importRealm(full, 'r1', 'Vallombrosa', [digs[2]], W);
  assert.equal(f.collections, 0);
  assert.equal(f.skipped[0].problems[0].code, 'too-many-collections');
});
