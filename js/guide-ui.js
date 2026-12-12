// The in-line guide on the page (its words and rules are js/guide.js): a strip that says what to
// do now and ticks each step as the player does it, with a "Show" beside each step that lights the
// real control; the first game's walkthrough (and the first campaign's), shown in the same strip
// while the control it speaks of is outlined; the "?" beside the game's own words (the tally, the
// goal cards, the gazette, the rehang, the hand, the plan; in the campaign the quality, the
// building, the vogue, the trustees' wishes, the storeroom or the fair, the auction, the world,
// the questions, the reputation); and the switch, "Guide: on/off", on by default, in the menus and
// on the title page.
//
// Where it sits: never over a control or a work. In a game on a wide screen it heads the side
// column; on a narrow one it is a row between the bar and the plan (on a phone a one-line strip
// that opens); in the campaign a row under the tabs; at the end, above the standings. Everything
// it does is the page's: it reads the state, switches a tab or opens a drawer, and never sends a
// command, so the game, its saves and the online rooms are exactly as without it.
import { el } from './util.js';
import { langOf } from './finds.js';
import { t, parts, readPrefs, writePrefs, quickView, campaignView, guideModel, current, TOURS, tourDone } from './guide.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['play', 'end', 'campaign', 'c-end'];

/**
 * `quick()`: the quick game ({ engine, st, ui, online, picked, finds }) or null; `campaign()`: the
 * campaign's handle; `relayout()`: redraws the screen in play when the guide changes size.
 */
export function initGuide({ quick, campaign, relayout }) {
  const lang = langOf();
  const say = (k, v) => t(lang, k, v);
  const prefs = readPrefs();
  const wideQ = matchMedia('(min-width: 901px)');
  const phoneQ = matchMedia('(max-width: 560px)');
  const touchy = matchMedia('(hover: none), (pointer: coarse)');
  let tour = null;                         // { kind, i, base }: the walkthrough under way
  let mem = { key: null, questions: false }; // whether questions were waiting this turn
  let lastView = null;
  let lastSig = '';
  const strip = el('section', { class: 'guide', role: 'region', 'aria-label': say('ui.region'), id: 'guide' });
  if (lang !== 'en') strip.setAttribute('lang', lang);

  // ----------------------------------------------------------------------------------- what is shown

  const screen = () => SCREENS.find((s) => $(s) && !$(s).hidden) || null;

  function viewOf(scr) {
    if (scr === 'play' || scr === 'end') {
      const q = quick();
      if (!q || !q.st) return null;
      return quickView(q.engine, q.st, q.ui, { online: !!q.online, picked: q.picked, touch: touchy.matches, screen: scr, finds: q.finds, seat: q.ui.seat });
    }
    const h = campaign();
    if (!h || !h.state) return null;
    const st = h.state;
    const on = h.online;
    let era = null;
    try { era = h.long ? h.engine.campaign.era(st)?.short || null : null; } catch { /* */ }
    return campaignView(st, h.ui, {
      seat: h.seat, long: h.long, online: !!on && !on.local, local: !!(on && on.local), ended: !!(on && on.ended),
      chosen: !!(on && on.fairChoice && on.fairChoice(h.seat)), screen: scr, era, finds: !!st.setup?.finds,
    });
  }

  /** The values the "?" texts need: the solo target and its ranks. */
  function termVars() {
    const W = quick()?.engine?.world;
    const ranks = (W?.solo?.ranks || []).filter((r) => r.at > 0).map((r) => `${r.at}, ${r.name.replace(/^A /, 'a ')}`).join('; ');
    return { target: W?.solo?.target ?? '', ranks };
  }

  /** Where the strip goes now: the side column (a game on a wide screen), else the row of its screen. */
  function mountOf(scr) {
    if (scr === 'play') return wideQ.matches ? { parent: $('side'), first: true } : { parent: $('gd-play') };
    if (scr === 'end') return { parent: $('gd-end') };
    if (scr === 'campaign') return { parent: $('gd-camp') };
    if (scr === 'c-end') return { parent: $('gd-cend') };
    return null;
  }

  function update() {
    document.body.classList.toggle('guide-off', !prefs.on);
    const scr = screen();
    const v = scr && prefs.on ? viewOf(scr) : null;
    if (!v) { strip.remove(); clearGlow(); lastView = null; lastSig = ''; return; }
    lastView = v;
    const kind = v.mode === 'quick' ? 'quick' : 'campaign';
    if (kind === 'campaign') {
      const key = `${v.turn}`;
      if (mem.key !== key) mem = { key, questions: v.questions > 0 };
      else if (v.questions > 0) mem.questions = true;
    }
    walk(kind, scr, v);
    const at = mountOf(scr);
    if (at && at.parent) {
      if (strip.parentElement !== at.parent) { if (at.first) at.parent.prepend(strip); else at.parent.append(strip); }
      else if (at.first && at.parent.firstElementChild !== strip) at.parent.prepend(strip);
    }
    strip.classList.toggle('in-side', scr === 'play' && wideQ.matches);
    // Drawn again only when it changes, so that a focused button keeps its focus.
    const model = tour ? null : guideModel(v, mem);
    const sig = JSON.stringify([scr, model, tour && [tour.kind, tour.i, v.fair, v.solo], prefs.open, phoneQ.matches, wideQ.matches]);
    if (sig !== lastSig || !strip.firstChild) { lastSig = sig; if (tour) drawTour(v); else draw(model, v); }
    if (tour) glow(TOURS[tour.kind][tour.i]);
    decorate();
  }

  // ----------------------------------------------------------------------------------- the strip

  /** A text with its "?" marks made buttons. */
  function rich(text, cls = 'gd-text') {
    const span = el('span', { class: cls });
    for (const p of parts(text)) span.append(p.term ? termButton(p.term) : p.text);
    return span;
  }

  function draw(model, v) {
    const now = current(model);
    const open = !phoneQ.matches || prefs.open;
    strip.className = `guide${strip.classList.contains('in-side') ? ' in-side' : ''}${open ? ' is-open' : ''}`;
    strip.dataset.phase = model.phase;
    const toggle = el('button', { type: 'button', class: 'gd-toggle', 'aria-pressed': 'true', title: say('ui.on.title') }, say('ui.on'));
    toggle.addEventListener('click', () => setOn(false));
    const fold = el('button', { type: 'button', class: 'gd-fold', 'aria-expanded': String(open), 'aria-controls': 'gd-steps', title: say('ui.steps') }, open ? '▴' : '▾');
    fold.addEventListener('click', () => { prefs.open = !prefs.open; writePrefs(prefs); update(); relayout(); });
    const bar = el('div', { class: 'gd-bar' }, el('span', { class: 'gd-title' }, say(model.title.key, model.title.vars)));
    for (const l of model.lines) bar.append(rich(say(l.key, l.vars), 'gd-line'));
    bar.append(toggle, fold);
    // On a phone, closed: the step to do now, in one line, with its "Show" and the way to open the rest.
    const k = model.steps.indexOf(now);
    const nowRow = el('div', { class: 'gd-now' }, el('span', { class: 'gd-tick' }, now.done ? '✓' : String(k + 1)), rich(say(now.key, now.vars)), showButton(now.show));
    const more = el('button', { type: 'button', class: 'gd-fold', 'aria-expanded': 'false', 'aria-controls': 'gd-steps', title: say('ui.more') }, `${say('ui.steps')} ▾`);
    more.addEventListener('click', () => { prefs.open = true; writePrefs(prefs); update(); relayout(); });
    nowRow.append(more);
    const ol = el('ol', { class: 'gd-steps', id: 'gd-steps' });
    model.steps.forEach((s, i) => {
      const li = el('li', { class: `gd-step${s.done ? ' done' : ''}${s.opt ? ' opt' : ''}${s === now ? ' now' : ''}`, 'data-step': s.key });
      li.append(el('span', { class: 'gd-tick', 'aria-hidden': 'true' }, s.done ? '✓' : String(i + 1)), rich(say(s.key, s.vars)));
      if (s.opt) li.lastChild.append(' ', el('small', { class: 'gd-opt' }, `(${say('ui.opt')})`));
      if (s.done) li.lastChild.prepend(el('span', { class: 'visually-hidden' }, '✓ '));
      li.append(showButton(s.show));
      ol.append(li);
    });
    strip.replaceChildren(bar, nowRow, ol);
  }

  function showButton(show) {
    const b = el('button', { type: 'button', class: 'gd-show' }, say('ui.show'));
    b.addEventListener('click', () => point(show));
    return b;
  }

  /** Lights the real control a step speaks of: its tab first (the campaign's), its drawer on a narrow screen. */
  function point(show) {
    if (!show) return;
    const h = campaign();
    const switched = !!(show.tab && screen() === 'campaign' && h && h.ui.tab !== show.tab);
    if (switched) h.showTab(show.tab);   // the tab opens at its top: nothing to scroll
    const narrow = !wideQ.matches;
    if (narrow && show.side) $(show.side)?.classList.add('open');
    const sel = narrow && show.narrow && !show.side ? show.narrow : show.target;
    const target = [...document.querySelectorAll(sel)].find((e) => e.offsetParent !== null || e.getClientRects().length);
    if (!target) return;
    if (!switched) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    target.classList.remove('gd-flash');
    void target.offsetWidth;
    target.classList.add('gd-flash');
    setTimeout(() => target.classList.remove('gd-flash'), 2600);
  }

  // ----------------------------------------------------------------------------------- the "?"

  function termButton(k) {
    const name = say(`term.${k}.h`);
    const b = el('button', { type: 'button', class: 'gd-term', 'data-term': k, 'aria-label': say('ui.term', { what: name }), title: name }, '?');
    b.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); openTerm(k); });
    return b;
  }

  function openTerm(k) {
    let d = $('gd-term-box');
    if (!d) {
      d = el('dialog', { id: 'gd-term-box', class: 'menu-dialog gd-term-box', 'aria-labelledby': 'gd-term-title' });
      d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
      document.body.append(d);
    }
    if (lang !== 'en') d.setAttribute('lang', lang);
    const close = el('button', { type: 'button', class: 'btn primary' }, say('ui.close'));
    close.addEventListener('click', () => d.close());
    d.replaceChildren(
      el('form', { method: 'dialog' }, el('button', { class: 'close', 'aria-label': say('ui.close') }, '×')),
      el('p', { class: 'eyebrow' }, '?'),
      el('h2', { id: 'gd-term-title' }, say(`term.${k}.h`)),
      el('p', { class: 'gd-term-text' }, say(`term.${k}`, termVars())),
      el('div', { class: 'actions' }, close),
    );
    if (!d.open) d.showModal();
    close.focus();
  }

  /** The "?" beside the game's own words, where the page draws them. */
  const heading = (root, text) => [...document.querySelectorAll(`${root} h3`)].find((h) => h.textContent.trim().startsWith(text));
  const DECOR = [
    ['play', () => $('score')?.previousElementSibling, 'tally', 'in'],
    ['play', () => $('goals')?.previousElementSibling, 'goals', 'in'],
    ['play', () => $('vogue')?.previousElementSibling, 'vogue', 'in'],
    ['play', () => $('swap-btn'), 'rehang', 'after'],
    ['play', () => $('hand-title'), 'draft', 'after'],
    ['play', () => $('plan-title'), 'rooms', 'after'],
    ['campaign', () => $('c-stats'), 'stats', 'in'],
    ['campaign', () => document.querySelector('#c-side .score-panel h3'), 'quality', 'in'],
    ['campaign', () => document.querySelector('#c-side .wings-panel h3'), 'wings', 'in'],
    ['campaign', () => document.querySelector('#c-side .gazette h3'), 'vogue', 'in'],
    ['campaign', () => document.querySelector('#c-side .goals')?.previousElementSibling, 'goals', 'in'],
    ['campaign', () => $('c-store-title'), () => (lastView && lastView.fair ? 'fair' : 'storeroom'), 'after'],
    ['campaign', () => document.querySelector('#c-auction .auction-head h2'), 'auction', 'in'],
    ['campaign', () => document.querySelector('#c-world .world-side .panel h3'), 'expedition', 'in'],
    ['campaign', () => document.querySelector('#c-timeline .questions h2'), 'questions', 'in'],
    ['campaign', () => heading('#c-ledger', 'Reputation'), 'reputation', 'in'],
  ];

  function decorate() {
    if (!prefs.on) return;
    const scr = screen();
    for (const [where, find, term, how] of DECOR) {
      if (where !== scr) continue;
      const at = find();
      if (!at) continue;
      const k = typeof term === 'function' ? term() : term;
      if (how === 'in') {
        if (!at.querySelector(':scope > .gd-term')) at.append(' ', termButton(k));
      } else {
        const next = at.nextElementSibling;
        if (next && next.classList.contains('gd-term')) { if (next.dataset.term !== k) next.replaceWith(termButton(k)); } else at.after(termButton(k));
      }
    }
  }

  // ----------------------------------------------------------------------------------- the walkthrough

  /** Starts the walkthrough of a first game (or campaign), moves it on as the player acts, ends it. */
  function walk(kind, scr, v) {
    const live = scr === 'play' || scr === 'campaign';
    if (tour && (tour.kind !== kind || !live || v.over)) { endTour(); return; }
    if (!tour && live && !prefs.toured[kind]) tour = { kind, i: 0, base: v };
    if (!tour) return;
    const steps = TOURS[kind];
    while (tour && tourDone(steps[tour.i], v, tour.base)) nextTour(v);
  }

  function nextTour(v = lastView) {
    tour.i++;
    tour.base = v;
    if (tour.i >= TOURS[tour.kind].length) endTour();
  }

  function endTour() {
    if (tour) { prefs.toured[tour.kind] = true; writePrefs(prefs); }
    tour = null;
    clearGlow();
  }

  function drawTour(v) {
    const steps = TOURS[tour.kind];
    const s = steps[tour.i];
    const key = (s.fairKey && v.fair) ? s.fairKey : (s.soloKey && v.solo) ? s.soloKey : s.key;
    strip.className = `guide is-tour is-open${strip.classList.contains('in-side') ? ' in-side' : ''}`;
    strip.dataset.phase = 'tour';
    const last = tour.i === steps.length - 1;
    const acts = el('div', { class: 'gd-tour-acts' });
    if (s.next) {
      const n = el('button', { type: 'button', class: 'btn small primary gd-next' }, say(last ? 'ui.finish' : 'ui.next'));
      n.addEventListener('click', () => { nextTour(); update(); relayout(); });
      acts.append(n);
    }
    const skip = el('button', { type: 'button', class: 'btn small gd-skip' }, say('ui.skip'));
    skip.addEventListener('click', () => { endTour(); update(); relayout(); });
    acts.append(skip);
    strip.replaceChildren(
      el('div', { class: 'gd-bar' }, el('span', { class: 'gd-title' }, say('ui.tour.step', { n: tour.i + 1, of: steps.length }))),
      el('p', { class: 'gd-tour-text' }, rich(say(key, termVars()))),
      acts,
    );
  }

  function glow(s) {
    clearGlow();
    const sel = !wideQ.matches && s.narrow ? s.narrow : s.target;
    const target = sel === '.guide' ? strip : document.querySelector(sel);
    if (target) target.classList.add('gd-glow');
  }
  function clearGlow() { for (const e of document.querySelectorAll('.gd-glow')) e.classList.remove('gd-glow'); }

  // ----------------------------------------------------------------------------------- the switch

  function setOn(on) {
    prefs.on = on;
    writePrefs(prefs);
    if (!on) { endTourQuiet(); for (const b of document.querySelectorAll('.gd-term')) b.remove(); }
    syncSwitches();
    update();
    relayout();
  }
  /** Turning the guide off stops a walkthrough without marking it seen. */
  function endTourQuiet() { tour = null; clearGlow(); }

  function replay(now) {
    prefs.toured = { quick: false, campaign: false };
    if (!prefs.on) prefs.on = true;
    writePrefs(prefs);
    tour = null;
    syncSwitches();
    if (now) { update(); relayout(); }
  }

  /** The switch and the walkthrough in the game's menu, the campaign's menu and the title page's "How to play". */
  function addSwitches() {
    for (const [menu, id] of [['menu', 'gd-menu'], ['c-menu', 'gd-c-menu']]) {
      const box = $(menu)?.querySelector('.actions.column');
      if (!box || $(`${id}-on`)) continue;
      const on = el('button', { type: 'button', class: 'btn gd-switch', id: `${id}-on` });
      on.addEventListener('click', () => setOn(!prefs.on));
      const tr = el('button', { type: 'button', class: 'btn', id: `${id}-tour` }, say('ui.tour'));
      tr.addEventListener('click', () => { $(menu).close(); replay(true); });
      const rules = box.querySelector('#rules-btn, #c-rules-btn');
      if (rules) rules.after(on, tr); else box.prepend(on, tr);
    }
    const leaf = document.querySelector('#start .leaf');
    if (leaf && !$('gd-title-on')) {
      const cb = el('input', { type: 'checkbox', id: 'gd-title-on' });
      cb.addEventListener('change', () => setOn(cb.checked));
      const label = el('label', { class: 'toggle gd-title-switch' }, cb, el('span', {}, el('b', {}, say('ui.title.label')), el('small', {}, say('ui.title.note'))));
      const note = el('span', { class: 'hint gd-title-note', role: 'status' });
      const tr = el('button', { type: 'button', class: 'btn small', id: 'gd-title-tour' }, say('ui.title.tour'));
      tr.addEventListener('click', () => { replay(false); note.textContent = say('ui.tour.queued'); });
      const box = el('div', { class: 'gd-title-opts' }, label, el('div', { class: 'gd-title-row' }, tr, note));
      if (lang !== 'en') box.setAttribute('lang', lang);
      leaf.querySelector('summary').after(box);
    }
    syncSwitches();
  }

  function syncSwitches() {
    for (const id of ['gd-menu-on', 'gd-c-menu-on']) {
      const b = $(id);
      if (b) { b.textContent = say(prefs.on ? 'ui.on' : 'ui.off'); b.setAttribute('aria-pressed', String(prefs.on)); }
    }
    if ($('gd-title-on')) $('gd-title-on').checked = prefs.on;
  }

  addSwitches();
  wideQ.addEventListener('change', () => { update(); relayout(); });
  phoneQ.addEventListener('change', () => { update(); relayout(); });

  return {
    update,
    decorate,
    get prefs() { return { ...prefs, toured: { ...prefs.toured } }; },
    get tour() { return tour ? { kind: tour.kind, step: tour.i } : null; },
    setOn,
    replay,
    openTerm,
  };
}
