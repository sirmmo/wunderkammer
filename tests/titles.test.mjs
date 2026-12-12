// The works' words as text (js/titles.js): titles with escaped markup from the open collections
// ("Ceremonial Arrowhead (&lt;i&gt;Yanone&lt;/i&gt;)") are made plain once, at load, with their
// italics apart and escaped; nothing of the raw data reaches the page as markup; quick games deal,
// play and fingerprint as before; an imported find's title is cleaned too, its record untouched.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engineFromDir } from '../vendor/opencurator/src/node.js';
import { playGame } from '../vendor/opencurator/src/simulate.js';
import { decodeEntities, cleanText, cleanWork, cleanEngine, titleHTML } from '../js/titles.js';
import { esc } from '../js/util.js';
import { parseCollection, register, findsHash, strip } from '../js/finds.js';

const dir = new URL('../game/', import.meta.url).pathname;

test('escaped italics become plain text, with the italic words apart and escaped', () => {
  const c = cleanText('Ceremonial Arrowhead (&lt;i&gt;Yanone&lt;/i&gt;)');
  assert.equal(c.text, 'Ceremonial Arrowhead (Yanone)');
  assert.deepEqual(c.parts, [{ t: 'Ceremonial Arrowhead (', i: false }, { t: 'Yanone', i: true }, { t: ')', i: false }]);
  const w = cleanWork({ id: 'x', title: 'Ceremonial Arrowhead (&lt;i&gt;Yanone&lt;/i&gt;)' });
  assert.equal(titleHTML(w, esc), 'Ceremonial Arrowhead (<i>Yanone</i>)');
  assert.equal(JSON.stringify(w), '{"id":"x","title":"Ceremonial Arrowhead (Yanone)"}', 'the parts stay out of the record');
  // Entities, twice escaped, numeric; tags that are not italics dropped; scripts never come through as markup.
  assert.equal(decodeEntities('Fish &amp;amp; Chips &#233; &#x2014;'), 'Fish & Chips é —');
  const bad = cleanWork({ id: 'y', title: '&lt;img src=x onerror=alert(1)&gt;Vase <b>&lt;script&gt;</b> & <em>bowl</em>' });
  assert.equal(bad.title, 'Vase & bowl');
  assert.equal(titleHTML(bad, esc), 'Vase &amp; <i>bowl</i>');
  const plain = cleanWork({ id: 'z', title: 'A plain title, 1748' });
  assert.equal(titleHTML(plain, esc), 'A plain title, 1748');
  assert.equal(titleHTML({ title: 'Ben & Jerry <3' }, esc), 'Ben &amp; Jerry &lt;3');
});

test('every work of both sets is plain text once loaded, and quick games play exactly as before', async () => {
  const engine = cleanEngine(await engineFromDir(dir));
  for (const w of engine.game.works) for (const f of ['title', 'maker', 'medium', 'museum', 'credit', 'source_type', 'source_culture', 'source_place', 'source_medium']) assert.ok(typeof w[f] !== 'string' || !/<[a-z/]|&(#\d+|#x[\da-f]+|[a-z]+);/i.test(w[f]), `${w.id} ${f}: ${w[f]}`);
  const arrow = engine.work('met-23411');
  assert.equal(arrow.title, 'Ceremonial Arrowhead (Yanone)');
  assert.ok(!/[<&]/.test(arrow.source_type), `the source's own words too: ${arrow.source_type}`);
  assert.equal(engine.campaign.works.get('met-23411').title, 'Ceremonial Arrowhead (Yanone)', 'the campaign sees the same works');
  assert.match(titleHTML(arrow, esc), /<i>Yanone<\/i>/);
  // The recorded fingerprints of the quick game (tests/quick.test.mjs) hold with clean titles.
  const st = playGame(engine, 'golden-solo', ['planner']);
  assert.equal(engine.fingerprint(st), 'c2977e1a');
  assert.equal(engine.fingerprint(engine.newGame({ seed: 'cabinet-1748', players: ['You'] })), '3e0d4409');
  const long = cleanEngine(await engineFromDir(dir, { entry: 'long.toml' }));
  for (const w of long.game.works) assert.ok(!/<[a-z/]|&lt;/i.test(w.title), `${w.id}: ${w.title}`);
});

test('an imported find with markup in its title: clean on the page, its record and hash untouched', async () => {
  const engine = await engineFromDir(dir);
  const doc = JSON.parse(readFileSync(new URL('./fixtures/archaeodig-collection.json', import.meta.url), 'utf8'));
  doc.works[0].title = 'Sherd (&lt;i&gt;terra sigillata&lt;/i&gt;)';
  const { collection } = parseCollection(doc, engine.world);
  const rec = collection.works.find((w) => w.id === doc.works[0].id);
  const before = findsHash([rec]);
  register(engine, [rec]);
  assert.equal(engine.work(rec.id).title, 'Sherd (terra sigillata)');
  assert.equal(titleHTML(engine.work(rec.id), esc), 'Sherd (<i>terra sigillata</i>)');
  assert.equal(rec.title, 'Sherd (&lt;i&gt;terra sigillata&lt;/i&gt;)', 'the register keeps what it was given');
  assert.equal(findsHash([rec]), before);
  assert.equal(strip(rec).title, rec.title);
});
