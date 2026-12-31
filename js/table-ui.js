// Big tables (more than six cabinets, online up to twenty, on one device up to eight): the compact
// strip that replaces the bar's row of cabinets ("14 of 20 have chosen", your rank and score, the
// top three, the standings button), the standings drawer (everyone, each one tap from a visit), the
// lobby's word on the pace, and every cabinet's score kept between steps (twenty scores at every
// redraw would be wasted on a phone: a score changes only when a work is hung or rehung).
import { el } from './util.js';
import { CABINETS, crest, BIG_TABLE } from './cabinets.js';

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
/** "four cabinets", "twenty cabinets". */
export const seatsWord = (n) => `${WORDS[n] || n} cabinet${n === 1 ? '' : 's'}`;
export const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
export const isBig = (st) => st && st.players.length > BIG_TABLE;

/** The lobby's word on the pace at a big table: a minute a pick, rather than none. `set`: the host's button. */
export function paceAdvice(people, pace, set = null) {
  if (people <= BIG_TABLE || pace !== 'wait') return '';
  const p = el('p', { class: 'hint warn pace-advice' }, `${people} cabinets and no time limit: every pick will wait for the slowest curator. A minute a pick is suggested; a curator who misses two picks in a row is handed to the computer until they are back.`);
  if (set) {
    const b = el('button', { type: 'button', class: 'btn small' }, 'A minute a pick');
    b.addEventListener('click', set);
    p.append(' ', b);
  }
  return p;
}

// ------------------------------------------------------------------------------------- scores, kept

const kept = new WeakMap();
/** Every seat's score and the standings, computed once for each state of the museums. */
export function scores(engine, st) {
  const key = `${st.turn}|${st.over}|${st.museums.map((m) => m.swaps).join(',')}|${st.vogue.join(',')}`;
  const k = kept.get(st);
  if (k && k.key === key) return k;
  const standings = engine.standings(st);
  const bySeat = [];
  for (const r of standings) bySeat[r.seat] = r;
  const v = { key, standings, bySeat };
  kept.set(st, v);
  return v;
}

// ------------------------------------------------------------------------------------- the strip

const STATUS = { chosen: 'has chosen', choosing: 'is choosing', computer: 'the computer', away: 'away', done: 'done', auto: 'away: the computer picks' };

/**
 * The compact strip in the bar's place of the cabinets: how many have chosen, this curator's rank
 * and score, the top three, and a button for the standings. `p`: { engine, st, online (the room's
 * handle, or null), seat (whose turn, at one device; this curator's, online), viewing, nameOf, visit(seat) }.
 */
export function renderStrip(nav, p) {
  const { st, online } = p;
  const n = st.players.length;
  const { standings, bySeat } = scores(p.engine, st);
  nav.replaceChildren();
  nav.classList.add('strip');
  const chosen = online ? n - online.table.waiting.length : st.taken.filter(Boolean).length;
  const me = online ? online.seat : p.seat;
  const mine = bySeat[me];
  const count = el('span', { class: 'strip-count', title: online ? 'Computer curators, and curators the computer picks for, choose at the step' : '' },
    el('b', {}, String(chosen)), ` of ${n} `, el('span', { class: 'long' }, 'have '), 'chosen');
  const rank = el('button', { type: 'button', class: `strip-me${p.viewing === me ? ' on' : ''}`, 'aria-label': `${online ? 'Your cabinet' : `${p.nameOf(me)}'s cabinet`}: ${ordinal(mine.place)}, ${mine.total} points` },
    online ? online.crest(me) : '', el('span', { class: 'strip-who' }, online ? 'You' : p.nameOf(me)), el('span', { class: 'strip-rank' }, ordinal(mine.place)), el('b', {}, String(mine.total)));
  rank.addEventListener('click', () => p.visit(me));
  const top = el('span', { class: 'strip-top', 'aria-label': 'The top three' });
  for (const r of standings.slice(0, 3)) {
    const b = el('button', { type: 'button', class: `strip-seat${r.seat === p.viewing ? ' on' : ''}`, title: `${ordinal(r.place)}: ${p.nameOf(r.seat)}, ${r.total} points. See the cabinet`, 'aria-label': `${ordinal(r.place)}: ${p.nameOf(r.seat)}, ${r.total} points` },
      online ? online.crest(r.seat) : el('i', { class: 'seat-no' }, String(r.seat + 1)), el('span', { class: 'strip-name' }, p.nameOf(r.seat)), el('b', {}, String(r.total)));
    b.addEventListener('click', () => p.visit(r.seat));
    top.append(b);
  }
  const all = el('button', { type: 'button', class: 'strip-all', 'aria-haspopup': 'dialog', 'aria-label': 'The standings: every cabinet' }, el('span', { class: 'long' }, 'Standings'), el('span', { class: 'short' }, 'All'));
  all.addEventListener('click', () => openStandings(p));
  nav.append(count, rank, top, all);
}

// ------------------------------------------------------------------------------------- the drawer

function drawer() {
  let d = document.getElementById('standings-drawer');
  if (d) return d;
  d = el('dialog', { id: 'standings-drawer', class: 'drawer', 'aria-labelledby': 'standings-drawer-title' });
  d.append(el('form', { method: 'dialog' }, el('button', { class: 'close', 'aria-label': 'Close' }, '×')), el('h2', { id: 'standings-drawer-title' }, 'The standings'), el('p', { class: 'hint', id: 'standings-drawer-note' }), el('ol', { class: 'drawer-list', id: 'standings-drawer-list' }));
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d);
  return d;
}

/** The standings drawer: every cabinet in order of points, whether it has chosen, one tap to visit. */
export function openStandings(p) {
  const d = drawer();
  fillStandings(p);
  if (!d.open) d.showModal();
}

/** Redraws the drawer if it is open (after a step, or as the others choose). */
export function refreshStandings(p) {
  const d = document.getElementById('standings-drawer');
  if (d && d.open) fillStandings(p);
}

function fillStandings(p) {
  const { st, online } = p;
  const { standings } = scores(p.engine, st);
  const me = online ? online.seat : p.seat;
  document.getElementById('standings-drawer-note').textContent = st.over ? 'The final count.' : `Round ${p.round} · ${online ? 'tap a cabinet to visit it; your hand stays yours' : 'tap a curator to see their cabinet'}.`;
  const list = document.getElementById('standings-drawer-list');
  list.replaceChildren(...standings.map((r) => {
    const status = online ? online.status(r.seat) : (st.over ? 'done' : st.taken[r.seat] ? 'chosen' : 'choosing');
    const chose = status === 'chosen' || status === 'computer' || status === 'auto' || status === 'done';
    const b = el('button', { type: 'button', class: `drawer-row o-seat ${status}${r.seat === me ? ' me' : ''}${r.seat === p.viewing ? ' on' : ''}`, 'data-seat': r.seat, style: online ? `--c:${CABINETS[r.seat].colour}` : null },
      el('span', { class: 'drawer-place' }, ordinal(r.place)),
      online ? online.crest(r.seat) : el('i', { class: 'seat-no' }, String(r.seat + 1)),
      el('span', { class: 'drawer-name' }, el('b', {}, p.nameOf(r.seat)), r.seat === me ? el('small', {}, online ? ' (you)' : ' (now)') : '', online ? el('small', { class: 'cab' }, p.nameOf(r.seat) === CABINETS[r.seat].name ? CABINETS[r.seat].city : `${CABINETS[r.seat].name}, ${CABINETS[r.seat].city}`) : ''),
      el('span', { class: 'drawer-chose', title: STATUS[status] || status }, st.over ? '' : el('i', { class: 'o-mark', 'aria-hidden': 'true' }), st.over ? '' : el('small', {}, chose ? (status === 'computer' ? 'computer' : status === 'auto' ? 'away' : 'chosen') : status === 'away' ? 'away' : 'choosing')),
      el('b', { class: 'drawer-score' }, String(r.total)));
    b.setAttribute('aria-label', `${ordinal(r.place)}, ${p.nameOf(r.seat)}, ${r.total} points, ${STATUS[status] || status}. Visit the cabinet`);
    b.addEventListener('click', () => { document.getElementById('standings-drawer').close(); p.visit(r.seat); });
    return el('li', {}, b);
  }));
}
