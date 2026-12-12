// Excavated finds: a find register exported by ArchaeoDig (a sibling game, an archaeological
// excavation) as a "Wunderkammer collection" file, imported on this device and played with. This
// module is the rules of it, with no page in it (js/finds-ui.js is the page), so that the tests run
// it in Node:
//
//   parseCollection  reads and checks a file: its format, every find's fields, its tags (only
//                    Wunderkammer's own vocabulary, data/artworks.json's), its image (a small PNG or
//                    WebP data URI), its excavation record; what cannot be used is dropped or mapped,
//                    and every such change is reported, in Italian and in English
//   read/write       the imported registers, kept in this browser's localStorage (never uploaded)
//   newQuickGame     a game whose deck holds the finds: mixed in among the 2,000 works, or a dig's
//                    deck where every find is dealt
//   newCampaignWith  a campaign whose first museum finds them in its storeroom
//   loadQuick, loadCampaignWith   their saves, replayed
//   opendorfLink, realmFinds, importRealm   the finds of a realm of OpenDorf (a sibling game), dug in
//                    ArchaeoDig and handed on through localStorage (`opendorf.finds`), brought in
//                    when a player comes from the realm's Academy with ?from=opendorf
//
// Nothing changes for a game without finds: the finds enter a game only when the player turns them
// on, as `setup.finds` (the mode, the finds' ids and a hash of their data), and the save carries the
// finds' records (all but the images), so that it replays exactly even if the register is removed
// later. A game without them is dealt, played, saved and fingerprinted exactly as before. Online
// rooms never carry finds (the other browsers do not have them; see README.md).
import { checkWorks } from '../vendor/opencurator/src/game.js';
import { cleanWork } from './titles.js';
import { newGame, fingerprint } from '../vendor/opencurator/src/engine.js';
import { campaignContext, receive } from '../vendor/opencurator/src/campaign.js';
import { seedFrom, randInt } from '../vendor/opencurator/src/rng.js';

export const FORMAT = 'wunderkammer-collection';
export const FORMAT_VERSION = 1;
export const STORE_KEY = 'wunderkammer.finds';
export const MODES = ['mix', 'dig'];
export const FACETS = ['type', 'culture', 'era', 'place', 'subject', 'material'];

/** How much is taken: a file, the finds in it, the registers kept, an image, a line of text. */
export const LIMITS = { fileChars: 8_000_000, works: 300, collections: 20, finds: 600, image: 65_536, text: 200, long: 600 };

/** The ages and their years, as data/artworks.json's vocabulary has them (tests/finds.test.mjs checks): an unknown age is found from the year. */
export const ERAS = [['antiquity', -100000, 299], ['late-antiquity', 300, 599], ['middle-ages', 600, 1399], ['renaissance', 1400, 1599], ['baroque', 1600, 1699], ['early-18th', 1700, 1750]];
/** The last year of the classic set: a find made later has no age in Wunderkammer's vocabulary. */
export const LAST_YEAR = 1750;
/** A subject the register gives that Wunderkammer does not know becomes everyday life (most finds are). */
const SUBJECT_FALLBACK = 'everyday';
const FLAGS = ['excavated'];
const IMAGE = /^data:image\/(png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const ID = /^dig-[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/;

// ------------------------------------------------------------------------------------- words

/** Everything the import says, in Italian and in English. `{x}` is filled from the problem. */
export const WORDS = {
  it: {
    import: 'Importa un registro dei reperti',
    importing: 'Importa un registro dei reperti…',
    badge: 'Reperto di scavo',
    fictional: 'Ricostruzione immaginaria',
    'too-big': 'Il file è troppo grande ({size}): un registro può avere al massimo {max}.',
    'not-json': 'Il file non è JSON leggibile: {detail}.',
    'not-collection': 'Questo file non è una collezione per Wunderkammer (manca "format": "wunderkammer-collection").',
    version: 'Il registro è nella versione {version} del formato; questa Wunderkammer legge la versione 1. Aggiorna il gioco.',
    'no-works': 'Il registro non contiene reperti ("works" è vuoto o manca).',
    'too-many': 'Il registro contiene {n} reperti; se ne possono importare al massimo {max} per volta.',
    'none-valid': 'Nessun reperto del registro si può usare: vedi i motivi qui sotto.',
    'too-many-collections': 'Sono già conservati {max} registri: rimuovine uno prima di importarne un altro.',
    'too-many-finds': 'Con questo registro i reperti sarebbero {n}; se ne conservano al massimo {max}.',
    quota: 'Il browser non ha spazio per conservare questo registro (o non permette di salvare): nulla è stato importato.',
    'bad-id': 'Un reperto ha un identificativo non valido ({id}): deve iniziare con "dig-". Scartato.',
    duplicate: '{id} compare due volte: tenuto il primo.',
    'no-title': '{id}: manca il titolo. Scartato.',
    'no-date': '{id}: mancano gli anni. Scartato.',
    late: '{id}: datato dopo il {last}; Wunderkammer raccoglie opere fatte entro il {last}. Scartato.',
    'unknown-tag': '{id}: {facet} "{value}" non è nel vocabolario di Wunderkammer. Scartato.',
    'mapped-era': '{id}: l\'epoca "{value}" non è nel vocabolario; ricavata dagli anni: {to}.',
    'mapped-subject': '{id}: il soggetto "{value}" non è nel vocabolario; usato "{to}".',
    'no-excavation': '{id}: manca la scheda di scavo ("excavation"). Scartato.',
    'image-dropped': '{id}: l\'immagine non è un PNG o WebP in data URI entro {max} caratteri; il reperto resta, senza disegno.',
    replaced: 'Questo registro era già stato importato: sostituito.',
    imported: 'Importati {n} reperti da «{title}».',
    removed: 'Registro rimosso.',
    lede: 'Un registro dei reperti esportato da ArchaeoDig, il gioco di scavo, come collezione per Wunderkammer (un file .json). Viene letto qui, su questo dispositivo, e conservato in questo browser: non si carica nulla da nessuna parte. I suoi reperti possono poi entrare nel mazzo di una partita o nel magazzino di una campagna.',
    choose: 'Scegli il file…',
    drop: 'o trascinalo qui',
    reading: 'Lettura del file…',
    unreadable: 'Impossibile leggere il file.',
    kept: 'Registri importati',
    'none-kept': 'Nessun registro importato.',
    remove: 'Rimuovi',
    sure: 'Rimuovi: sicuro?',
    count: 'I tuoi reperti di scavo: {n}',
    finds: '{n} reperti',
    'left-out': '{n} esclusi o modificati:',
    online: 'I reperti restano su questo dispositivo: le partite online si giocano senza.',
    'quick-toggle': 'Porta i miei reperti di scavo',
    'quick-note': '{n} reperti da ArchaeoDig, da portare in questa partita.',
    'mode-mix': 'Mescolati al mazzo',
    'mode-mix-note': 'Mescolati alle 2.000 opere del mazzo: qualcuno arriverà, qualcuno no.',
    'mode-dig': 'Il mazzo dello scavo',
    'mode-dig-note': 'Ogni reperto viene distribuito, con abbastanza opere delle collezioni da completare la partita.',
    'camp-toggle': 'Reperti di scavo nel magazzino',
    'camp-note': '{n} reperti da ArchaeoDig aspettano nel magazzino del tuo museo dal primo turno; non vanno mai all\'asta.',
    'camp-alone': 'Solo per un museo giocato da soli.',
    'from-dig': 'Dallo scavo',
    record: 'Dati aperti: la scheda del reperto',
    mark: 'Reperto',
    'see-dig': 'ArchaeoDig ↗',
    'prov-line': 'Scavato da {excavator} a {site}, saggio {trench}, US {us}: dal registro dei reperti di ArchaeoDig, nel magazzino dal {year}.',
    'save-finds': 'Questa partita usa reperti di scavo: {n}.',
    'od-title': 'Dal tuo regno di OpenDorf',
    'od-offer': 'Reperti da {realm}: {n} reperti da {m} scavi. Li porti nel tuo museo?',
    'od-offer-1': 'Reperti da {realm}: {n} reperti da uno scavo. Li porti nel tuo museo?',
    'od-offer-lede': 'Li hai scavati in ArchaeoDig, tra le rovine del tuo regno. Entrano qui come registri importati, uno per scavo, col nome del regno: poi puoi portarli in una partita o nel magazzino di una campagna.',
    'od-bring': 'Portali nel museo',
    'od-later': 'Non ora',
    'od-none': 'Nessun reperto da {realm}, per ora: scava prima le sue rovine in ArchaeoDig.',
    'od-imported': 'Portati nel museo {n} reperti da {m} scavi di {realm}.',
    'od-imported-1': 'Portati nel museo {n} reperti da uno scavo di {realm}.',
    'od-skipped': '{n} scavi non portati:',
    'od-back': '← Torna al tuo regno',
    'od-back-tip': 'Torna a {realm}, in OpenDorf',
  },
  en: {
    import: 'Import a find register',
    importing: 'Import a find register…',
    badge: 'Excavated find',
    fictional: 'Fictional reconstruction',
    'too-big': 'The file is too big ({size}): a register may be at most {max}.',
    'not-json': 'The file is not readable JSON: {detail}.',
    'not-collection': 'This file is not a Wunderkammer collection ("format": "wunderkammer-collection" is missing).',
    version: 'The register is in version {version} of the format; this Wunderkammer reads version 1. Update the game.',
    'no-works': 'The register holds no finds ("works" is empty or missing).',
    'too-many': 'The register holds {n} finds; at most {max} can be imported at once.',
    'none-valid': 'None of the register\'s finds can be used: see why below.',
    'too-many-collections': '{max} registers are kept already: remove one before importing another.',
    'too-many-finds': 'With this register there would be {n} finds; at most {max} are kept.',
    quota: 'The browser has no room to keep this register (or does not allow saving): nothing was imported.',
    'bad-id': 'A find has an invalid id ({id}): it must begin with "dig-". Dropped.',
    duplicate: '{id} is there twice: the first is kept.',
    'no-title': '{id}: no title. Dropped.',
    'no-date': '{id}: no years. Dropped.',
    late: '{id}: dated after {last}; Wunderkammer collects works made by {last}. Dropped.',
    'unknown-tag': '{id}: {facet} "{value}" is not in Wunderkammer\'s vocabulary. Dropped.',
    'mapped-era': '{id}: the age "{value}" is not in the vocabulary; found from its years: {to}.',
    'mapped-subject': '{id}: the subject "{value}" is not in the vocabulary; "{to}" is used.',
    'no-excavation': '{id}: no excavation record ("excavation"). Dropped.',
    'image-dropped': '{id}: the image is not a PNG or WebP data URI within {max} characters; the find stays, with no drawing.',
    replaced: 'This register had been imported already: replaced.',
    imported: 'Imported {n} finds from “{title}”.',
    removed: 'Register removed.',
    lede: 'A find register exported by ArchaeoDig, the excavation game, as a Wunderkammer collection (a .json file). It is read here, on this device, and kept in this browser: nothing is uploaded anywhere. Its finds can then join a game\'s deck or a campaign\'s storeroom.',
    choose: 'Choose the file…',
    drop: 'or drop it here',
    reading: 'Reading the file…',
    unreadable: 'The file could not be read.',
    kept: 'Imported registers',
    'none-kept': 'No register imported yet.',
    remove: 'Remove',
    sure: 'Remove: sure?',
    count: 'Your excavated finds: {n}',
    finds: '{n} finds',
    'left-out': '{n} left out or changed:',
    online: 'The finds stay on this device: online rooms play without them.',
    'quick-toggle': 'Bring my excavated finds',
    'quick-note': '{n} finds from ArchaeoDig, to bring into this game.',
    'mode-mix': 'Mixed into the deck',
    'mode-mix-note': 'Mixed in among the 2,000 works of the deck: some may come, some not.',
    'mode-dig': 'A dig\'s deck',
    'mode-dig-note': 'Every find is dealt, with enough works of the collections to make up the game.',
    'camp-toggle': 'Excavated finds in the storeroom',
    'camp-note': '{n} finds from ArchaeoDig wait in your museum\'s storeroom from the first turn; they never go to auction.',
    'camp-alone': 'Only for a museum played alone.',
    'from-dig': 'From the dig',
    record: 'Open data: the find\'s own record',
    mark: 'Find',
    'see-dig': 'ArchaeoDig ↗',
    'prov-line': 'Excavated by {excavator} at {site}, trench {trench}, US {us}: from ArchaeoDig\'s find register, in the storeroom since {year}.',
    'save-finds': 'This game plays with excavated finds: {n}.',
    'od-title': 'From your OpenDorf realm',
    'od-offer': 'Finds from {realm}: {n} finds from {m} excavations. Bring them into your museum?',
    'od-offer-1': 'Finds from {realm}: {n} finds from one excavation. Bring them into your museum?',
    'od-offer-lede': 'You dug them in ArchaeoDig, in the ruins of your realm. They come in as imported registers, one for each dig, with the realm\'s name: then they can join a game or a campaign\'s storeroom.',
    'od-bring': 'Bring them into the museum',
    'od-later': 'Not now',
    'od-none': 'No finds from {realm} yet: dig its ruins in ArchaeoDig first.',
    'od-imported': 'Brought {n} finds from {m} excavations of {realm} into the museum.',
    'od-imported-1': 'Brought {n} finds from one excavation of {realm} into the museum.',
    'od-skipped': '{n} digs not brought in:',
    'od-back': '← Back to your realm',
    'od-back-tip': 'Back to {realm}, in OpenDorf',
  },
};

/** The language of the import's words: Italian in an Italian browser, else English (the game's). */
export function langOf(nav = globalThis.navigator) {
  try { return /^it\b/i.test(nav?.language || '') ? 'it' : 'en'; } catch { return 'en'; }
}

/** A problem ({ code, ...values }) or a word, in a language. */
export function say(p, lang = 'en') {
  const code = typeof p === 'string' ? p : p.code;
  const text = (WORDS[lang] || WORDS.en)[code] ?? WORDS.en[code] ?? code;
  return text.replace(/\{(\w+)\}/g, (m, k) => (typeof p === 'object' && p[k] !== undefined && p[k] !== null ? String(p[k]) : m));
}

// ------------------------------------------------------------------------------------- reading a register

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const str = (x, n = LIMITS.text) => (typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n) : typeof x === 'number' && Number.isFinite(x) ? String(x) : '');
const int = (x) => (typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 3_000_000 ? Math.round(x) : null);
const url = (x) => { const s = str(x, 300); return /^https?:\/\/[^\s"<>]+$/.test(s) ? s : ''; };
const kb = (n) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} MB` : `${Math.ceil(n / 1000)} KB`);
const eraOf = (year) => ERAS.find(([, a, b]) => year >= a && year <= b)?.[0] ?? null;

/** The facet's known values in a world (the quick game's: the classic vocabulary). */
function valuesOf(world, facet) {
  const f = world.facetById.get(facet);
  return f ? f.index : new Map();
}

/**
 * A file's text (or its parsed JSON), read and checked against `world` (the quick game's world:
 * the classic vocabulary). Returns { collection, errors, warnings }: `collection` is null when an
 * error stops the import; else { id, title, generator, built, source, works }, each work a
 * Wunderkammer work with its `excavation`, ready to be kept and played.
 */
export function parseCollection(input, world) {
  const errors = []; const warnings = [];
  const out = (collection = null) => ({ collection, errors, warnings });
  let doc = input;
  if (typeof input === 'string') {
    if (input.length > LIMITS.fileChars) { errors.push({ code: 'too-big', size: kb(input.length), max: kb(LIMITS.fileChars) }); return out(); }
    try { doc = JSON.parse(input); } catch (e) { errors.push({ code: 'not-json', detail: String(e.message || e).slice(0, 120) }); return out(); }
  }
  if (!isObj(doc) || doc.format !== FORMAT) { errors.push({ code: 'not-collection' }); return out(); }
  if (doc.version !== FORMAT_VERSION) { errors.push({ code: 'version', version: str(String(doc.version), 12) || '?' }); return out(); }
  if (!Array.isArray(doc.works) || !doc.works.length) { errors.push({ code: 'no-works' }); return out(); }
  if (doc.works.length > LIMITS.works) { errors.push({ code: 'too-many', n: doc.works.length, max: LIMITS.works }); return out(); }
  const seen = new Set();
  const works = [];
  for (const raw of doc.works) {
    const w = findOf(raw, world, warnings);
    if (!w) continue;
    if (seen.has(w.id)) { warnings.push({ code: 'duplicate', id: w.id }); continue; }
    seen.add(w.id);
    works.push(w);
  }
  if (!works.length) { errors.push({ code: 'none-valid' }); return out(); }
  works.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const src = isObj(doc.source) ? doc.source : {};
  const collection = {
    title: str(doc.title) || str(src.name) || 'ArchaeoDig',
    generator: str(doc.generator, 80), built: str(doc.built, 40),
    source: { name: str(src.name) || 'ArchaeoDig', url: url(src.url), licence: str(src.licence, 80), fictional: src.fictional === true },
    works,
  };
  // The same register (its title and finds) imported again keeps its id, and replaces the old copy.
  collection.id = `reg-${fingerprint([collection.title, works.map((w) => w.id)])}`;
  return out(collection);
}

/** One find of a register as a Wunderkammer work, or null (with the reason in `warnings`). */
function findOf(raw, world, warnings) {
  const rawId = isObj(raw) ? raw.id : undefined;
  if (typeof rawId !== 'string' || !ID.test(rawId)) { warnings.push({ code: 'bad-id', id: str(String(rawId ?? '?'), 60) || '?' }); return null; }
  const id = rawId;
  const title = str(raw.title);
  if (!title) { warnings.push({ code: 'no-title', id }); return null; }
  const ex = raw.excavation;
  if (!isObj(ex)) { warnings.push({ code: 'no-excavation', id }); return null; }
  const range = Array.isArray(ex.date_range) && ex.date_range.length === 2 ? ex.date_range.map(int) : [null, null];
  let ys = int(raw.year_start) ?? range[0] ?? int(raw.year);
  let ye = int(raw.year_end) ?? range[1] ?? int(raw.year);
  if (ys === null || ye === null) { warnings.push({ code: 'no-date', id }); return null; }
  if (ys > ye) [ys, ye] = [ye, ys];
  let year = int(raw.year);
  if (year === null || year < ys || year > ye) year = Math.round((ys + ye) / 2);
  if (ye > LAST_YEAR) { warnings.push({ code: 'late', id, last: LAST_YEAR }); return null; }
  // The tags: only Wunderkammer's own words. An unknown age comes from the years, an unknown
  // subject is everyday life; any other unknown tag drops the find.
  const given = isObj(raw.tags) ? raw.tags : {};
  const tags = {};
  for (const f of FACETS) {
    const v = typeof given[f] === 'string' ? given[f] : '';
    if (valuesOf(world, f).has(v)) { tags[f] = v; continue; }
    if (f === 'era') { tags.era = eraOf(year) ?? ERAS[0][0]; warnings.push({ code: 'mapped-era', id, value: v || '—', to: tags.era }); continue; }
    if (f === 'subject' && valuesOf(world, f).has(SUBJECT_FALLBACK)) { tags.subject = SUBJECT_FALLBACK; warnings.push({ code: 'mapped-subject', id, value: v || '—', to: SUBJECT_FALLBACK }); continue; }
    warnings.push({ code: 'unknown-tag', id, facet: f, value: str(v, 40) || '—' });
    return null;
  }
  let image = null;
  if (raw.image !== undefined && raw.image !== null && raw.image !== '') {
    if (typeof raw.image === 'string' && raw.image.length <= LIMITS.image && IMAGE.test(raw.image)) image = raw.image;
    else warnings.push({ code: 'image-dropped', id, max: LIMITS.image });
  }
  const prov = isObj(raw.provenance) ? raw.provenance : {};
  const coords = Array.isArray(ex.coords) && ex.coords.length === 3 && ex.coords.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 100_000) ? ex.coords.slice() : null;
  const recovered = ex.recovered === 'in-situ' || ex.recovered === 'sieve' ? ex.recovered : coords ? 'in-situ' : 'sieve';
  return {
    id, title, maker: str(raw.maker) || 'unknown',
    date: str(raw.date, 80), year, year_start: ys, year_end: ye, tags,
    medium: str(raw.medium, 120), museum: str(raw.museum) || 'ArchaeoDig', museum_url: '', accession: str(raw.accession, 80), credit: str(raw.credit),
    source: 'archaeodig', source_url: url(raw.source_url),
    qid: '', maker_qid: '', maker_ulan: '', maker_viaf: '',
    image, image_url: '', image_page: '', image_licence: image ? str(raw.image_licence, 40) || 'CC0' : '', image_credit: image ? str(raw.image_credit) || 'Rendered by ArchaeoDig' : '',
    set: 'excavated', rights: 'public domain', rights_reason: str(raw.rights_reason),
    // Only the flag "excavated": a find dug today carries no colonial, wartime or claimed past into the long campaign.
    provenance: { text: str(prov.text, LIMITS.long), from: str(prov.from, 100) || 'ArchaeoDig find register', flags: FLAGS.slice(), claim: null },
    excavation: {
      game: str(ex.game, 40) || 'archaeodig', site: str(ex.site, 100), site_name: str(ex.site_name), fictional: ex.fictional === true,
      wikidata: /^Q\d{1,12}$/.test(ex.wikidata || '') ? ex.wikidata : '', osm: /^(node|way|relation)\/\d{1,15}$/.test(ex.osm || '') ? ex.osm : '',
      trench: str(ex.trench, 40), us: str(ex.us, 20), us_type: str(ex.us_type, 40), us_interpretation: str(ex.us_interpretation),
      find: str(ex.find, 40), bag: str(ex.bag, 60), category: str(ex.category, 60),
      coords, recovered,
      date_range: range[0] !== null && range[1] !== null ? [Math.min(...range), Math.max(...range)] : [ys, ye],
      excavator: str(ex.excavator, 60), seed: str(ex.seed, 80), fingerprint: /^[0-9A-Za-z]{1,64}$/.test(ex.fingerprint || '') ? ex.fingerprint : '',
      deposit: str(ex.deposit),
    },
  };
}

// ------------------------------------------------------------------------------------- keeping them

/** The registers kept in this browser: [{ id, title, generator, built, source, imported, works }]. */
export function readCollections(storage = globalThis.localStorage) {
  try {
    const doc = JSON.parse(storage?.getItem(STORE_KEY) || 'null');
    return doc && doc.v === 1 && Array.isArray(doc.collections) ? doc.collections.filter((c) => isObj(c) && Array.isArray(c.works)) : [];
  } catch { return []; }
}

/** Keeps the registers; returns null, or the problem ({ code: 'quota' }) if the browser refuses. */
export function writeCollections(list, storage = globalThis.localStorage) {
  try {
    if (!list.length) storage.removeItem(STORE_KEY);
    else storage.setItem(STORE_KEY, JSON.stringify({ v: 1, collections: list }));
    return null;
  } catch { return { code: 'quota' }; }
}

/** The registers with `col` added (replacing an earlier import of it), or { error } if the limits forbid it. */
export function withCollection(list, col, imported = new Date().toISOString().slice(0, 10)) {
  const rest = list.filter((c) => c.id !== col.id);
  if (rest.length >= LIMITS.collections) return { error: { code: 'too-many-collections', max: LIMITS.collections } };
  const n = allFinds([...rest, col]).length;
  if (n > LIMITS.finds) return { error: { code: 'too-many-finds', n, max: LIMITS.finds } };
  return { list: [...rest, { ...col, imported }], replaced: rest.length < list.length };
}

export const withoutCollection = (list, id) => list.filter((c) => c.id !== id);

/** Every find of the registers, once each (the first register's copy of a find wins), by id. */
export function allFinds(list) {
  const seen = new Map();
  for (const c of list) for (const w of c.works) if (!seen.has(w.id)) seen.set(w.id, w);
  return [...seen.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** A find's record without its image: what the rules read, what a save keeps, what the hash covers. */
export const strip = (w) => { const { image, ...rest } = w; return rest; };
/** The hash of the finds a game plays with (FNV-1a over their records, as the engine's fingerprints). */
export const findsHash = (records) => fingerprint(records.map(strip));
export const isFind = (w) => !!(w && w.excavation && w.source === 'archaeodig');

/**
 * The finds a save played with: its own records (it keeps them, without the images), each with its
 * image from the registers kept here when the find there is the same. Throws if the records are not
 * those the game was played with.
 */
export function recordsOf(saved, list = []) {
  const f = saved.setup.finds;
  const recs = Array.isArray(saved.finds) ? saved.finds : [];
  if (findsHash(recs) !== f.hash || recs.map((w) => w.id).join('\n') !== f.ids.join('\n')) throw new Error('the save\'s finds are not those it was played with');
  const kept = new Map(allFinds(list).map((w) => [w.id, w]));
  return recs.map((w) => {
    const k = kept.get(w.id);
    return k && k.image && JSON.stringify(strip(k)) === JSON.stringify(w) ? { ...w, image: k.image } : { ...w, image: null };
  });
}

// ------------------------------------------------------------------------------------- in the game

/** The finds as an engine's works: checked against its world, with the derived facets (the continent) added. */
export function asWorks(world, records) {
  const errors = [];
  const works = checkWorks(world, records, errors);
  if (errors.length) throw new Error(errors[0]);
  return works;
}

/**
 * Makes the finds known to an engine (its works by id), so that its rules can score them and the
 * page show them. The deck is not touched: a game without finds never meets them.
 */
export function register(engine, records) {
  for (const w of asWorks(engine.world, records)) engine.works.set(w.id, cleanWork(w));
}

/**
 * The deck of a game with finds (the ids the engine shuffles). `mix`: the finds among the works of
 * the collections. `dig`: every find is dealt: the deck is the finds and as many works of the
 * collections as the table needs besides (chosen by the seed), so that it is used up exactly.
 */
export function quickDeck(engine, ids, mode, setup) {
  const base = engine.context.deckIds;
  if (mode === 'mix') return [...base, ...ids];
  if (mode !== 'dig') throw new Error(`no mode ${JSON.stringify(mode)}: ${MODES.join(' or ')}`);
  const D = engine.world.draft;
  const n = (setup.players || []).length || 1;
  const need = (n === 1 ? D.soloHand * D.picks : n * D.hand) * D.rounds;
  if (ids.length >= need) return ids.slice();
  const r = { rng: seedFrom(`${setup.seed}/finds`) };
  const pool = base.slice();
  const k = need - ids.length;
  for (let i = 0; i < k; i++) { const j = i + randInt(r, pool.length - i); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return [...ids, ...pool.slice(0, k)];
}

/** A new quick game with the finds (`mode`: mix or dig). The setup records them: `setup.finds`. */
export function newQuickGame(engine, setup, records, mode) {
  register(engine, records);
  const ids = records.map((w) => w.id);
  const st = newGame({ ...engine.context, deckIds: quickDeck(engine, ids, mode, setup) }, setup);
  st.setup.finds = { mode, ids, hash: findsHash(records) };
  return st;
}

/** A quick game's save: the engine's, and the finds' records when it has them. */
export function saveQuick(engine, st, records) {
  const s = engine.save(st);
  return st.setup.finds ? { ...s, finds: records.map(strip) } : s;
}

/** A quick game from its save: as the engine loads it, or (with finds) dealt from the same deck and replayed. */
export function loadQuick(engine, saved, list = []) {
  const f = saved.setup && saved.setup.finds;
  if (!f) return { st: engine.load(saved), records: null };
  const records = recordsOf(saved, list);
  register(engine, records);
  const st = newGame({ ...engine.context, deckIds: quickDeck(engine, f.ids, f.mode, saved.setup) }, saved.setup);
  st.setup.finds = { mode: f.mode, ids: f.ids.slice(), hash: f.hash };
  for (const cmd of saved.log) engine.apply(st, cmd);
  return { st, records };
}

/**
 * Makes the finds known to a campaign (and to its engine): its works by id, and each find's fame,
 * reckoned as the campaign reckons every work's. They never come onto the market: the campaign's
 * works for sale, expeditions and gifts are its own list (its context's `order`), which they are not in.
 */
export function registerCampaign(engine, records) {
  register(engine, records);
  const C = engine.campaign.context;
  const works = asWorks(engine.world, records);
  const fame = campaignContext({ ...engine.game, works: [...engine.game.works, ...works] }).fame;
  for (const w of works) {
    C.works.set(w.id, cleanWork(w));
    C.fame.set(w.id, fame.get(w.id));
    C.mapsOf?.delete(w.id);
  }
}

/** The finds come into the first museum's storeroom, excavated, when the campaign begins. */
function addFinds(engine, st, records) {
  const C = engine.campaign.context;
  st.setup.finds = { ids: records.map((w) => w.id), hash: findsHash(records) };
  for (const w of records) receive(C, st, 0, w.id, { how: 'excavated' });
}

/** A new campaign with the finds in the first museum's storeroom. */
export function newCampaignWith(engine, setup, records) {
  registerCampaign(engine, records);
  const st = engine.campaign.newCampaign(setup);
  addFinds(engine, st, records);
  return st;
}

/** A campaign's save, with the finds' records when it has them. */
export function saveCampaign(engine, st, records) {
  const s = engine.campaign.save(st);
  return st.setup.finds ? { ...s, finds: records.map(strip) } : s;
}

/**
 * A campaign's finds, made known again before it is loaded (from a snapshot, or replayed): the
 * records, or null when it has none.
 */
export function prepareCampaign(engine, saved, list = []) {
  if (!saved.setup || !saved.setup.finds) return null;
  const records = recordsOf(saved, list);
  registerCampaign(engine, records);
  return records;
}

/** A campaign from its save: as the engine loads it, or (with finds) founded again, the finds stored, and replayed. */
export function loadCampaignWith(engine, saved, list = []) {
  const c = engine.campaign;
  const records = prepareCampaign(engine, saved, list);
  if (!records) return { st: c.load(saved), records: null };
  const st = c.newCampaign(saved.setup);
  addFinds(engine, st, records);
  for (const cmd of saved.log) c.apply(st, cmd);
  return { st, records };
}

// ------------------------------------------------------------------------------------- from OpenDorf

/**
 * OpenDorf (https://ingmmo.com/opendorf/), a game of a realm's tiles, sends its players here from
 * its Academy: ?from=opendorf&realm=<realm seed>&realmName=<its name>&back=<the way back>. The finds
 * they dug in ArchaeoDig, in the realm's ruins, wait in localStorage (the three games share an
 * origin) under OPENDORF_KEY, written by ArchaeoDig:
 *   { v: 1, realms: { <realm>: { name, back, updated, digs: { <dig>: { site, name, updated, collection } } } } }
 * each collection exactly as ArchaeoDig's export makes it. They come in as registers like any
 * other, each checked by parseCollection, titled "<realm>: <site>", with an id of the realm and the
 * dig, so that coming again replaces them and never doubles them.
 */
export const OPENDORF_KEY = 'opendorf.finds';

/** The way back to the realm: an http(s) URL, else ''. */
export function safeUrl(x) {
  if (typeof x !== 'string' || !x || x.length > 2000) return '';
  try { const u = new URL(x); return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password ? u.href : ''; } catch { return ''; }
}

/** The link from OpenDorf (a query string or URLSearchParams): null, or { realm, realmName, back }. */
export function opendorfLink(search) {
  const q = search instanceof URLSearchParams ? search : new URLSearchParams(String(search || ''));
  if (q.get('from') !== 'opendorf') return null;
  return { realm: str(q.get('realm'), 120), realmName: str(q.get('realmName'), 60), back: safeUrl(q.get('back')) };
}

/**
 * The realm's digs in the hand-off, newest first: { name (the realm's), back, digs: [{ dig, site,
 * name, collection }] }, only the digs whose collection has finds; empty when there are none.
 */
export function realmFinds(realm, storage = globalThis.localStorage) {
  const none = { name: '', back: '', digs: [] };
  if (!realm) return none;
  let doc = null;
  try { doc = JSON.parse(storage?.getItem(OPENDORF_KEY) || 'null'); } catch { return none; }
  if (!isObj(doc) || doc.v !== 1 || !isObj(doc.realms) || !Object.hasOwn(doc.realms, realm)) return none;
  const r = doc.realms[realm];
  if (!isObj(r) || !isObj(r.digs)) return none;
  const digs = Object.entries(r.digs)
    .filter(([, d]) => isObj(d) && isObj(d.collection) && Array.isArray(d.collection.works) && d.collection.works.length)
    .sort((a, b) => String(b[1].updated || '').localeCompare(String(a[1].updated || '')))
    .map(([dig, d]) => ({ dig: str(dig, 120), site: str(d.site, 40), name: str(d.name, 60), collection: d.collection }));
  return { name: str(r.name, 60), back: safeUrl(r.back), digs };
}

/** A realm's dig, checked and labelled as a register: { collection, errors, warnings } (see parseCollection). */
export function realmCollection(realm, realmName, d, world) {
  const r = parseCollection(d.collection, world);
  if (!r.collection) return r;
  const site = d.name || str(d.collection.title) || d.dig;
  r.collection.title = str(`${realmName || realm}: ${site}`);
  r.collection.id = `reg-${fingerprint(['opendorf', realm, d.dig])}`;
  r.collection.opendorf = { realm, dig: d.dig };
  return r;
}

/**
 * Brings a realm's finds into the registers kept: each dig a register (an earlier import of the same
 * dig replaced). Returns { list, collections, finds, replaced, skipped: [{ dig, name, problems }] };
 * `list` is the registers to keep (the caller writes them).
 */
export function importRealm(list, realm, realmName, digs, world, imported = new Date().toISOString().slice(0, 10)) {
  let out = list.slice();
  let collections = 0; let finds = 0; let replaced = 0;
  const skipped = [];
  for (const d of digs) {
    const r = realmCollection(realm, realmName, d, world);
    if (!r.collection) { skipped.push({ dig: d.dig, name: d.name, problems: r.errors }); continue; }
    const w = withCollection(out, r.collection, imported);
    if (w.error) { skipped.push({ dig: d.dig, name: d.name, problems: [w.error] }); continue; }
    out = w.list;
    collections++; finds += r.collection.works.length;
    if (w.replaced) replaced++;
  }
  return { list: out, collections, finds, replaced, skipped };
}

// ------------------------------------------------------------------------------------- on the page

const escape = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The ribbon a find wears on its card: "Excavated find", and "Fictional reconstruction" when the dig is imagined. */
export function badgeHTML(w, lang = 'en', esc = escape) {
  if (!isFind(w)) return '';
  return `<span class="find-ribbon">${esc(say('badge', lang))}</span>${w.excavation.fictional ? `<span class="find-fiction">${esc(say('fictional', lang))}</span>` : ''}`;
}

/** A year for the dig's dates: BC before the common era. */
const yearText = (y, lang) => (y < 0 ? `${-y} ${lang === 'it' ? 'a.C.' : 'BC'}` : String(y));
const num = (x) => (Math.round(x * 100) / 100).toString().replace('-', '−');

/** The dig's record of a find, as the label's rows: [heading, html]. */
export function excavationRows(w, lang = 'en', esc = escape) {
  const x = w.excavation;
  const it = lang === 'it';
  const link = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>`;
  const site = [esc(x.site_name || x.site || '—'),
    x.wikidata ? link(`https://www.wikidata.org/wiki/${x.wikidata}`, `Wikidata ${x.wikidata} ↗`) : '',
    x.osm ? link(`https://www.openstreetmap.org/${x.osm}`, `OSM ${x.osm} ↗`) : ''].filter(Boolean).join(' · ');
  const us = [x.us !== '' ? `US ${esc(x.us)}` : '', x.us_type ? esc(x.us_type) : '', x.us_interpretation ? `<i>${esc(x.us_interpretation)}</i>` : ''].filter(Boolean).join(', ');
  const where = x.coords ? `x ${num(x.coords[0])} · y ${num(x.coords[1])} · z ${num(x.coords[2])} m` : (it ? 'dal setaccio (senza coordinate)' : 'from the sieve (no coordinates)');
  const how = x.recovered === 'sieve' ? (it ? 'al setaccio' : 'in the sieve') : (it ? 'in situ' : 'in situ');
  const rows = [
    [it ? 'Sito' : 'Site', `${site}${x.fictional ? ` <small class="find-fiction-note">(${esc(say('fictional', lang).toLowerCase())})</small>` : ''}`],
    [it ? 'Saggio' : 'Trench', esc(x.trench)],
    ['US', us],
    [it ? 'Reperto' : 'Find', [x.find ? esc(x.find) : '', x.bag ? `${it ? 'busta' : 'bag'} ${esc(x.bag)}` : '', x.category ? esc(x.category) : ''].filter(Boolean).join(' · ')],
    [it ? 'Posizione' : 'Position', where],
    [it ? 'Recuperato' : 'Recovered', how],
    [it ? 'Datazione' : 'Dated', x.date_range ? `${yearText(x.date_range[0], lang)}–${yearText(x.date_range[1], lang)}` : ''],
    [it ? 'Scavatore' : 'Excavator', esc(x.excavator)],
    [it ? 'Deposito' : 'Deposit', esc(x.deposit)],
    [it ? 'Scavo' : 'Dig', [x.seed ? `${it ? 'seme' : 'seed'} ${esc(x.seed)}` : '', x.fingerprint ? `<code>${esc(x.fingerprint)}</code>` : ''].filter(Boolean).join(' · ')],
  ];
  return rows.filter(([, v]) => v);
}

/** A find with no drawing: a plain engraved frame, "Excavated find · no drawing", as an SVG data URL. */
export function findPlaceholderUrl(lang = 'en') {
  const t = lang === 'it' ? ['REPERTO DI SCAVO', 'senza disegno'] : ['EXCAVATED FIND', 'no drawing'];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 360"><g fill="none" stroke="#c9a456" stroke-width="2"><rect x="16" y="16" width="268" height="328"/><rect x="44" y="44" width="212" height="272" stroke-width="1"/></g><g font-family="'IM Fell English', Georgia, serif" text-anchor="middle"><text x="150" y="176" fill="#f2e7cd" font-size="15" letter-spacing="1.5">${t[0]}</text><text x="150" y="200" fill="#8b715a" font-size="14" font-style="italic">${t[1]}</text></g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
