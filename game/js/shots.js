// Staged states for the entry's screenshots (?shot=cover etc.).
// Each one is an ordinary game state — a real position, real bearings, a real
// log — set up so the screenshot shows the game at its best and most complete.
// Nothing here is drawn by hand: the renderer draws all of it, live.

function setLog(ui, entries) {
  for (const [tag, html, kind] of entries) ui.log(tag, html, kind);
}

function markSurveyed(sector, names) {
  for (const p of sector.planets) {
    if (names.includes(p.name)) { p.scanned = true; p.resourcesRevealed = true; p.surveyed = true; }
  }
}

export function applyShot(game, name) {
  const { sector, ship, scan, ui } = game;
  game.phase = 'playing';
  game.timeLeft = 600;
  ui.hideTitle();
  ui.hideEnd();

  const pell = sector.planets.find((p) => p.name === 'Pell');
  const ostrum = sector.planets.find((p) => p.name === 'Ostrum');
  const karg = sector.planets.find((p) => p.name === 'Karg');
  const veyl = sector.planets.find((p) => p.name === 'Veyl');
  const thessa = sector.planets.find((p) => p.name === 'Thessa');

  if (name === 'cover') {
    // Mid-flight past the ringed giant, scan ringing out, log full of finds.
    markSurveyed(sector, ['Veyl', 'Thessa', 'Karg']);
    game.surveyedCount = 3;
    game.credits = 640;
    ship.x = pell.x - 330; ship.y = pell.y - 190;
    ship.vx = 190; ship.vy = 70; ship.angle = 0.35;
    ship.fuel = 72; ship.hull = 94;
    ship.thrusting = true; ship.thrustDir = 0.35;
    for (let i = 0; i < 14; i++) {
      ship.trail.push({ x: ship.x - Math.cos(0.35) * (16 + i * 9), y: ship.y - Math.sin(0.35) * (16 + i * 9), life: 0.5 - i * 0.03, max: 0.5, r: 3 });
    }
    scan.scanPulse = 0.55; scan.scanPulseX = pell.x; scan.scanPulseY = pell.y;
    scan.bearings = [
      { x: veyl.x + 200, y: veyl.y + 160, angle: Math.atan2(sector.whisper.y - (veyl.y + 160), sector.whisper.x - (veyl.x + 200)), error: 0.12 },
      { x: thessa.x - 240, y: thessa.y + 200, angle: Math.atan2(sector.whisper.y - (thessa.y + 200), sector.whisper.x - (thessa.x - 240)), error: 0.08 },
    ];
    scan.signal = 0.62;
    setLog(ui, [
      ['SURVEY', '<b>Karg</b> surveyed — Precursor Relic filed. +540 credits.', 'discovery'],
      ['SCAN', '<b>Thessa</b> scanned — Water Ice under the storm cloud.'],
      ['BEARING 2/3', 'Whisper bearing taken from Thessa. One more vantage and the lines will cross.'],
      ['SURVEY', '<b>Veyl</b> surveyed — Xenocrystal veins in the canyons. +310 credits.'],
      ['LAUNCH', 'Wayfinder away from Kestrel. Twelve minutes on the clock.'],
    ]);
    ui.banner('SCANNED — PELL', 'Ringed giant. Helium-3 in the clouds — hold E in the scoop zone to take it.', true);
    return true;
  }

  if (name === 'triangulation') {
    // Three bearings, three vantage points, one crossing — the heart of the game.
    markSurveyed(sector, ['Veyl', 'Thessa']);
    game.surveyedCount = 2;
    game.credits = 410;
    const vantage = [
      { x: veyl.x + 260, y: veyl.y + 120 },
      { x: thessa.x - 300, y: thessa.y + 240 },
      { x: karg.x - 200, y: karg.y + 320 },
    ];
    scan.bearings = vantage.map((v) => ({
      x: v.x, y: v.y,
      angle: Math.atan2(sector.whisper.y - v.y, sector.whisper.x - v.x) + (Math.random() - 0.5) * 0.05,
      error: 0.05,
    }));
    scan.signal = 0.71;
    ship.x = karg.x - 260; ship.y = karg.y + 180;
    ship.vx = 60; ship.vy = -40; ship.angle = -0.5;
    ship.fuel = 58; ship.hull = 88;
    setLog(ui, [
      ['BEARING 3/3', 'Third bearing taken. The lines cross north-east — <b>SUSPECTED SITE</b> marked on the chart.', 'discovery'],
      ['BEARING 2/3', 'Whisper bearing from Thessa. The fix is tightening.'],
      ['BEARING 1/3', 'First bearing on the Whisper, taken over Veyl. Faint, but real.'],
      ['SCAN', '<b>Karg</b> scanned — something older than the volcanoes in the ash.'],
      ['SURVEY', '<b>Thessa</b> surveyed — Water Ice filed. +160 credits.'],
    ]);
    ui.banner('TRIANGULATION LOCK', 'Three bearings cross at the SUSPECTED SITE. Fly there and scan again (E).');
    return true;
  }

  if (name === 'scoop') {
    // Riding the cloud band of the violet giant, fuel climbing, hull ticking down.
    markSurveyed(sector, ['Veyl']);
    game.surveyedCount = 1;
    game.credits = 310;
    ship.x = ostrum.x + ostrum.r + 70; ship.y = ostrum.y - 40;
    ship.vx = 40; ship.vy = 120; ship.angle = 1.2;
    ship.fuel = 54; ship.hull = 81;
    ship.scooping = true;
    scan.signal = 0.4;
    setLog(ui, [
      ['SCOOP', 'Riding Ostrum’s cloud band — Helium-3 coming aboard. Radiation is chewing the hull.'],
      ['SURVEY', '<b>Veyl</b> surveyed — Xenocrystal veins in the canyons. +310 credits.'],
      ['SCAN', '<b>Ostrum</b> scanned — a violet giant rolling in storms bigger than worlds.'],
      ['LAUNCH', 'Wayfinder away from Kestrel. Twelve minutes on the clock.'],
    ]);
    ui.banner('SCOOPING HELIUM-3', 'Fuel rising — but the radiation belt is eating your hull. Don’t linger.', true);
    return true;
  }

  if (name === 'beacon') {
    // The payoff: the Lost Beacon found, gold against the dark, home vector waiting.
    markSurveyed(sector, ['Veyl', 'Thessa', 'Karg', 'Mire']);
    game.surveyedCount = 4;
    game.credits = 1240;
    sector.whisper.found = true;
    game.beaconFound = true;
    const vantage = [
      { x: veyl.x + 260, y: veyl.y + 120 },
      { x: thessa.x - 300, y: thessa.y + 240 },
      { x: karg.x - 200, y: karg.y + 320 },
    ];
    scan.bearings = vantage.map((v) => ({
      x: v.x, y: v.y,
      angle: Math.atan2(sector.whisper.y - v.y, sector.whisper.x - v.x),
      error: 0.03,
    }));
    sector.whisper.suspected = { x: sector.whisper.x, y: sector.whisper.y, spread: 40 };
    scan.signal = 0.97;
    ship.x = sector.whisper.x - 320; ship.y = sector.whisper.y + 210;
    ship.vx = 150; ship.vy = -60; ship.angle = -0.38;
    ship.thrusting = true; ship.thrustDir = -0.38;
    ship.fuel = 46; ship.hull = 76;
    setLog(ui, [
      ['BEACON', '<b>THE LOST BEACON</b> — a Precursor relay, still singing after ten thousand years. +500 credits.', 'discovery'],
      ['BEARING 3/3', 'Third bearing taken. The lines cross — and something is there.'],
      ['SURVEY', '<b>Mire</b> surveyed — Exotic Organics in perfect spirals. +235 credits.'],
      ['CHART', 'Ancient Star Chart recovered from the SS Marrow — every world’s riches revealed.', 'discovery'],
      ['SURVEY', '<b>Karg</b> surveyed — Precursor Relic filed. +540 credits.'],
    ]);
    ui.banner('THE LOST BEACON', 'The Whisper has a source. Bring the Wayfinder home to Kestrel.');
    return true;
  }

  return false;
}

// Keep the camera honest: frame the subject of the shot.
export function shotCamera(game, name) {
  const { sector, ship } = game;
  if (name === 'cover') return { x: ship.x - 640 + 120, y: ship.y - 360 + 60 };
  if (name === 'triangulation') return { x: 3675, y: 905 };
  if (name === 'scoop') return { x: ship.x - 640, y: ship.y - 360 };
  if (name === 'beacon') return { x: 3750, y: 590 };
  return null;
}
