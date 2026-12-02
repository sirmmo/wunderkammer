// Small helpers for the page.

/** An element with attributes and children (strings become text). */
export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') e.className = v;
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const k of kids) e.append(k);
  return e;
}

/** Text made safe for HTML. */
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A number in Roman numerals, as the period would print it. */
export function roman(n) {
  const t = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let s = '';
  for (const [v, r] of t) while (n >= v) { s += r; n -= v; }
  return s;
}

/** A work's date as its source gives it, else from its years. */
export function fmtDate(w) {
  if (w.date) return w.date;
  const y = (v) => (v < 0 ? `${-v} BCE` : String(v));
  return w.year_start !== undefined && w.year_end !== undefined && w.year_start !== w.year_end ? `${y(w.year_start)}–${y(w.year_end)}` : y(w.year);
}
