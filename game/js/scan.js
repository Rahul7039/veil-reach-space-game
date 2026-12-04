// Scanning, surveying, triangulation and salvage — the work that pays.
// One scan only gives a bearing on the Whisper. Three bearings, from three
// different vantage points, cross where the Lost Beacon hides.
import { RESOURCE_INFO, dist, clamp } from './world.js';

export const SCAN_RANGE = 420;
export const SURVEY_RANGE = 260;
export const SCAN_FUEL = 3;
export const BEARING_MIN_SPACING = 420;
export const BEACON_REVEAL_RANGE = 300;
export const BEACON_HINT_RANGE = 600;

export function makeScanState() {
  return {
    bearings: [],        // {x, y, angle, error} — ship position + bearing line
    signal: 0,           // 0..1, rises as you near the Whisper
    scanPulse: 0,        // 0..1 animation timer
    scanPulseX: 0, scanPulseY: 0,
    lastScanAt: -99,
  };
}

// How loudly the Whisper sings here: 1 - distance / 6000, never below a whisper.
export function signalAt(sector, x, y) {
  const d = dist(x, y, sector.whisper.x, sector.whisper.y);
  return clamp(1 - d / 6000, 0.25, 1);
}

// A bearing is a line through the ship pointing at the Whisper, blurred by
// angular error that shrinks as the signal strengthens.
export function takeBearing(sector, scan, ship, now) {
  const signal = signalAt(sector, ship.x, ship.y);
  for (const b of scan.bearings) {
    if (dist(ship.x, ship.y, b.x, b.y) < BEARING_MIN_SPACING) {
      return { ok: false, why: 'BASELINE TOO SHORT — fly to a new vantage point, at least 420 units from your last bearing.' };
    }
  }
  if (scan.bearings.length >= 3) {
    return { ok: false, why: 'THREE BEARINGS ALREADY — fly to where they cross and scan again to reveal the site.' };
  }
  const trueAngle = Math.atan2(sector.whisper.y - ship.y, sector.whisper.x - ship.x);
  const error = 0.03 + (1 - signal) * 0.10; // ~2° up close, ~6° at the far edge
  const angle = trueAngle + (Math.random() - 0.5) * 2 * error;
  scan.bearings.push({ x: ship.x, y: ship.y, angle, error });
  scan.signal = signal;
  ship.fuel = Math.max(0, ship.fuel - SCAN_FUEL);
  return { ok: true, signal, error, count: scan.bearings.length };
}

// Where the bearings cross: the least-squares fix — the point closest to every
// bearing line at once. Spread is the worst perpendicular distance from the
// fix to a bearing line: how big the search area still is.
export function bearingCrossing(bearings) {
  if (bearings.length < 2) return null;
  let a11 = 0, a12 = 0, a22 = 0, b1 = 0, b2 = 0;
  for (const br of bearings) {
    const nx = -Math.sin(br.angle), ny = Math.cos(br.angle); // the line's normal
    a11 += nx * nx; a12 += nx * ny; a22 += ny * ny;
    b1 += nx * nx * br.x + nx * ny * br.y;
    b2 += nx * ny * br.x + ny * ny * br.y;
  }
  const det = a11 * a22 - a12 * a12;
  if (Math.abs(det) < 1e-6) return null; // near-parallel bearings cross nowhere useful
  const x = (b1 * a22 - b2 * a12) / det;
  const y = (a11 * b2 - a12 * b1) / det;
  let spread = 0;
  for (const br of bearings) {
    const nx = -Math.sin(br.angle), ny = Math.cos(br.angle);
    spread = Math.max(spread, Math.abs((x - br.x) * nx + (y - br.y) * ny));
  }
  return { x, y, spread };
}

// The E key: context action — scan a world, survey it, salvage a wreck,
// or dock at home. Returns a report for the log.
export function contextAction(game) {
  const { sector, ship, scan } = game;

  // The Beacon: a scan close to the real thing reveals it outright; once
  // suspected, the crossing guides you there and the hint says when to search.
  if (!sector.whisper.found) {
    if (dist(ship.x, ship.y, sector.whisper.x, sector.whisper.y) < BEACON_REVEAL_RANGE) {
      sector.whisper.found = true;
      sector.whisper.suspected = { x: sector.whisper.x, y: sector.whisper.y, spread: 0 };
      game.credits += 500;
      game.beaconFound = true;
      return { type: 'beacon', title: 'THE LOST BEACON', sub: 'The Whisper has a source — a Precursor relay, still singing. +500 credits. Bring the Wayfinder home.' };
    }
    if (scan.bearings.length >= 3) {
      const cross = bearingCrossing(scan.bearings);
      if (cross && dist(ship.x, ship.y, cross.x, cross.y) < BEACON_HINT_RANGE) {
        return { type: 'info', title: 'THE LINES CROSS HERE', sub: 'The Beacon should be close — inside the marked circle. Fly the last stretch and scan again (E).' };
      }
    }
  }

  // Home station: dock, refuel, repair.
  if (dist(ship.x, ship.y, sector.station.x, sector.station.y) < sector.station.r + 90) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed < 120) {
      ship.fuel = 100; ship.hull = 100; ship.docked = true;
      if (game.beaconFound && !game.returnedHome) {
        game.returnedHome = true;
        return { type: 'home', title: 'MISSION COMPLETE', sub: 'The Wayfinder is home with the Beacon’s secret. Expedition over — see your score.' };
      }
      return { type: 'dock', title: 'DOCKED — WAYSTATION KESTREL', sub: 'Fuel full, hull patched, log filed. The Reach is still out there.' };
    }
    return { type: 'info', title: 'TOO FAST TO DOCK', sub: 'Brake to under 120 speed before docking at Kestrel.' };
  }

  // Wrecks: salvage once each.
  for (const d of sector.derelicts) {
    if (!d.salvaged && dist(ship.x, ship.y, d.x, d.y) < 220) {
      d.salvaged = true;
      if (d.gift === 'chart') {
        for (const p of sector.planets) p.resourcesRevealed = true;
        game.chartFound = true;
        return { type: 'discovery', title: 'ANCIENT STAR CHART', sub: d.blurb + ' Every world’s resources are now on your chart.' };
      }
      if (d.gift === 'datacore') {
        game.credits += RESOURCE_INFO.datacore.value;
        game.quadrantHint = true;
        return { type: 'discovery', title: 'DATA CORE RECOVERED', sub: d.blurb + ` +${RESOURCE_INFO.datacore.value} credits. The Whisper is in the north-east quadrant.` };
      }
      ship.fuel = clamp(ship.fuel + 40, 0, 100);
      return { type: 'discovery', title: 'FUEL CACHE SALVAGED', sub: d.blurb + ' +40 fuel.' };
    }
  }

  // Planets: scan to reveal, survey to earn.
  for (const p of sector.planets) {
    const d = dist(ship.x, ship.y, p.x, p.y);
    if (d < SCAN_RANGE + p.r) {
      if (!p.scanned) {
        p.scanned = true;
        p.resourcesRevealed = true;
        scan.scanPulse = 1; scan.scanPulseX = p.x; scan.scanPulseY = p.y;
        return { type: 'scan', title: `SCANNED — ${p.name.toUpperCase()}`, sub: `${p.blurb} Resource: ${RESOURCE_INFO[p.resource].name}. Fly closer and survey it for credits.` };
      }
      if (!p.surveyed && d < SURVEY_RANGE + p.r) {
        p.surveyed = true;
        const payout = p.survey + RESOURCE_INFO[p.resource].value;
        game.credits += payout;
        game.surveyedCount++;
        scan.scanPulse = 1; scan.scanPulseX = p.x; scan.scanPulseY = p.y;
        return { type: 'survey', title: `SURVEYED — ${p.name.toUpperCase()}`, sub: `Full survey filed. +${payout} credits. ${game.surveyedCount} of ${sector.planets.length} worlds surveyed.` };
      }
      if (p.surveyed) return { type: 'info', title: `${p.name.toUpperCase()} — ALREADY SURVEYED`, sub: 'Nothing left to file here. The Reach is wide — move on.' };
      return { type: 'info', title: `${p.name.toUpperCase()} — SCANNED`, sub: 'Fly closer to survey it and claim the credits.' };
    }
  }

  return { type: 'info', title: 'NOTHING IN SCAN RANGE', sub: 'No world, wreck or station near enough. Fly on — the Reach rewards the curious.' };
}

// Gas giants: scoop fuel in the cloud band, radiation gnaws the hull.
// Called every frame while the ship flies the cloud band — not a keypress.
export function scoopTick(sector, ship, dt) {
  for (const p of sector.planets) {
    if (!p.gasGiant) continue;
    const d = dist(ship.x, ship.y, p.x, p.y);
    if (d < p.r + 130 && d > p.r + 10) {
      ship.scooping = true;
      ship.fuel = clamp(ship.fuel + 22 * dt, 0, 100);
      ship.hull = clamp(ship.hull - 1.6 * dt, 0, 100);
      return true;
    }
  }
  return false;
}

