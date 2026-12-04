// Veil Reach — boot, game loop, camera, scoring and the expedition clock.
// The game is a single canvas plus a DOM instrument panel; everything plays
// offline from these files, keyboard and mouse, no network anywhere.
import { buildSector, clamp, dist, WORLD_W, WORLD_H } from './world.js';
import { makeShip, updateShip } from './ship.js';
import { makeScanState, takeBearing, contextAction, scoopTick, signalAt, bearingCrossing } from './scan.js';
import { render } from './render.js';
import { makeAudio } from './audio.js';
import { makeUi } from './ui.js';
import { makeInput } from './input.js';
import { applyShot, shotCamera } from './shots.js';

const VIEW_W = 1280, VIEW_H = 720;
const WINDOW_SECONDS = 720; // 12-minute expedition window

const canvas = document.getElementById('space');
const ctx = canvas.getContext('2d');

const game = {
  phase: 'title', // title | playing | paused | over
  sector: buildSector(),
  ship: null,
  scan: makeScanState(),
  camera: { x: 0, y: 0 },
  time: 0,
  timeLeft: WINDOW_SECONDS,
  credits: 0,
  surveyedCount: 0,
  beaconFound: false,
  returnedHome: false,
  chartFound: false,
  quadrantHint: false,
  ui: makeUi(),
  audio: makeAudio(),
  shot: null,
};
game.ship = makeShip(game.sector);
// Debug handle for playtesting (read-only state inspection from the console).
window.__veilReach = game;

// ---- scoring ----
function scoreGame() {
  const hullBonus = Math.round(game.ship.hull * 1.5);
  const timeBonus = game.returnedHome ? Math.round(game.timeLeft * 0.5) : 0;
  const beaconBonus = game.beaconFound ? 500 : 0;
  const total = game.credits + hullBonus + timeBonus + (game.returnedHome ? 250 : 0);
  return { credits: game.credits, hullBonus, timeBonus, beaconBonus, total };
}

function endExpedition() {
  if (game.phase === 'over') return;
  game.phase = 'over';
  game.audio.thrustStop();
  game.ui.showEnd(game, scoreGame());
}

function startExpedition() {
  game.audio.unlock();
  game.audio.click();
  game.sector = buildSector();
  game.ship = makeShip(game.sector);
  game.scan = makeScanState();
  game.time = 0;
  game.timeLeft = WINDOW_SECONDS;
  game.credits = 0;
  game.surveyedCount = 0;
  game.beaconFound = false;
  game.returnedHome = false;
  game.chartFound = false;
  game.quadrantHint = false;
  game.phase = 'playing';
  game.ui.hideTitle();
  game.ui.hideEnd();
  game.ui.log('LAUNCH', 'Wayfinder away from Kestrel. Twelve minutes on the clock.');
  game.ui.toast('Fly with WASD — click anywhere to set a course. Press E near a world to scan it.');
  updateCamera(true);
}

// ---- actions ----
function onAction() {
  if (game.phase !== 'playing') return;
  const report = contextAction(game);
  if (!report) return;
  if (report.type === 'scan' || report.type === 'survey') game.audio.scan();
  if (report.type === 'discovery' || report.type === 'beacon') game.audio.discovery();
  if (report.type === 'beacon') game.audio.beacon();
  if (report.type === 'dock') game.audio.click();
  game.ui.banner(report.title, report.sub, report.type === 'scan' || report.type === 'dock' || report.type === 'info');
  const tag = report.type.toUpperCase();
  game.ui.log(tag, `<b>${report.title.replace(/^([A-Z ]+ — )/, '')}</b> ${report.sub}`, report.type === 'discovery' || report.type === 'beacon' ? 'discovery' : undefined);
  if (report.type === 'home') endExpedition();
}

function onBearing() {
  if (game.phase !== 'playing') return;
  if (game.ship.fuel < 3) { game.ui.toast('Not enough fuel to run a triangulation scan (3 fuel).'); return; }
  const res = takeBearing(game.sector, game.scan, game.ship, game.time);
  if (!res.ok) { game.ui.toast(res.why); game.audio.alarm(); return; }
  game.audio.bearing();
  if (res.count >= 3) {
    const cross = bearingCrossing(game.scan.bearings);
    game.ui.banner('TRIANGULATION LOCK', 'Three bearings cross at the SUSPECTED SITE. Fly there and scan again (E).');
    game.ui.log('BEARING 3/3', 'Third bearing taken. The lines cross — <b>SUSPECTED SITE</b> marked on the chart.', 'discovery');
    if (cross) game.sector.whisper.suspected = cross;
  } else {
    game.ui.toast(`Bearing ${res.count} of 3 taken — signal ${(Math.round(res.signal * 100))}%. Fly to a new vantage point for the next.`);
    game.ui.log(`BEARING ${res.count}/3`, `Whisper bearing taken. Signal ${(Math.round(res.signal * 100))}% — the fix tightens as you close in.`);
  }
}

function onClick(sx, sy) {
  if (game.phase !== 'playing') return;
  game.audio.click();
  game.ship.autopilot = { x: game.camera.x + sx, y: game.camera.y + sy };
}

// ---- camera ----
function updateCamera(snap) {
  const target = {
    x: clamp(game.ship.x - VIEW_W / 2, 0, WORLD_W - VIEW_W),
    y: clamp(game.ship.y - VIEW_H / 2, 0, WORLD_H - VIEW_H),
  };
  if (snap) { game.camera.x = target.x; game.camera.y = target.y; return; }
  const k = 1 - Math.pow(0.001, 1 / 60); // smooth follow
  game.camera.x += (target.x - game.camera.x) * k;
  game.camera.y += (target.y - game.camera.y) * k;
}

// ---- input ----
const input = makeInput(canvas, {
  onAction,
  onBearing,
  onClick,
  onPause() {
    if (game.phase === 'playing') { game.phase = 'paused'; game.ui.toast('Paused — press P to resume.'); game.audio.thrustStop(); }
    else if (game.phase === 'paused') { game.phase = 'playing'; }
  },
  onMute() { const m = game.audio.toggleMute(); game.ui.toast(m ? 'Sound off.' : 'Sound on.'); },
  onConfirm() { if (game.phase === 'title') startExpedition(); },
});
document.getElementById('launchBtn').addEventListener('click', startExpedition);
document.getElementById('againBtn').addEventListener('click', () => { game.ui.hideEnd(); startExpedition(); });

// ---- screenshot staging (?shot=cover|triangulation|scoop|beacon) ----
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName && applyShot(game, shotName)) {
  game.shot = shotName;
  const cam = shotCamera(game, shotName);
  if (cam) {
    game.camera.x = clamp(cam.x, 0, WORLD_W - VIEW_W);
    game.camera.y = clamp(cam.y, 0, WORLD_H - VIEW_H);
  }
  game.ui.update(game);
}

// ---- main loop ----
// A staged shot (?shot=...) holds its frame: the ship, the clock and the
// camera freeze so the screenshot is the state the shot describes.
let last = performance.now();
let lastStarToast = -99;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.time = now / 1000;

  if (game.phase === 'playing' && !game.shot) {
    // Clock.
    if (!game.shot) game.timeLeft -= dt;
    if (game.timeLeft <= 0) { game.timeLeft = 0; endExpedition(); }

    // Ship + world.
    const events = {};
    updateShip(game.ship, game.sector, input, dt, events);
    if (events.hardBump) game.audio.bump();
    if (events.asteroidHit) { game.audio.bump(); game.ui.toast('Asteroid strike — hull down.'); }
    if (events.starBurn && game.time - lastStarToast > 3) { lastStarToast = game.time; game.ui.toast('Too close to the sun — pull away!'); }
    scoopTick(game.sector, game.ship, dt);

    // Thrust sound follows the burn.
    if (game.ship.thrusting) game.audio.thrustStart();
    else game.audio.thrustStop();

    // Signal follows distance to the Whisper.
    game.scan.signal = signalAt(game.sector, game.ship.x, game.ship.y);
    if (game.scan.scanPulse > 0) game.scan.scanPulse = Math.max(0, game.scan.scanPulse - dt * 1.4);

    // Asteroid drift.
    for (const a of game.sector.asteroids) {
      a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.spin;
      if (a.x < 2400 || a.x > 3600 || a.y < 1400 || a.y > 2800) { a.vx *= -1; a.vy *= -1; }
    }
    for (const p of game.sector.planets) p.spin += p.spinSpeed;

    // Death by hull.
    if (game.ship.hull <= 0) { game.ship.hull = 0; endExpedition(); }

    // Camera follows the ship (staged shots hold their frame).
    if (!game.shot) updateCamera(false);
    game.ui.update(game);
  }

  render(ctx, game, now);
  requestAnimationFrame(frame);
}

if (!game.shot) {
  game.ui.showTitle();
  updateCamera(true);
}
requestAnimationFrame(frame);
