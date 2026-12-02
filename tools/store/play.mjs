// Shared by the store's scripts: open the live game, find a good game for a seed with
// OpenCurator's own "planner" strategy (vendor/opencurator/src/simulate.js), and play its moves
// through the page, as a player would (select a work, hang it on a place).
export const BASE = process.env.BASE || 'https://ingmmo.com/wunderkammer/';
export const SEED = process.env.SEED || 'cabinet-2147';
export const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

/** The planner's game for `seed`: its moves, the hand each was taken from, and what each one brought. */
export async function planGame(page, seed = SEED) {
  return page.evaluate(async (seed) => {
    const sim = await import('./vendor/opencurator/src/simulate.js');
    const e = window.__wunderkammer.engine;
    const log = e.save(sim.playGame(e, seed, ['planner'])).log.filter((m) => m.type === 'take');
    const st = e.newGame({ seed, players: ['You'] });
    return log.map((m) => {
      const p = e.preview(st, 0, m.work, m.cell);
      const hand = st.hands[0].slice();
      e.take(st, 0, m.work, m.cell);
      return { work: m.work, cell: m.cell, hand, delta: p.delta, runs: p.runs.length, rooms: p.rooms.length, goals: p.goals.filter((g) => g.met).length, edges: p.edges.length };
    });
  }, seed);
}

/** Opens the game at the title page, waits for the engine and the type. */
export async function openTitle(page, base = BASE) {
  await page.goto(base);
  await page.waitForFunction(() => window.__wunderkammer?.engine);
  await page.evaluate(() => document.fonts.ready);
}

/** Starts a solo game on `seed` straight away (the page's own ?seed=…&players=You). */
export async function openGame(page, seed = SEED, base = BASE) {
  await page.goto(`${base}?seed=${encodeURIComponent(seed)}&players=You`);
  await page.waitForFunction(() => window.__wunderkammer?.state);
  await page.evaluate(() => document.fonts.ready);
}

/** Plays moves[from..to) instantly, through the page's own select and hang. */
export async function playMoves(page, moves, from, to) {
  for (let i = from; i < to; i++) {
    const ok = await page.evaluate((m) => {
      const g = window.__wunderkammer;
      if (!g.state.hands[0].includes(m.work)) return false;
      if (g.ui.selected !== m.work) g.select(m.work);
      g.hang(m.cell);
      return true;
    }, moves[i]);
    if (!ok) throw new Error(`move ${i} is not in the hand: the live game differs from the plan`);
  }
}

/** Waits for every image on the page to have loaded (and none to be a placeholder awaiting its pack). */
export async function imagesLoaded(page) {
  await page.waitForFunction(() => [...document.images].every((i) => i.complete && !i.src.includes('wk:')), null, { timeout: 20000 }).catch(() => {});
}

/**
 * Loads the pictures of these works before they are shown: the page takes them from packs
 * (js/assets.js, the same module instance), so asking for each one's URL fetches its pack; then
 * each is decoded once. With `wait: false` it only starts.
 */
export async function preload(page, ids, { wait = true } = {}) {
  await page.evaluate(async ({ ids, wait }) => {
    const assets = await import('./js/assets.js').catch(() => null);
    const url = (id) => { const w = window.__wunderkammer.engine.work(id); return assets ? assets.imageUrl(w) : `data/${w.image}`; };
    const load = async () => {
      for (let k = 0; k < 400 && ids.some((id) => url(id).includes('wk:')); k++) await new Promise((r) => setTimeout(r, 50));
      await Promise.all(ids.map((id) => { const i = new Image(); i.src = url(id); return i.decode().catch(() => {}); }));
    };
    if (wait) await load(); else load();
  }, { ids: [...new Set(ids)], wait });
}
