// Drawing the Reach: nebulae, suns, worlds, the Wayfinder, bearings and the minimap.
// All art is procedural — no image files, everything drawn from the sector data.
import { RESOURCE_INFO, dist, clamp } from './world.js';
import { bearingCrossing } from './scan.js';

const VIEW_W = 1280, VIEW_H = 720;

// Procedural planet face: layered bands, craters and a terminator shadow.
function drawPlanet(ctx, p, time) {
  const g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.1, p.x, p.y, p.r);
  g.addColorStop(0, p.color);
  g.addColorStop(0.75, p.color);
  g.addColorStop(1, p.dark);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();

  // Surface bands, slowly rotating with the world.
  ctx.save();
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.clip();
  const rot = time * p.spinSpeed * 10;
  for (let i = 0; i < 5; i++) {
    const yy = p.y - p.r + ((i * 37 + rot * 40) % (p.r * 2));
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.10)';
    ctx.fillRect(p.x - p.r, yy, p.r * 2, p.r * 0.28);
  }
  // Craters / spots, seeded by position so they never jump around.
  const seed = (p.x * 7 + p.y * 13) % 97;
  for (let i = 0; i < 7; i++) {
    const a = ((seed + i * 53) % 360) * Math.PI / 180;
    const rr = p.r * (0.35 + ((seed + i * 29) % 50) / 100);
    const cx = p.x + Math.cos(a) * rr, cy = p.y + Math.sin(a) * rr * 0.8;
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.arc(cx, cy, p.r * (0.06 + ((i * 7) % 5) / 100), 0, Math.PI * 2); ctx.fill();
  }
  // Night side.
  const shade = ctx.createLinearGradient(p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,10,0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  ctx.restore();

  // Atmosphere.
  ctx.strokeStyle = p.atmo; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 2, 0, Math.PI * 2); ctx.stroke();

  // Rings for Pell.
  if (p.rings) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(232,205,150,0.55)'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.7, p.r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(232,205,150,0.30)'; ctx.lineWidth = 22;
    ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.95, p.r * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

function drawStar(ctx, s, time) {
  const pulse = 1 + Math.sin(time * 0.0012) * 0.03;
  const g = ctx.createRadialGradient(s.x, s.y, s.r * 0.2, s.x, s.y, s.glow * pulse);
  g.addColorStop(0, s.core);
  g.addColorStop(0.25, s.color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(s.x, s.y, s.glow * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = s.core;
  ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.82, 0, Math.PI * 2); ctx.fill();
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // Thrust flame.
  if (ship.thrusting) {
    const fl = 16 + Math.random() * 12;
    const fg = ctx.createLinearGradient(-14, 0, -14 - fl, 0);
    fg.addColorStop(0, 'rgba(255,220,140,0.95)');
    fg.addColorStop(0.5, 'rgba(255,140,60,0.75)');
    fg.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-12, -5); ctx.lineTo(-14 - fl, 0); ctx.lineTo(-12, 5); ctx.closePath(); ctx.fill();
  }
  // Hull: a survey dart with a dish — the silhouette you learn to love.
  ctx.fillStyle = '#e8f4ff';
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-8, -9); ctx.lineTo(-14, -4); ctx.lineTo(-14, 4); ctx.lineTo(-8, 9);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2a6a8a';
  ctx.beginPath(); ctx.arc(2, 0, 5.5, 0, Math.PI * 2); ctx.fill(); // cockpit
  ctx.strokeStyle = '#6ee7ff'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(2, 0, 5.5, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#cfe8f5'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(-20, -10); ctx.moveTo(-14, 4); ctx.lineTo(-20, 10); ctx.stroke(); // fins
  // Survey dish on the spine.
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath(); ctx.arc(-2, -8, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Exhaust trail.
  for (const pt of ship.trail) {
    ctx.fillStyle = `rgba(255,170,90,${(pt.life / pt.max) * 0.7})`;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * (pt.life / pt.max), 0, Math.PI * 2); ctx.fill();
  }

  // Scoop glow.
  if (ship.scooping) {
    ctx.strokeStyle = 'rgba(143,208,255,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ship.x, ship.y, 26 + Math.sin(time * 0.02) * 4, 0, Math.PI * 2); ctx.stroke();
  }
}

function label(ctx, x, y, text, color, size = 12) {
  ctx.font = `700 ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(2,6,14,0.85)';
  const w = ctx.measureText(text).width;
  ctx.fillRect(x - w / 2 - 5, y - size - 3, w + 10, size + 7);
  ctx.fillStyle = color || '#cfe8f5';
  ctx.fillText(text, x, y);
}

function drawMinimap(ctx, game) {
  const { sector, ship } = game;
  const mw = 218, mh = 152, mx = VIEW_W - mw - 14, my = VIEW_H - mh - 46;
  const sx = mw / 6000, sy = mh / 4200;
  ctx.fillStyle = 'rgba(3,10,24,0.78)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = 'rgba(110,231,255,0.4)'; ctx.lineWidth = 1;
  ctx.strokeRect(mx, my, mw, mh);
  for (const s of sector.stars) {
    ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.arc(mx + s.x * sx, my + s.y * sy, 4, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of sector.planets) {
    ctx.fillStyle = p.surveyed ? '#7ef0b2' : p.scanned ? '#8fd0ff' : p.color;
    ctx.beginPath(); ctx.arc(mx + p.x * sx, my + p.y * sy, p.surveyed ? 4 : 3, 0, Math.PI * 2); ctx.fill();
  }
  for (const d of sector.derelicts) {
    if (d.salvaged) continue;
    ctx.fillStyle = '#ffd97a';
    ctx.fillRect(mx + d.x * sx - 2.5, my + d.y * sy - 2.5, 5, 5);
  }
  if (sector.whisper.found) {
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath(); ctx.arc(mx + sector.whisper.x * sx, my + sector.whisper.y * sy, 5, 0, Math.PI * 2); ctx.fill();
  }
  // Viewport box + ship.
  const cam = game.camera;
  ctx.strokeStyle = 'rgba(207,232,245,0.55)';
  ctx.strokeRect(mx + cam.x * sx, my + cam.y * sy, VIEW_W * sx, VIEW_H * sy);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(mx + ship.x * sx, my + ship.y * sy, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8fb8cc';
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR CHART', mx + 4, my - 5);
}

export function render(ctx, game, time) {
  const { sector, ship, scan, camera } = game;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  // Nebulae.
  for (const n of sector.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, `rgba(${n.color},${n.a})`);
    g.addColorStop(1, `rgba(${n.color},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill();
  }
  // Stars, three parallax layers.
  for (const s of sector.sky) {
    const px = s.x - camera.x * (0.12 + s.layer * 0.1);
    const py = s.y - camera.y * (0.12 + s.layer * 0.1);
    if (px < camera.x - 20 || px > camera.x + VIEW_W + 20 || py < camera.y - 20 || py > camera.y + VIEW_H + 20) continue;
    const tw = 0.55 + Math.sin(time * 0.001 + s.tw) * 0.45;
    ctx.fillStyle = s.warm ? `rgba(255,220,170,${tw})` : `rgba(220,235,255,${tw})`;
    ctx.beginPath(); ctx.arc(px, py, s.r, 0, Math.PI * 2); ctx.fill();
  }

  // Triangulation bearings: dashed lines from each bearing point.
  for (const b of scan.bearings) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,217,122,0.75)';
    ctx.lineWidth = 2; ctx.setLineDash([12, 9]);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x + Math.cos(b.angle) * 4200, b.y + Math.sin(b.angle) * 4200);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Suspected site: the crossing, with its uncertainty circle.
  const cross = scan.bearings.length >= 3 ? bearingCrossing(scan.bearings) : null;
  if (cross && !sector.whisper.found) {
    const pulse = 14 + Math.sin(time * 0.004) * 5;
    ctx.strokeStyle = 'rgba(255,217,122,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cross.x, cross.y, pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cross.x, cross.y, pulse + 12, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,217,122,0.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.arc(cross.x, cross.y, Math.max(40, cross.spread), 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, cross.x, cross.y + pulse + 26, 'SUSPECTED SITE', '#ffd97a', 13);
  }

  // The Beacon itself.
  if (sector.whisper.found) {
    const w = sector.whisper;
    const pulse = 1 + Math.sin(time * 0.003) * 0.15;
    const g = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, 190 * pulse);
    g.addColorStop(0, 'rgba(255,217,122,0.5)');
    g.addColorStop(1, 'rgba(255,217,122,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(w.x, w.y, 190 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(w.x, w.y, 16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(w.x, w.y, 26, 0, Math.PI * 2); ctx.stroke();
    label(ctx, w.x, w.y - 40, 'THE LOST BEACON', '#ffd97a', 14);
  }

  for (const s of sector.stars) drawStar(ctx, s, time);
  for (const p of sector.planets) drawPlanet(ctx, p, time);

  // Asteroids.
  ctx.fillStyle = '#8a7a66';
  for (const a of sector.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y); ctx.rotate(a.rot);
    ctx.beginPath();
    ctx.moveTo(-a.r, -a.r * 0.4); ctx.lineTo(-a.r * 0.3, -a.r); ctx.lineTo(a.r * 0.8, -a.r * 0.5);
    ctx.lineTo(a.r, a.r * 0.5); ctx.lineTo(a.r * 0.2, a.r); ctx.lineTo(-a.r * 0.7, a.r * 0.6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Derelicts: broken hulls, gold when unsalvaged.
  for (const d of sector.derelicts) {
    ctx.save();
    ctx.translate(d.x, d.y); ctx.rotate(0.6);
    ctx.fillStyle = d.salvaged ? '#5a6a7a' : '#c9a86a';
    ctx.fillRect(-22, -7, 44, 14);
    ctx.fillStyle = d.salvaged ? '#3d4a58' : '#8a6a30';
    ctx.fillRect(6, -11, 12, 22);
    ctx.restore();
    if (!d.salvaged) {
      const blink = 0.5 + Math.sin(time * 0.004 + d.x) * 0.5;
      ctx.fillStyle = `rgba(255,217,122,${blink})`;
      ctx.beginPath(); ctx.arc(d.x + 26, d.y - 12, 3, 0, Math.PI * 2); ctx.fill();
    }
    label(ctx, d.x, d.y - 34, d.name, d.salvaged ? '#7a8a99' : '#ffd97a', 11);
  }

  // Home station.
  const st = sector.station;
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(time * 0.0002);
  ctx.strokeStyle = '#6ee7ff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, st.r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#2a6a8a';
  ctx.fillRect(-st.r, -6, st.r * 2, 12);
  ctx.fillRect(-6, -st.r, 12, st.r * 2);
  ctx.restore();
  ctx.fillStyle = '#eaf7ff';
  ctx.beginPath(); ctx.arc(st.x, st.y, 12, 0, Math.PI * 2); ctx.fill();
  label(ctx, st.x, st.y - st.r - 12, st.name, '#6ee7ff', 12);

  // Autopilot waypoint.
  if (ship.autopilot) {
    ctx.strokeStyle = 'rgba(110,231,255,0.85)'; ctx.lineWidth = 2;
    const r = 10 + Math.sin(time * 0.006) * 3;
    ctx.beginPath(); ctx.arc(ship.autopilot.x, ship.autopilot.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ship.autopilot.x - 16, ship.autopilot.y); ctx.lineTo(ship.autopilot.x + 16, ship.autopilot.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ship.autopilot.x, ship.autopilot.y - 16); ctx.lineTo(ship.autopilot.x, ship.autopilot.y + 16); ctx.stroke();
    ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.moveTo(ship.x, ship.y); ctx.lineTo(ship.autopilot.x, ship.autopilot.y); ctx.stroke();
    ctx.setLineDash([]);
  }

  // Scan pulse ring.
  if (scan.scanPulse > 0) {
    const pr = (1 - scan.scanPulse) * 420;
    ctx.strokeStyle = `rgba(110,231,255,${scan.scanPulse * 0.9})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(scan.scanPulseX, scan.scanPulseY, pr, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = `rgba(110,231,255,${scan.scanPulse * 0.4})`;
    ctx.beginPath(); ctx.arc(scan.scanPulseX, scan.scanPulseY, pr * 0.7, 0, Math.PI * 2); ctx.stroke();
  }

  drawShip(ctx, ship, time);

  // World labels for planets (name + state).
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  for (const p of sector.planets) {
    let tag = p.name;
    if (p.surveyed) tag += ' ✓';
    else if (p.scanned) tag += ' — ' + RESOURCE_INFO[p.resource].name;
    label(ctx, p.x, p.y - p.r - 12, tag, p.surveyed ? '#7ef0b2' : '#cfe8f5', 12);
    if (p.gasGiant) {
      ctx.strokeStyle = 'rgba(143,208,255,0.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 130, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      label(ctx, p.x, p.y + p.r + 148, 'SCOOP ZONE — E to hold, watch the radiation', '#8fd0ff', 10);
    }
  }

  // Off-screen pointer to the suspected site / beacon.
  const target = sector.whisper.found ? sector.whisper : (cross || null);
  if (target && game.phase === 'playing') {
    const cx = camera.x + VIEW_W / 2, cy = camera.y + VIEW_H / 2;
    const dx = target.x - cx, dy = target.y - cy;
    if (Math.abs(dx) > VIEW_W / 2 - 40 || Math.abs(dy) > VIEW_H / 2 - 40) {
      const ang = Math.atan2(dy, dx);
      const ex = cx + Math.cos(ang) * (VIEW_W / 2 - 60);
      const ey = cy + Math.sin(ang) * (VIEW_H / 2 - 60);
      ctx.save();
      ctx.translate(ex, ey); ctx.rotate(ang);
      ctx.fillStyle = '#ffd97a';
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
      ctx.restore();
      label(ctx, ex, ey + 26, sector.whisper.found ? 'BEACON' : 'SUSPECTED SITE', '#ffd97a', 11);
    }
  }

  ctx.restore();

  // Minimap (screen space).
  if (game.phase === 'playing' || game.phase === 'paused') drawMinimap(ctx, game);

  // Radiation warning vignette while scooping.
  if (ship.scooping) {
    const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
    vg.addColorStop(0, 'rgba(255,80,40,0)');
    vg.addColorStop(1, 'rgba(255,80,40,0.22)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
