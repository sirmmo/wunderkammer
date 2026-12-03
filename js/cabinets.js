// The cabinets curators sit at online: twenty of the great collections of curiosities, each with its
// city, its colour and its crest (a shield of its own shape, with its initials), so that a cabinet is
// told apart by its shape and letters, never by its colour alone. The first four are the ones a
// table of two to four has always had; a bigger table adds the rest, in this order.
//
// Not all were open in 1748: several had been sold, looted or merged by then (Rudolf II's in Prague
// was looted in 1648; Ole Worm's went into the Royal Kunstkammer in 1655; Tradescant's Ark into the
// Ashmolean in 1683; Calzolari's was dispersed). They sit here as the famous cabinets they were. Each
// name below is historical; the notes say what and where.
import { el } from './util.js';

/** The crest's shapes: a heater shield, a round-bottomed one, a lozenge, an oval cartouche, a banner. */
export const SHAPES = ['heater', 'round', 'lozenge', 'oval', 'banner'];

export const CABINETS = [
  // Elias Ashmole's museum, opened 1683 with the Tradescants' collection.
  { name: 'The Ashmolean', city: 'Oxford', colour: '#2e4a7a', crest: 'O', shape: 'heater' },
  // The Danish kings' Kunstkammer at Copenhagen Castle, from about 1650.
  { name: 'The Royal Kunstkammer', city: 'Copenhagen', colour: '#7c1f28', crest: 'C', shape: 'heater' },
  // Bologna's Istituto delle Scienze, in the Palazzo Poggi from 1711 (Aldrovandi's and Cospi's collections).
  { name: 'The Palazzo Poggi', city: 'Bologna', colour: '#9a6a1c', crest: 'B', shape: 'heater' },
  // The landgraves of Hesse-Kassel's Kunsthaus, the old Ottoneum, from the 1690s.
  { name: 'The Kunsthaus', city: 'Kassel', colour: '#3d6a5c', crest: 'K', shape: 'heater' },
  // Augustus the Strong's treasury in Dresden's palace, opened to visitors from the 1720s.
  { name: 'The Green Vault', city: 'Dresden', colour: '#2f7a3b', crest: 'D', shape: 'round' },
  // Archduke Ferdinand II's Kunst- und Wunderkammer at Schloss Ambras, from the 1570s.
  { name: 'Ambras Castle', city: 'Innsbruck', colour: '#5b3a7a', crest: 'I', shape: 'lozenge' },
  // The emperor's Kunstkammer at Prague Castle, about 1600.
  { name: 'Rudolf II\'s Kunstkammer', city: 'Prague', colour: '#b0532a', crest: 'Pr', shape: 'oval' },
  // Peter the Great's Kunstkamera, Russia's first museum, founded 1714, in its own building from 1727.
  { name: 'Peter the Great\'s Kunstkamera', city: 'St Petersburg', colour: '#1d6f8a', crest: 'SP', shape: 'banner' },
  // Athanasius Kircher's museum at the Jesuits' Collegio Romano, from 1651.
  { name: 'The Museo Kircheriano', city: 'Rome', colour: '#6d2a52', crest: 'R', shape: 'round' },
  // Ole Worm's Museum Wormianum (its catalogue, 1655).
  { name: 'Ole Worm\'s Museum', city: 'Copenhagen', colour: '#4a5560', crest: 'W', shape: 'round' },
  // Sir Hans Sloane's collection in Chelsea, which became the British Museum in 1753.
  { name: 'Sir Hans Sloane\'s Collection', city: 'London', colour: '#c2405a', crest: 'L', shape: 'oval' },
  // The octagonal Tribuna of the Uffizi, built for Francesco I de' Medici, 1584.
  { name: 'The Tribuna of the Uffizi', city: 'Florence', colour: '#6b6a1e', crest: 'F', shape: 'banner' },
  // The Tradescants' "Ark" at South Lambeth, the first museum open to the public in England, 1630s.
  { name: 'Tradescant\'s Ark', city: 'Lambeth', colour: '#8a5a8f', crest: 'T', shape: 'heater' },
  // Manfredo Settala's museum in Milan, in the seventeenth century.
  { name: 'The Museo Settala', city: 'Milan', colour: '#18485a', crest: 'Mi', shape: 'oval' },
  // Basilius Amerbach's cabinet, bought by the city of Basel in 1661.
  { name: 'The Amerbach Cabinet', city: 'Basel', colour: '#7d6a3a', crest: 'A', shape: 'round' },
  // Levinus Vincent's "Wonder Theatre of Nature" in Haarlem, about 1700 (in place of Teylers, founded in 1778).
  { name: 'Levinus Vincent\'s Wonder Theatre', city: 'Haarlem', colour: '#7a4a2a', crest: 'H', shape: 'lozenge' },
  // Francesco Calzolari's museum of natural things, Verona, sixteenth century.
  { name: 'Calzolari\'s Museum', city: 'Verona', colour: '#3b3f8f', crest: 'V', shape: 'round' },
  // The dukes of Holstein-Gottorp's Kunstkammer at Gottorf Castle, from the 1650s (to Copenhagen in 1751).
  { name: 'The Gottorf Kunstkammer', city: 'Schleswig', colour: '#2a7a72', crest: 'G', shape: 'lozenge' },
  // Albrecht V's Kunstkammer in the Munich Residenz, from 1565.
  { name: 'The Kunstkammer of Munich', city: 'Munich', colour: '#943a1c', crest: 'Mü', shape: 'round' },
  // The king's cabinet of natural history at the Jardin du Roi, under Buffon from 1739.
  { name: 'The Cabinet du Roi', city: 'Paris', colour: '#556b2f', crest: 'Pa', shape: 'lozenge' },
];

/** The most cabinets at one table online, and on one device. */
export const MAX_ONLINE = CABINETS.length;
export const MAX_LOCAL = 8;
/** Above this many cabinets the game shows the compact strip and the standings drawer. */
export const BIG_TABLE = 6;

/** A crest: the cabinet's initials on a shield of its shape and colour. */
export function crest(seat, extra = '') {
  const c = CABINETS[seat] || CABINETS[0];
  return el('span', { class: `crest ${extra}`, 'data-shape': c.shape, 'data-n': c.crest.length, style: `--c:${c.colour}`, 'aria-hidden': 'true' }, c.crest);
}

/** The same crest as HTML text (for the pages drawn as strings). */
export const crestHtml = (seat, extra = '') => crest(seat, extra).outerHTML;

/** Each crest shape as an SVG path in a 100 × 112 box (for the printed catalogue and the picture). */
export const SHAPE_PATHS = {
  heater: 'M4 4H96V58Q96 92 50 108Q4 92 4 58Z',
  round: 'M4 4H96V62A46 46 0 0 1 4 62Z',
  lozenge: 'M50 2L98 56L50 110L2 56Z',
  oval: 'M50 3C80 3 97 28 97 56S80 109 50 109S3 84 3 56S20 3 50 3Z',
  banner: 'M4 4H96V104L50 84L4 104Z',
};

/** A cabinet's crest as SVG text: its shape, colour and initials, with a pale rim. */
export function crestSvg(seat, size = 48) {
  const c = CABINETS[seat] || CABINETS[0];
  const fs = c.crest.length > 1 ? 34 : 46;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 112" width="${size}" height="${Math.round(size * 1.12)}" role="img" aria-label="${c.name}'s crest"><path d="${SHAPE_PATHS[c.shape]}" fill="${c.colour}" stroke="#d9bb6a" stroke-width="4"/><text x="50" y="${c.shape === 'lozenge' || c.shape === 'oval' ? 66 : 58}" text-anchor="middle" font-family="Fell SC, Fell, Georgia, serif" font-size="${fs}" fill="#fbefd6">${c.crest}</text></svg>`;
}
