// The pieces of Wunderkammer's store art: a claret wall, works in gilt frames, the title's
// frontispiece plate with engraved flourishes, and a walnut cabinet of lit niches with blank
// specimen tags. Every picture is one of the game's works (data/img/, public domain as marked by
// its source; see data/CREDITS.md). The only words drawn are the title.
const IMG = (id) => new URL(`../../../data/img/${id}.webp`, import.meta.url).href;
const INK = '#2a1a12';
const CLARET = '#7c1f28';

const svgUri = (s) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;

/** The wall's damask: an ogee lattice with a pomegranate in each cell, a shade lighter than the claret. */
export function damask() {
  const c1 = 'rgba(150,48,54,.26)'; const c2 = 'rgba(20,4,6,.28)';
  const s = `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='160' viewBox='0 0 120 160'>
    <rect width='120' height='160' fill='#511519'/>
    <path d='M60 0 C 95 30, 95 50, 60 80 C 25 110, 25 130, 60 160 M60 0 C 25 30, 25 50, 60 80 C 95 110, 95 130, 60 160' fill='none' stroke='${c1}' stroke-width='3'/>
    <path d='M0 0 C 35 30, 35 50, 0 80 C -35 110, -35 130, 0 160 M120 0 C 85 30, 85 50, 120 80 C 155 110, 155 130, 120 160' fill='none' stroke='${c1}' stroke-width='3'/>
    <g fill='${c1}'>
      <path d='M60 26 C 72 34, 74 50, 60 60 C 46 50, 48 34, 60 26 Z'/>
      <path d='M60 60 C 66 64, 72 64, 76 58 C 72 70, 64 70, 60 60 Z M60 60 C 54 64, 48 64, 44 58 C 48 70, 56 70, 60 60 Z'/>
      <path d='M0 106 C 12 114, 14 130, 0 140 C -12 130, -10 114, 0 106 Z M120 106 C 132 114, 134 130, 120 140 C 108 130, 110 114, 120 106 Z'/>
      <circle cx='60' cy='40' r='2.2' fill='${c2}'/><circle cx='56' cy='46' r='1.6' fill='${c2}'/><circle cx='64' cy='46' r='1.6' fill='${c2}'/>
    </g>
  </svg>`;
  return svgUri(s);
}

export function grain() {
  return svgUri(`<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.4 0 0 0 0 0.28 0 0 0 0 0.15 0 0 0 0.13 0'/></filter><rect width='240' height='240' filter='url(#n)'/></svg>`);
}

const place = (node, css) => { Object.assign(node.style, css); return node; };
const px = (n) => `${Math.round(n)}px`;

/** A wall from `top` to `bottom`, with its cornice. */
export function wall({ height, cornice = 30 }) {
  const w = place(document.createElement('div'), { height: px(height) });
  w.className = 'wall';
  w.style.setProperty('--damask', damask());
  const c = place(document.createElement('div'), { top: '0', height: px(cornice) });
  c.className = 'cornice';
  return [w, c];
}

/** A work in a gilt frame at (x, y), `w` wide over all; its height follows the picture unless `h` is given. */
export async function pic({ id, x, y, w, h, fw = 16, oval = false, mount = false, ebony = false, rotate = 0 }) {
  const img = new Image();
  img.src = IMG(id);
  await img.decode();
  const inner = w - 2 * fw;
  const height = h ?? (inner * img.naturalHeight) / img.naturalWidth + 2 * fw + (mount ? 1.2 * fw : 0);
  const d = place(document.createElement('div'), { left: px(x), top: px(y), width: px(w), height: px(height) });
  d.className = `pic${oval ? ' oval' : ''}${mount ? ' mount' : ''}${ebony ? ' ebony' : ''}`;
  d.style.setProperty('--fw', px(fw));
  if (rotate) d.style.transform = `rotate(${rotate}deg)`;
  const s = document.createElement('div');
  s.className = 'sight';
  s.append(img);
  d.append(s);
  d.dataset.bottom = String(y + height);
  return d;
}

/** The engraved flourish under (or over) the title: scrolls either side of a claret fleuron. */
export function flourish(width = 560, flip = false) {
  const half = (sx) => `<g transform='translate(${width / 2} 22) scale(${sx} 1)' fill='none' stroke='${INK}' stroke-linecap='round'>
      <path d='M22 0 C 80 0, 150 -5, ${width * 0.36} -2 C ${width * 0.42} 0, ${width * 0.45} 8, ${width * 0.475} 4 C ${width * 0.495} 0, ${width * 0.49} -10, ${width * 0.47} -9 C ${width * 0.452} -8, ${width * 0.455} 2, ${width * 0.472} 1' stroke-width='1.8'/>
      <path d='M30 3 C 90 7, 160 10, ${width * 0.34} 4' stroke-width='1' opacity='.7'/>
      <path d='M48 -1 C 58 -14, 82 -16, 94 -10 C 80 -8, 64 -5, 48 -1 Z' fill='${INK}' stroke='none'/>
      <path d='M70 2 C 84 13, 104 13, 114 7 C 100 6, 86 4, 70 2 Z' fill='${INK}' stroke='none' opacity='.85'/>
      <circle cx='${width * 0.36 - 18}' cy='-8' r='1.6' fill='${INK}' stroke='none'/>
    </g>`;
  return `<svg width='${width}' height='44' viewBox='0 0 ${width} 44' style='transform:${flip ? 'scaleY(-1)' : 'none'}'>
    ${half(1)}${half(-1)}
    <g transform='translate(${width / 2} 22)'>
      <path d='M0 -13 C 9 -15, 15 -6, 9 2 C 5 8, 1 10, 0 15 C -1 10, -5 8, -9 2 C -15 -6, -9 -15, 0 -13 Z' fill='${CLARET}'/>
      <path d='M0 -9 C 4 -9, 6 -4, 3 0' fill='none' stroke='#f2e7cd' stroke-width='1' opacity='.6'/>
      <path d='M-15 -2 C -20 -10, -12 -16, -10 -10 M15 -2 C 20 -10, 12 -16, 10 -10' fill='none' stroke='${INK}' stroke-width='1.3' stroke-linecap='round'/>
    </g>
  </svg>`;
}

/** An engraved corner: a quarter rosette and a scroll; rotated for each corner. */
export function corner(size = 70) {
  return `<svg width='${size}' height='${size}' viewBox='0 0 70 70' fill='none' stroke='${INK}' stroke-linecap='round'>
    <path d='M6 6 C 26 8, 36 18, 34 32 C 33 40, 24 42, 21 36 C 18 30, 25 26, 28 30' stroke-width='1.4'/>
    <path d='M6 6 C 8 26, 18 36, 32 34' stroke-width='1.4'/>
    <path d='M6 6 L 20 20' stroke-width='1'/>
    <path d='M44 8 C 52 4, 60 8, 62 6 M8 44 C 4 52, 8 60, 6 62' stroke-width='1'/>
    <circle cx='6' cy='6' r='3.2' fill='${CLARET}' stroke='none'/>
    <path d='M38 12 C 44 10, 48 14, 46 18 C 42 16, 40 14, 38 12 Z M12 38 C 10 44, 14 48, 18 46 C 16 42, 14 40, 12 38 Z' fill='${INK}' stroke='none'/>
  </svg>`;
}

/** The frontispiece: the title alone on laid paper, double-ruled, between two flourishes, in a gilt frame. */
export function plate({ x, y, w, h, size = 150, flourishWidth = 560, corners = 70, pad = 22 }) {
  const d = place(document.createElement('div'), { left: px(x), top: px(y), width: px(w), height: px(h), padding: px(pad) });
  d.className = 'plate';
  d.style.setProperty('--title', px(size));
  d.style.setProperty('--corner', px(corners));
  d.style.setProperty('--grain', grain());
  const inset = 20;
  d.innerHTML = `<div class="paper"><div class="rules"></div>
    ${[0, 90, 180, 270].map((r, k) => `<div class="corner" style="${['left', 'right', 'right', 'left'][k]}:${inset}px;${['top', 'top', 'bottom', 'bottom'][k]}:${inset}px;transform:rotate(${r}deg)">${corner(corners)}</div>`).join('')}
    <div class="inner">${flourish(flourishWidth, true)}<h1>Wunderkammer</h1>${flourish(flourishWidth)}</div></div>`;
  return d;
}

/** A blank specimen tag on a string, its "writing" only ink strokes. */
function tag(x, y, angle, seed) {
  const t = place(document.createElement('div'), { left: px(x), top: px(y), transform: `rotate(${angle}deg)` });
  t.className = 'tag';
  const wave = (y0, len) => {
    let p = `M0 ${y0}`;
    for (let i = 0; i < len; i += 3) p += ` Q ${i + 1.5} ${y0 + (((i * 7 + seed * 13) % 5) - 2.5)} ${i + 3} ${y0}`;
    return p;
  };
  t.innerHTML = `<svg width='44' height='20' viewBox='0 0 44 20' fill='none' stroke='#3a2a1e' stroke-linecap='round'>
    <path d='${wave(5, 30 + (seed % 3) * 4)}' stroke-width='1.2' opacity='.8'/><path d='${wave(13, 18 + (seed % 4) * 4)}' stroke-width='1' opacity='.6'/></svg>`;
  return t;
}

/** The cabinet from `top` down: its moulding and a row of lit niches, each with a work and a tag. */
export async function cabinet({ top, height, ids, margin = 40, gap = 22, nicheTop = 46, nicheH, tags = true }) {
  const out = [];
  const c = place(document.createElement('div'), { top: px(top), height: px(height) });
  c.className = 'cabinet';
  c.innerHTML = '<div class="top"></div>';
  out.push(c);
  const W = document.body.clientWidth;
  const nw = (W - 2 * margin - gap * (ids.length - 1)) / ids.length;
  const nh = nicheH ?? height - nicheTop - 20;
  for (const [k, id] of ids.entries()) {
    const img = new Image();
    img.src = IMG(id);
    await img.decode();
    const x = margin + k * (nw + gap);
    const n = place(document.createElement('div'), { left: px(x), top: px(top + nicheTop), width: px(nw), height: px(nh) });
    n.className = 'niche';
    const back = document.createElement('div');
    back.className = 'back';
    back.append(img);
    n.append(back);
    out.push(n);
    if (tags) {
      const ty = top + nicheTop + nh - 46 + ((k * 17) % 11);
      const tx = x + nw * (k % 2 ? 0.56 : 0.18);
      const angle = ((k * 37) % 13) - 6;
      out.push(tag(tx, ty, angle, k + 1));
    }
  }
  return out;
}
