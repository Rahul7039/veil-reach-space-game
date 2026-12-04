// The SS Wayfinder: thrust, drift, gravity slingshots, fuel and hull.
// The ship never stops on its own — space does not do brakes for you.
import { clamp, dist, WORLD_W, WORLD_H } from './world.js';

export const SHIP = {
  thrustAccel: 340,      // px/s^2 while a thruster burns
  maxSpeed: 420,         // px/s
  fuelBurn: 7,           // fuel per second of thrust
  autopilotBurn: 5,      // fuel per second under autopilot
  brakeBurn: 3,
};

export function makeShip(sector) {
  return {
    x: sector.station.x + 120, y: sector.station.y + 60,
    vx: 0, vy: 0, angle: -0.6,
    fuel: 100, hull: 100,
    autopilot: null,      // {x, y} target or null
    thrusting: false,
    thrustDir: 0,         // radians of the current burn, for the flame
    scooping: false,
    docked: false,
    trail: [],            // exhaust particles
  };
}

export function resetShip(ship, sector) {
  const fresh = makeShip(sector);
  Object.assign(ship, fresh);
}

// Gravity from the twin suns: free speed if you plan the route, a long fall if you don't.
function applyGravity(ship, sector, dt) {
  for (const star of sector.stars) {
    const dx = star.x - ship.x, dy = star.y - ship.y;
    const d2 = dx * dx + dy * dy;
    const d = Math.sqrt(d2) || 1;
    if (d < star.r + 30) continue; // inside the corona the burn is handled elsewhere
    const pull = (star.mass * 9) / Math.max(d2, 90000);
    ship.vx += (dx / d) * pull * dt;
    ship.vy += (dy / d) * pull * dt;
  }
}

export function updateShip(ship, sector, input, dt, events) {
  const prevX = ship.x, prevY = ship.y;
  ship.thrusting = false;
  ship.scooping = false;

  // Manual thrust: WASD / arrows push in screen directions.
  let tx = 0, ty = 0;
  if (input.left) tx -= 1;
  if (input.right) tx += 1;
  if (input.up) ty -= 1;
  if (input.down) ty += 1;
  if (tx !== 0 || ty !== 0) {
    ship.autopilot = null;
    const len = Math.hypot(tx, ty);
    const ax = (tx / len) * SHIP.thrustAccel;
    const ay = (ty / len) * SHIP.thrustAccel;
    if (ship.fuel > 0) {
      ship.vx += ax * dt; ship.vy += ay * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
      ship.thrusting = true;
      ship.thrustDir = Math.atan2(ay, ax);
      ship.angle = ship.thrustDir;
    }
  } else if (ship.autopilot) {
    // Autopilot: steer toward the waypoint, ease off as we arrive.
    const dx = ship.autopilot.x - ship.x, dy = ship.autopilot.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 26) {
      ship.autopilot = null;
    } else {
      const want = Math.min(SHIP.maxSpeed * 0.85, d * 1.4);
      const steerX = (dx / d) * want - ship.vx;
      const steerY = (dy / d) * want - ship.vy;
      const steerLen = Math.hypot(steerX, steerY);
      if (steerLen > 1 && ship.fuel > 0) {
        const s = Math.min(steerLen, SHIP.thrustAccel * dt);
        ship.vx += (steerX / steerLen) * s;
        ship.vy += (steerY / steerLen) * s;
        ship.fuel = Math.max(0, ship.fuel - SHIP.autopilotBurn * dt);
        ship.thrusting = true;
        ship.thrustDir = Math.atan2(steerY, steerX);
        ship.angle = ship.thrustDir;
      }
    }
  }

  // Brake: kill velocity at a fuel cost.
  if (input.brake) {
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > 1 && ship.fuel > 0) {
      const cut = Math.min(sp, 300 * dt);
      ship.vx -= (ship.vx / sp) * cut;
      ship.vy -= (ship.vy / sp) * cut;
      ship.fuel = Math.max(0, ship.fuel - SHIP.brakeBurn * dt);
      ship.thrusting = true;
      ship.thrustDir = Math.atan2(-ship.vy, -ship.vx);
    }
  }

  applyGravity(ship, sector, dt);

  // Gentle drag so a drift eventually settles; space is kind, not frictionless here.
  ship.vx *= (1 - 0.02 * dt);
  ship.vy *= (1 - 0.02 * dt);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The sector edge pushes back — the Reach is charted space, not the void.
  if (ship.x < 60) { ship.x = 60; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD_W - 60) { ship.x = WORLD_W - 60; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < 60) { ship.y = 60; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD_H - 60) { ship.y = WORLD_H - 60; ship.vy = -Math.abs(ship.vy) * 0.4; }

  // Face the direction of travel when coasting.
  if (!ship.thrusting && speed > 30) ship.angle = Math.atan2(ship.vy, ship.vx);

  // Exhaust trail.
  if (ship.thrusting) {
    const bx = ship.x - Math.cos(ship.thrustDir) * 16;
    const by = ship.y - Math.sin(ship.thrustDir) * 16;
    ship.trail.push({ x: bx, y: by, life: 0.5, max: 0.5, r: 3 + Math.random() * 2 });
  }
  for (const p of ship.trail) { p.life -= dt; p.x -= ship.vx * dt * 0.2; p.y -= ship.vy * dt * 0.2; }
  ship.trail = ship.trail.filter((p) => p.life > 0);

  // Collisions: planets, stars, station, asteroids.
  const hit = (body, r) => dist(ship.x, ship.y, body.x, body.y) < r + 14;
  for (const star of sector.stars) {
    if (hit(star, star.r)) {
      ship.hull -= 30 * dt;
      ship.vx += (ship.x - star.x) * 2.2 * dt * 10;
      ship.vy += (ship.y - star.y) * 2.2 * dt * 10;
      events.starBurn = true;
    }
  }
  for (const p of sector.planets) {
    if (hit(p, p.r)) {
      const d = dist(ship.x, ship.y, p.x, p.y) || 1;
      const nx = (ship.x - p.x) / d, ny = (ship.y - p.y) / d;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.6 * into * nx; ship.vy -= 1.6 * into * ny;
        const impact = -into;
        if (impact > 60) { ship.hull -= impact * 0.06; events.hardBump = impact; }
        ship.x = p.x + nx * (p.r + 15); ship.y = p.y + ny * (p.r + 15);
      }
    }
  }
  for (const a of sector.asteroids) {
    if (hit(a, a.r)) {
      const d = dist(ship.x, ship.y, a.x, a.y) || 1;
      const nx = (ship.x - a.x) / d, ny = (ship.y - a.y) / d;
      ship.vx = nx * 140 + a.vx; ship.vy = ny * 140 + a.vy;
      ship.hull -= 4;
      events.asteroidHit = true;
      ship.x = a.x + nx * (a.r + 16); ship.y = a.y + ny * (a.r + 16);
    }
  }
  ship.hull = clamp(ship.hull, 0, 100);
  ship.fuel = clamp(ship.fuel, 0, 100);
  return { moved: Math.hypot(ship.x - prevX, ship.y - prevY) };
}
