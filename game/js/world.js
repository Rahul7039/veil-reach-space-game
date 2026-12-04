// The Veil Reach sector: two suns, nine worlds, three wrecks, one secret.
// Everything is placed from a fixed seed, so the chart never moves.
import { makeRng } from './rng.js';

export const WORLD_W = 6000;
export const WORLD_H = 4200;
export const SEED = 20261204;

export const RESOURCE_INFO = {
  helium3: { name: 'Helium-3', color: '#8fd0ff', value: 120 },
  xenocrystal: { name: 'Xenocrystals', color: '#c98fff', value: 220 },
  waterice: { name: 'Water Ice', color: '#aef3ff', value: 80 },
  relic: { name: 'Precursor Relic', color: '#ffd97a', value: 400 },
  datacore: { name: 'Data Core', color: '#7ef0b2', value: 180 },
  organics: { name: 'Exotic Organics', color: '#9be37a', value: 150 },
};

function planet(def) {
  return {
    kind: 'planet', ...def,
    scanned: false, surveyed: false, resourcesRevealed: false,
    spin: 0, spinSpeed: def.spinSpeed ?? 0.0004,
  };
}

export function buildSector() {
  const rng = makeRng(SEED);

  const stars = [
    { kind: 'star', name: 'Ember', x: 2050, y: 1750, r: 150, color: '#ffb347', core: '#fff3c4', mass: 9000, glow: 260 },
    { kind: 'star', name: 'Ash', x: 3950, y: 2450, r: 110, color: '#ff7a5c', core: '#ffd9c4', mass: 6500, glow: 200 },
  ];

  const planets = [
    planet({ name: 'Veyl', x: 1150, y: 900, r: 78, color: '#c98a4b', dark: '#7a4a22', atmo: 'rgba(201,138,75,.25)', resource: 'xenocrystal', survey: 90, blurb: 'Dune seas of glass sand. Xenocrystal veins glint in the canyons.' }),
    planet({ name: 'Thessa', x: 2850, y: 950, r: 92, color: '#3f8fd2', dark: '#174a72', atmo: 'rgba(90,180,255,.30)', resource: 'waterice', survey: 80, blurb: 'A world-ocean under storm cloud. Ice shelves thick enough to land on.' }),
    planet({ name: 'Karg', x: 4300, y: 1150, r: 66, color: '#8c2f22', dark: '#3d130c', atmo: 'rgba(255,90,40,.28)', resource: 'relic', survey: 140, blurb: 'Volcanoes tear the crust open — and something older than the volcanoes lies in the ash.' }),
    planet({ name: 'Mire', x: 900, y: 2350, r: 70, color: '#5d7a3a', dark: '#2c4018', atmo: 'rgba(140,200,90,.25)', resource: 'organics', survey: 85, blurb: 'A swamp world breathing spores. The organics here grow in perfect spirals.' }),
    planet({ name: 'Iona', x: 1750, y: 3300, r: 84, color: '#cfe8f5', dark: '#6d8ea3', atmo: 'rgba(220,240,255,.30)', resource: 'waterice', survey: 75, blurb: 'Glacier plains, blue as deep water. The ice sings when the suns rise.' }),
    planet({ name: 'Pell', x: 3300, y: 3100, r: 118, color: '#d8b06a', dark: '#8a6a30', atmo: 'rgba(216,176,106,.28)', gasGiant: true, rings: true, resource: 'helium3', survey: 110, blurb: 'Ringed giant. Scoop Helium-3 from its upper clouds — mind the radiation.' }),
    planet({ name: 'Ostrum', x: 5100, y: 2100, r: 104, color: '#7a6ab0', dark: '#3d3468', atmo: 'rgba(150,130,220,.30)', gasGiant: true, resource: 'helium3', survey: 100, blurb: 'A violet giant rolling in storms bigger than worlds. Rich scooping, hot radiation.' }),
    planet({ name: 'Sable', x: 5250, y: 3300, r: 58, color: '#4a4a58', dark: '#1c1c26', atmo: 'rgba(150,150,180,.20)', resource: 'xenocrystal', survey: 95, blurb: 'A dead rock with a live secret: crystal seams run through its night side.' }),
    planet({ name: 'Lumen', x: 2400, y: 2050, r: 44, color: '#e8d98a', dark: '#8a7a30', atmo: 'rgba(240,220,140,.25)', resource: 'datacore', survey: 70, blurb: 'Small, bright, tidally locked. Something on its dark side is still powered.' }),
  ];

  // The three wrecks. Each one changes what you can do next.
  const derelicts = [
    { kind: 'derelict', name: 'SS Marrow', x: 1500, y: 1600, r: 34, salvaged: false, gift: 'chart',
      blurb: 'The Marrow drifted here a century ago. Her star charts are intact — every world’s riches, revealed.' },
    { kind: 'derelict', name: 'The Hollow Choir', x: 4600, y: 1750, r: 34, salvaged: false, gift: 'datacore',
      blurb: 'A choir-ship, crew gone, song still looping. Her data core names the Whisper’s quadrant.' },
    { kind: 'derelict', name: 'Vessel 9', x: 3600, y: 3600, r: 34, salvaged: false, gift: 'cache',
      blurb: 'No name, no registry — just a hold full of sealed fuel drums. Forty units, free for the taking.' },
  ];

  const station = { kind: 'station', name: 'Waystation Kestrel', x: 700, y: 1400, r: 46 };

  // Asteroid belt between the suns.
  const asteroids = [];
  for (let i = 0; i < 90; i++) {
    const a = rng.range(0, Math.PI * 2);
    const d = rng.range(150, 700);
    asteroids.push({
      x: 3000 + Math.cos(a) * d * 1.6, y: 2100 + Math.sin(a) * d,
      r: rng.range(8, 26), rot: rng.range(0, Math.PI * 2), spin: rng.range(-0.01, 0.01),
      vx: rng.range(-6, 6), vy: rng.range(-6, 6),
    });
  }

  // Background stars and nebula dust, three parallax layers.
  const sky = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [150, 110, 70][layer];
    for (let i = 0; i < count; i++) {
      sky.push({
        x: rng.range(-400, WORLD_W + 400), y: rng.range(-400, WORLD_H + 400),
        r: rng.range(0.5, 1.6 + layer * 0.5), layer,
        tw: rng.range(0, Math.PI * 2),
        warm: rng.chance(0.22),
      });
    }
  }
  const nebulae = [];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: rng.range(300, WORLD_W - 300), y: rng.range(300, WORLD_H - 300),
      r: rng.range(320, 640),
      color: rng.pick(['70,110,190', '120,70,170', '40,120,130', '150,80,90']),
      a: rng.range(0.05, 0.10),
    });
  }

  // The Whisper: the Lost Beacon, hidden until triangulation finds it.
  const whisper = { x: 4750, y: 950, found: false, suspected: null };

  return { stars, planets, derelicts, station, asteroids, sky, nebulae, whisper, rng };
}

// Distance helpers.
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
