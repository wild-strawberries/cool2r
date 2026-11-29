// Builds map-data.json and game-data.json for the Cool2r geography game.
// Run from a folder where world-atlas@2.0.2, topojson-client@3 and d3-geo@3 are installed:
//   node build-data.mjs <country-db dir> <output dir>
import fs from 'fs';
import path from 'path';
import * as topo from 'topojson-client';
import * as d3 from 'd3-geo';
import { createRequire } from 'module';
const require = createRequire(process.cwd() + '/');

const [dbDir, outDir] = process.argv.slice(2);
const db = JSON.parse(fs.readFileSync(path.join(dbDir, 'countries.json'))).countries;
const world = JSON.parse(fs.readFileSync(require.resolve('world-atlas/countries-50m.json')));
const fc = topo.feature(world, world.objects.countries);

// ---- match world-atlas shapes to database entries
const byNum = new Map(db.filter(c => c.isoNumeric).map(c => [c.isoNumeric, c]));
const byName = { Kosovo: 'XKX', Somaliland: 'SOM', 'N. Cyprus': 'CYP' };
const shapes = new Map(); // iso3 -> list of polygons (as GeoJSON polygon coords)
const unassigned = [];
for (const f of fc.features) {
  const iso = byNum.get(f.id)?.iso3 || byName[f.properties.name];
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  if (!iso) { unassigned.push(...polys); continue; }
  if (!shapes.has(iso)) shapes.set(iso, []);
  shapes.get(iso).push(...polys);
}
const feats = [...shapes].map(([iso, polys]) => ({ type: 'Feature', id: iso, geometry: { type: 'MultiPolygon', coordinates: polys } }));
feats.push({ type: 'Feature', id: '', geometry: { type: 'MultiPolygon', coordinates: unassigned } });

// ---- region views
const W = 1000;
const regions = {
  World:          { proj: () => d3.geoNaturalEarth1().rotate([-11, 0]), box: null },
  Africa:         { proj: () => d3.geoAzimuthalEqualArea().rotate([-17, -2]).clipAngle(100), box: [-26, -36, 60, 38] },
  Asia:           { proj: () => d3.geoAzimuthalEqualArea().rotate([-88, -30]).clipAngle(100), box: [25, -11, 148, 56] },
  Europe:         { proj: () => d3.geoAzimuthalEqualArea().rotate([-14, -53]).clipAngle(100), box: [-25, 34, 46, 71] },
  'North America':{ proj: () => d3.geoAzimuthalEqualArea().rotate([96, -40]).clipAngle(100), box: [-168, 6, -52, 72] },
  'South America':{ proj: () => d3.geoAzimuthalEqualArea().rotate([60, 20]).clipAngle(100), box: [-82, -56, -34, 13] },
  Oceania:        { proj: () => d3.geoAzimuthalEqualArea().rotate([-170, 12]).clipAngle(100), box: [112, -48, 205, 13] },
};

function boxPoints([x0, y0, x1, y1]) {
  const pts = [];
  for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) pts.push([x0 + (x1 - x0) * i / 20, y0 + (y1 - y0) * j / 20]);
  return { type: 'MultiPoint', coordinates: pts };
}

// path context that drops sub-pixel steps and rounds to 1 decimal
function makeCtx(tol) {
  let s = '', px = null, py = null, lx = null, ly = null, pending = false;
  const r = v => Math.round(v * 10) / 10;
  return {
    moveTo(x, y) { s += 'M' + r(x) + ' ' + r(y); px = lx = x; py = ly = y; pending = false; },
    lineTo(x, y) {
      if (Math.hypot(x - px, y - py) < tol) { lx = x; ly = y; pending = true; return; }
      s += 'L' + r(x) + ' ' + r(y); px = lx = x; py = ly = y; pending = false;
    },
    closePath() { if (pending) s += 'L' + r(lx) + ' ' + r(ly); s += 'Z'; pending = false; },
    arc() {}, result() { const o = s; s = ''; return o; },
  };
}

const out = {};
for (const [name, cfg] of Object.entries(regions)) {
  const proj = cfg.proj();
  let H;
  if (cfg.box) {
    const mp = boxPoints(cfg.box);
    proj.fitWidth(W, mp);
    const b = d3.geoPath(proj).bounds(mp);
    proj.translate([proj.translate()[0] - b[0][0], proj.translate()[1] - b[0][1]]);
    H = Math.round(b[1][1] - b[0][1]);
    proj.clipExtent([[0, 0], [W, H]]);
  } else {
    proj.fitWidth(W, { type: 'Sphere' });
    H = Math.round(d3.geoPath(proj).bounds({ type: 'Sphere' })[1][1]);
  }
  const tol = name === 'World' ? 0.45 : 0.35;
  const ctx = makeCtx(tol);
  const gp = d3.geoPath(proj, ctx);
  const plainPath = d3.geoPath(proj);
  const paths = [];
  const meta = {};
  for (const f of feats) {
    gp(f); const d = ctx.result();
    if (!d || d.length < 8) continue;
    paths.push([f.id, d]);
    if (!f.id) continue;
    // focus box: polygons within ~3500 km of the largest polygon
    const polys = f.geometry.coordinates.map(c => ({ type: 'Polygon', coordinates: c }));
    polys.forEach(p => { p.area = d3.geoArea(p); p.c = d3.geoCentroid(p); });
    const big = polys.reduce((a, b) => (b.area > a.area ? b : a));
    const near = polys.filter(p => d3.geoDistance(p.c, big.c) < 0.55);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of near) {
      const b = plainPath.bounds(p);
      if (!isFinite(b[0][0])) continue;
      x0 = Math.min(x0, b[0][0]); y0 = Math.min(y0, b[0][1]); x1 = Math.max(x1, b[1][0]); y1 = Math.max(y1, b[1][1]);
    }
    const c = proj(big.c);
    if (!c || !isFinite(x0) || c[0] < 0 || c[0] > W || c[1] < 0 || c[1] > H) continue;
    const r1 = v => Math.round(v * 10) / 10;
    meta[f.id] = [r1(c[0]), r1(c[1]), r1(x0), r1(y0), r1(x1), r1(y1)];
  }
  // countries with no shape at this scale: place a point at their lat/lng
  for (const c of db) {
    if (meta[c.iso3] || shapes.has(c.iso3) || !c.latlng) continue;
    const p = proj([c.latlng[1], c.latlng[0]]);
    if (!p || p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) continue;
    meta[c.iso3] = [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, p[0], p[1], p[0], p[1]].map(v => Math.round(v * 10) / 10);
  }
  // graticule
  gp(d3.geoGraticule10()); const grat = ctx.result();
  let sphere = '';
  if (!cfg.box) { gp({ type: 'Sphere' }); sphere = ctx.result(); }
  out[name] = { w: W, h: H, paths, meta, grat, sphere };
}
fs.mkdirSync(path.join(outDir, 'maps'), { recursive: true });
for (const [k, v] of Object.entries(out)) fs.writeFileSync(path.join(outDir, 'maps', k.toLowerCase().replace(/ /g, '-') + '.json'), JSON.stringify(v));

// ---- game data
const capAlias = {
  SWZ: ['Mbabane'], LKA: ['Sri Jayawardenepura Kotte', 'Kotte'], USA: ['Washington', 'Washington DC'],
  UKR: ['Kiev'], MMR: ['Nay Pyi Taw', 'Naypyitaw'], BOL: [], CIV: [], NLD: [],
  KAZ: ['Nur-Sultan'], PSE: ['East Jerusalem'], ESH: ['Laayoune', 'El Aaiun'], MDV: ['Male'],
  CHN: ['Peking'], IND: ['Delhi'],
};
const nameAlias = {
  USA: ['USA', 'US', 'America', 'United States of America'], GBR: ['UK', 'Great Britain', 'Britain', 'England'],
  CZE: ['Czech Republic'], CIV: ["Cote d'Ivoire", 'Côte d’Ivoire'], COD: ['DRC', 'Democratic Republic of the Congo', 'Congo-Kinshasa', 'Congo Kinshasa', 'Zaire'],
  COG: ['Republic of the Congo', 'Congo-Brazzaville', 'Congo Brazzaville'], MMR: ['Burma'], SWZ: ['Swaziland'], TLS: ['East Timor'],
  VAT: ['Vatican', 'Holy See'], MKD: ['Macedonia'], CPV: ['Cabo Verde'], ARE: ['UAE', 'Emirates'], KOR: ['Korea', 'Republic of Korea'],
  PRK: ['DPRK'], NLD: ['Holland'], BIH: ['Bosnia'], CAF: ['CAR'], FSM: ['Federated States of Micronesia'], STP: ['Sao Tome'],
  KNA: ['St Kitts and Nevis', 'Saint Kitts', 'St Kitts'], VCT: ['St Vincent and the Grenadines', 'St Vincent', 'Saint Vincent'], LCA: ['St Lucia'],
  TUR: ['Turkey', 'Türkiye', 'Turkiye'], RUS: ['Russian Federation'], GMB: ['The Gambia'], BHS: ['The Bahamas'], PNG: ['PNG'],
  TTO: ['Trinidad'], ATG: ['Antigua'], DOM: ['DR'], MHL: ['Marshall Islands'], SLB: ['Solomons'],
};
// how well known a place is: population, size and membership of the big clubs, plus a few famous small ones
const famous = new Set(['CHE', 'ISR', 'CUB', 'JAM', 'ISL', 'IRL', 'NZL', 'NOR', 'DNK', 'BEL', 'SGP', 'ARE', 'QAT', 'PRT', 'GRC', 'AUT', 'UKR', 'VAT', 'MCO', 'NLD']);
function fame(c) {
  const g = c.groups || [];
  let s = 0.6 * Math.log10(c.population || 1000) + 0.35 * Math.log10(c.areaKm2 || 1);
  if (g.includes('G20')) s += 1.2;
  if (g.includes('G7')) s += 0.5;
  if (g.includes('OECD')) s += 0.4;
  if (g.includes('EU')) s += 0.3;
  if (famous.has(c.iso3)) s += 0.6;
  return Math.round(s * 100) / 100;
}
// island countries: no land border (Australia counts as a continent), plus states that share an island or have a border listed by the data (Sri Lanka)
const sharedIsland = new Set(['GBR', 'IRL', 'HTI', 'DOM', 'PNG', 'IDN', 'TLS', 'BRN', 'MAF', 'SXM', 'LKA']);
const isIsland = c => c.iso3 !== 'AUS' && (sharedIsland.has(c.iso3) || !(c.borders || []).length);
const game = db.filter(c => c.continent !== 'Antarctica').map(c => {
  const alt = new Set([c.officialName, ...Object.values(c.names || {}), ...(nameAlias[c.iso3] || [])]);
  alt.delete(c.name);
  return {
    iso3: c.iso3, name: c.name, alt: [...alt].filter(Boolean), capitals: c.capitals || [], capAlt: capAlias[c.iso3] || [],
    continent: c.continent, sovereign: c.sovereign, status: c.statusLabel || c.status, parent: c.parentName,
    flag: path.basename(c.flagFile || ''), latlng: c.latlng, population: c.population, area: c.areaKm2,
    fame: fame(c), island: isIsland(c),
  };
});
fs.writeFileSync(path.join(outDir, 'game-data.json'), JSON.stringify(game));
console.log('regions', Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.paths.length + ' paths, h=' + v.h + ', meta ' + Object.keys(v.meta).length])));
