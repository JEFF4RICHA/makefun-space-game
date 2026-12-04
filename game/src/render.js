// Everything the eye sees: the starfield, the worlds, the ship, the HUD
// (resources, fuel, clock, log), the minimap, and the title/end screens.
// One canvas, one camera that follows the ship.
import {
  CHART_RANGE, FUEL_MAX, HULL_MAX, MISSION_SECONDS, RESOURCE_LABEL,
  SCAN_RADIUS, VIEW_H, VIEW_W, WORLD_H, WORLD_W,
} from './config.js';
import { chartableTotal, chartedCount } from './world.js';
import { chartableInRange } from './game.js';
import { recentLog } from './log.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const FONT = '"Segoe UI", system-ui, sans-serif';
const MONO = '"Cascadia Mono", "SF Mono", Consolas, monospace';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(7, 16, 34, 0.78)';
  ctx.strokeStyle = 'rgba(96, 196, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(255,255,255,0.12)') {
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * Math.min(1, Math.max(0, frac))), h, 4);
  ctx.fill();
}

function clockText(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function drawStarfield(ctx, game, time) {
  const g = ctx.createRadialGradient(640, 360, 80, 640, 360, 900);
  g.addColorStop(0, '#0a1230');
  g.addColorStop(0.55, '#070d22');
  g.addColorStop(1, '#04060f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const n of game.world.nebulae) {
    const nx = n.x - game.camera.x + VIEW_W / 2;
    const ny = n.y - game.camera.y + VIEW_H / 2;
    if (nx < -n.r || nx > VIEW_W + n.r || ny < -n.r || ny > VIEW_H + n.r) continue;
    const ng = ctx.createRadialGradient(nx, ny, 0, nx, ny, n.r);
    ng.addColorStop(0, `hsla(${n.hue}, 70%, 55%, ${n.alpha})`);
    ng.addColorStop(1, 'hsla(220, 70%, 50%, 0)');
    ctx.fillStyle = ng;
    ctx.fillRect(nx - n.r, ny - n.r, n.r * 2, n.r * 2);
  }
  for (const s of game.world.stars) {
    const sx = s.x - game.camera.x + VIEW_W / 2;
    const sy = s.y - game.camera.y + VIEW_H / 2;
    if (sx < 0 || sx > VIEW_W || sy < 0 || sy > VIEW_H) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.6 + s.twinkle);
    ctx.fillStyle = s.warm ? `rgba(255, 224, 178, ${tw})` : `rgba(214, 232, 255, ${tw})`;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStar(ctx, game) {
  const s = game.world.star;
  const x = s.x - game.camera.x + VIEW_W / 2;
  const y = s.y - game.camera.y + VIEW_H / 2;
  const glow = ctx.createRadialGradient(x, y, s.r * 0.4, x, y, s.r * 3.2);
  glow.addColorStop(0, 'rgba(255, 196, 90, 0.5)');
  glow.addColorStop(0.4, 'rgba(255, 140, 60, 0.16)');
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - s.r * 3.2, y - s.r * 3.2, s.r * 6.4, s.r * 6.4);
  const body = ctx.createRadialGradient(x - s.r * 0.3, y - s.r * 0.3, 4, x, y, s.r);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.5, '#ffc95e');
  body.addColorStop(1, '#f07f2e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, s.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `600 13px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('VELA PRIME', x, y + s.r + 20);
}

function drawOrbit(ctx, game, radius) {
  const cx = game.world.star.x - game.camera.x + VIEW_W / 2;
  const cy = game.world.star.y - game.camera.y + VIEW_H / 2;
  ctx.strokeStyle = 'rgba(140, 190, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 7]);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawPlanet(ctx, game, p, time) {
  const x = p.x - game.camera.x + VIEW_W / 2;
  const y = p.y - game.camera.y + VIEW_H / 2;
  if (x < -160 || x > VIEW_W + 160 || y < -160 || y > VIEW_H + 160) return;
  if (p.ring) {
    ctx.strokeStyle = 'rgba(200, 230, 255, 0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(x, y, p.radius * 1.9, p.radius * 0.55, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(200, 230, 255, 0.22)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(x, y, p.radius * 2.2, p.radius * 0.68, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  const g = ctx.createRadialGradient(x - p.radius * 0.35, y - p.radius * 0.35, 2, x, y, p.radius);
  g.addColorStop(0, p.color);
  g.addColorStop(1, p.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  // Kind-specific surface marks.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  if (p.kind === 'lava') {
    ctx.beginPath(); ctx.arc(x - 8, y + 4, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 10, y - 8, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 2, y + 12, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 220, 120, 0.85)';
    ctx.beginPath(); ctx.arc(x - 8, y + 4, 3, 0, Math.PI * 2); ctx.fill();
  } else if (p.kind === 'ocean') {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(x - 6, y - 10, 12, 4, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 8, y + 8, 10, 3, -0.3, 0, Math.PI * 2); ctx.fill();
  } else if (p.kind === 'rock') {
    ctx.beginPath(); ctx.arc(x - 6, y - 4, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 7, y + 6, 3, 0, Math.PI * 2); ctx.fill();
  } else if (p.kind === 'ice') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(x, y - p.radius + 6, p.radius * 0.7, 7, 0, 0, Math.PI * 2); ctx.fill();
  } else if (p.kind === 'anomaly') {
    ctx.strokeStyle = 'rgba(220, 180, 255, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, p.radius * 0.6, time * 0.8, time * 0.8 + Math.PI * 1.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, p.radius * 0.35, -time * 0.6, -time * 0.6 + Math.PI);
    ctx.stroke();
  }
  // Charted tick, or a faint ring while it waits.
  if (p.charted) {
    ctx.strokeStyle = '#7dff9a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, p.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#7dff9a';
    ctx.font = `700 15px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText('✓', x + p.radius + 12, y - p.radius - 2);
  } else {
    ctx.strokeStyle = 'rgba(255, 215, 106, 0.55)';
    ctx.setLineDash([4, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, p.radius + CHART_RANGE * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = 'rgba(235, 244, 255, 0.95)';
  ctx.font = `600 13px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(p.name.toUpperCase(), x, y - p.radius - 10);
}

function drawSite(ctx, game, site, time) {
  if (!site.found) return;
  const x = site.x - game.camera.x + VIEW_W / 2;
  const y = site.y - game.camera.y + VIEW_H / 2;
  if (x < -120 || x > VIEW_W + 120 || y < -120 || y > VIEW_H + 120) return;
  if (site.kind === 'derelict') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.5);
    ctx.fillStyle = '#8d97a8';
    ctx.fillRect(-26, -6, 52, 12);
    ctx.fillStyle = '#5c6675';
    ctx.fillRect(-10, -12, 20, 6);
    ctx.fillStyle = 'rgba(255, 120, 90, 0.9)';
    ctx.beginPath(); ctx.arc(24, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else {
    const pulse = 0.5 + 0.5 * Math.sin(time * 2);
    ctx.strokeStyle = `rgba(190, 140, 255, ${0.4 + pulse * 0.4})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, site.radius + pulse * 8, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#c9a6ff';
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
  }
  if (site.charted) {
    ctx.strokeStyle = '#7dff9a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, site.radius + 6, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(235, 244, 255, 0.95)';
  ctx.font = `600 13px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(site.name.toUpperCase(), x, y - site.radius - 10);
}

function drawStation(ctx, game) {
  const s = game.world.station;
  const x = s.x - game.camera.x + VIEW_W / 2;
  const y = s.y - game.camera.y + VIEW_H / 2;
  if (x < -120 || x > VIEW_W + 120 || y < -120 || y > VIEW_H + 120) return;
  ctx.strokeStyle = 'rgba(120, 220, 255, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#cfe6ff';
  ctx.fillRect(x - 16, y - 5, 32, 10);
  ctx.fillStyle = '#7fb6e8';
  ctx.fillRect(x - 5, y - 14, 10, 28);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(235, 244, 255, 0.95)';
  ctx.font = `600 13px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('PORT VELA', x, y - 44);
  ctx.strokeStyle = 'rgba(125, 255, 154, 0.5)';
  ctx.setLineDash([4, 5]);
  ctx.beginPath(); ctx.arc(x, y, 130, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
}

function drawAsteroids(ctx, game) {
  for (const rock of game.world.asteroids) {
    const x = rock.x - game.camera.x + VIEW_W / 2;
    const y = rock.y - game.camera.y + VIEW_H / 2;
    if (x < -30 || x > VIEW_W + 30 || y < -30 || y > VIEW_H + 30) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.angle);
    ctx.fillStyle = rock.shade > 0.5 ? '#6f6a63' : '#57524c';
    ctx.beginPath();
    const n = 7;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      const r = rock.r * (0.75 + 0.25 * Math.sin(i * 2.3 + rock.angle));
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawShip(ctx, game) {
  const ship = game.ship;
  const x = ship.x - game.camera.x + VIEW_W / 2;
  const y = ship.y - game.camera.y + VIEW_H / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 10;
    const fg = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
    fg.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
    fg.addColorStop(1, 'rgba(255, 110, 40, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-14 - flick, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8f1ff';
  ctx.strokeStyle = '#5f7ea8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#59c8ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff8a5c';
  ctx.fillRect(-12, -8, 3, 4);
  ctx.fillRect(-12, 4, 3, 4);
  ctx.restore();
  // Soft glow so the ship reads against the dark.
  ctx.strokeStyle = 'rgba(140, 200, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x, y, 24, 0, Math.PI * 2); ctx.stroke();
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    const x = p.x - game.camera.x + VIEW_W / 2;
    const y = p.y - game.camera.y + VIEW_H / 2;
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x, y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRoute(ctx, game) {
  const ship = game.ship;
  const sx = ship.x - game.camera.x + VIEW_W / 2;
  const sy = ship.y - game.camera.y + VIEW_H / 2;
  const dest = game.target ?? game.waypoint;
  if (!dest) return;
  const dx = dest.x - game.camera.x + VIEW_W / 2;
  const dy = dest.y - game.camera.y + VIEW_H / 2;
  ctx.strokeStyle = 'rgba(255, 215, 106, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(dx, dy);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(dx, dy, 4, 0, Math.PI * 2);
  ctx.fill();
  const dist = Math.hypot(dest.x - ship.x, dest.y - ship.y);
  const label = game.target ? game.target.name : 'WAYPOINT';
  const fuelNeed = Math.round((dist / 300) * 2);
  ctx.font = `600 12px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255, 215, 106, 0.95)';
  ctx.fillText(`${label} · ${Math.round(dist)} km · ~${fuelNeed} fuel`, dx + 10, dy - 10);
}

function drawScan(ctx, game) {
  if (game.scan.t >= 1) return;
  const x = game.ship.x - game.camera.x + VIEW_W / 2;
  const y = game.ship.y - game.camera.y + VIEW_H / 2;
  const r = SCAN_RADIUS * game.scan.t;
  ctx.strokeStyle = `rgba(90, 220, 255, ${0.8 * (1 - game.scan.t)})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = `rgba(90, 220, 255, ${0.25 * (1 - game.scan.t)})`;
  ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0, Math.PI * 2); ctx.stroke();
}

function drawHud(ctx, game) {
  const charted = chartedCount(game.world);
  const total = chartableTotal(game.world);
  // Top-left: mission plate + resources.
  panel(ctx, 16, 14, 348, 118);
  ctx.fillStyle = '#ffd76a';
  ctx.font = `700 16px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('AURORA DRIFT', 30, 38);
  ctx.fillStyle = 'rgba(214, 232, 255, 0.85)';
  ctx.font = `12px ${MONO}`;
  ctx.fillText('SURVEY SHIP AURORA · VELA REACH', 30, 56);
  let ry = 78;
  for (const key of ['helium', 'titanium', 'xenocrystal', 'artifact']) {
    ctx.fillStyle = 'rgba(214, 232, 255, 0.9)';
    ctx.font = `600 12px ${MONO}`;
    ctx.fillText(`${RESOURCE_LABEL[key]}`, 30, ry);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 13px ${MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(game.resources[key]), 348, ry);
    ctx.textAlign = 'left';
    ry += 17;
  }
  // Top-center: clock + charted.
  panel(ctx, 500, 14, 280, 58);
  ctx.fillStyle = game.timeLeft < 60 ? '#ff7a5c' : '#ffffff';
  ctx.font = `700 24px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(`T-${clockText(game.timeLeft)}`, 640, 42);
  ctx.fillStyle = 'rgba(214, 232, 255, 0.85)';
  ctx.font = `12px ${MONO}`;
  ctx.fillText(`CHARTED ${charted}/${total}`, 640, 62);
  // Top-right: fuel + hull.
  panel(ctx, 916, 14, 348, 86);
  ctx.fillStyle = 'rgba(214, 232, 255, 0.9)';
  ctx.font = `600 12px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('FUEL', 930, 38);
  bar(ctx, 990, 28, 220, 12, game.fuel / FUEL_MAX, game.fuel < 25 ? '#ff7a5c' : '#59c8ff');
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 13px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(game.fuel)}`, 1250, 40);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(214, 232, 255, 0.9)';
  ctx.font = `600 12px ${MONO}`;
  ctx.fillText('HULL', 930, 66);
  bar(ctx, 990, 56, 220, 12, game.hull / HULL_MAX, game.hull < 30 ? '#ff7a5c' : '#7dff9a');
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 13px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(game.hull)}`, 1250, 68);
  ctx.textAlign = 'left';
  if (game.scan.cooldown > 0) {
    ctx.fillStyle = 'rgba(214, 232, 255, 0.7)';
    ctx.font = `12px ${MONO}`;
    ctx.fillText(`SCAN ${game.scan.cooldown.toFixed(1)}s`, 930, 90);
  }
  // Right: the discovery log.
  panel(ctx, 916, 112, 348, 218);
  ctx.fillStyle = '#ffd76a';
  ctx.font = `700 13px ${MONO}`;
  ctx.fillText('DISCOVERY LOG', 930, 136);
  ctx.font = `12px ${MONO}`;
  let ly = 158;
  for (const entry of recentLog(game.log, 8)) {
    ctx.fillStyle = 'rgba(140, 200, 255, 0.9)';
    ctx.fillText(entry.at, 930, ly);
    ctx.fillStyle = 'rgba(235, 244, 255, 0.92)';
    const text = entry.text.length > 34 ? `${entry.text.slice(0, 34)}…` : entry.text;
    ctx.fillText(text, 1000, ly);
    ly += 20;
  }
  // Bottom-left: controls.
  ctx.fillStyle = 'rgba(214, 232, 255, 0.75)';
  ctx.font = `12px ${MONO}`;
  ctx.fillText('W/↑ thrust · A/D steer · S brake · SPACE scan · E chart · click plot course · P pause · M mute', 16, 700);
  // Chart prompt.
  const near = chartableInRange(game);
  if (near && game.screen === SCREEN_PLAY) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = `700 16px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(`Press E — CHART ${near.name.toUpperCase()}`, 640, 640);
  }
  if (game.docked && game.screen === SCREEN_PLAY) {
    ctx.fillStyle = '#7dff9a';
    ctx.font = `700 14px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText('DOCKED — REFUELLING', 640, 664);
  }
  if (game.fuel <= 0 && game.screen === SCREEN_PLAY) {
    ctx.fillStyle = '#ff7a5c';
    ctx.font = `700 16px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(`OUT OF FUEL — rescue in ${Math.max(0, 8 - game.stranded).toFixed(0)}s`, 640, 664);
  }
  // Discovery banner.
  if (game.banner && game.elapsed < game.banner.until) {
    const alpha = Math.min(1, (game.banner.until - game.elapsed) / 0.6);
    ctx.globalAlpha = alpha;
    panel(ctx, 390, 130, 500, 74);
    ctx.fillStyle = '#ffd76a';
    ctx.font = `700 19px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(game.banner.title, 640, 160);
    ctx.fillStyle = 'rgba(235, 244, 255, 0.95)';
    ctx.font = `13px ${FONT}`;
    ctx.fillText(game.banner.sub, 640, 186);
    ctx.globalAlpha = 1;
  }
  drawMinimap(ctx, game);
}

function drawMinimap(ctx, game) {
  const mw = 208;
  const mh = 144;
  const mx = VIEW_W - mw - 16;
  const my = VIEW_H - mh - 16;
  panel(ctx, mx, my, mw, mh);
  const sx = mw / WORLD_W;
  const sy = mh / WORLD_H;
  const px = (x) => mx + x * sx;
  const py = (y) => my + y * sy;
  ctx.fillStyle = '#ffc95e';
  ctx.beginPath(); ctx.arc(px(game.world.star.x), py(game.world.star.y), 5, 0, Math.PI * 2); ctx.fill();
  for (const p of game.world.planets) {
    if (!p.found) continue;
    ctx.fillStyle = p.charted ? '#7dff9a' : p.color;
    ctx.beginPath(); ctx.arc(px(p.x), py(p.y), p.charted ? 3.5 : 3, 0, Math.PI * 2); ctx.fill();
  }
  for (const site of game.world.sites) {
    if (!site.found) continue;
    ctx.fillStyle = site.charted ? '#7dff9a' : '#c9a6ff';
    ctx.fillRect(px(site.x) - 3, py(site.y) - 3, 6, 6);
  }
  ctx.strokeStyle = '#7fb6e8';
  ctx.lineWidth = 1;
  ctx.strokeRect(px(game.world.station.x) - 4, py(game.world.station.y) - 4, 8, 8);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px(game.ship.x), py(game.ship.y), 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.strokeRect(mx + (game.camera.x - VIEW_W / 2) * sx, my + (game.camera.y - VIEW_H / 2) * sy, VIEW_W * sx, VIEW_H * sy);
  ctx.fillStyle = 'rgba(214, 232, 255, 0.8)';
  ctx.font = `600 10px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('VELA REACH', mx + 6, my + 13);
}

function drawTitle(ctx, game, time) {
  ctx.fillStyle = 'rgba(3, 6, 15, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffd76a';
  ctx.font = `700 64px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('AURORA DRIFT', 640, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = `20px ${MONO}`;
  ctx.fillText('CHART THE VELA REACH', 640, 292);
  ctx.fillStyle = 'rgba(214, 232, 255, 0.9)';
  ctx.font = `15px ${FONT}`;
  ctx.fillText('Six worlds. Two lost signals. Twelve minutes of fuel and nerve.', 640, 330);
  ctx.fillText('Fly with W A S D or the arrow keys. Scan with Space. Chart with E.', 640, 358);
  ctx.fillText('Click a world to plot a course. Bring the log home to Port Vela.', 640, 386);
  const pulse = 0.6 + 0.4 * Math.sin(time * 2.4);
  ctx.fillStyle = `rgba(255, 215, 106, ${pulse})`;
  ctx.font = `700 18px ${MONO}`;
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', 640, 460);
  ctx.fillStyle = 'rgba(214, 232, 255, 0.65)';
  ctx.font = `12px ${MONO}`;
  ctx.fillText('A complete, original space exploration game · offline · no network', 640, 500);
}

function drawOver(ctx, game) {
  const r = game.result;
  ctx.fillStyle = 'rgba(3, 6, 15, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 340, 110, 600, 500);
  const titles = {
    complete: 'MISSION COMPLETE',
    time: 'TIME UP',
    fuel: 'OUT OF FUEL',
    hull: 'HULL LOST',
  };
  const colors = { complete: '#7dff9a', time: '#ffd76a', fuel: '#ff7a5c', hull: '#ff7a5c' };
  ctx.fillStyle = colors[r.outcome] ?? '#ffffff';
  ctx.font = `700 34px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(titles[r.outcome] ?? 'MISSION OVER', 640, 168);
  ctx.fillStyle = 'rgba(235, 244, 255, 0.92)';
  ctx.font = `14px ${FONT}`;
  const subs = {
    complete: 'The Vela Reach is charted. Aurora is home.',
    time: 'The window closed with the Reach half-charted.',
    fuel: 'Aurora drifts cold. A tug is on its way.',
    hull: 'A rock the size of a house ended the run.',
  };
  ctx.fillText(subs[r.outcome] ?? '', 640, 198);
  const rows = [
    ['WORLDS CHARTED', `${r.charted} / ${r.total}`],
    ['HELIUM-3', String(r.resources.helium)],
    ['TITANIUM', String(r.resources.titanium)],
    ['XENOCRYSTAL', String(r.resources.xenocrystal)],
    ['ARTIFACTS', String(r.resources.artifact)],
    ['TIME LEFT', `T-${clockText(r.timeLeft)}`],
    ['SCORE', String(r.score)],
  ];
  let y = 246;
  ctx.font = `600 15px ${MONO}`;
  for (const [label, value] of rows) {
    ctx.fillStyle = 'rgba(214, 232, 255, 0.9)';
    ctx.textAlign = 'left';
    ctx.fillText(label, 400, y);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 15px ${MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(value, 880, y);
    ctx.font = `600 15px ${MONO}`;
    y += 30;
  }
  ctx.strokeStyle = 'rgba(255, 215, 106, 0.5)';
  ctx.beginPath(); ctx.moveTo(400, 246 + 6 * 30 + 4); ctx.lineTo(880, 246 + 6 * 30 + 4); ctx.stroke();
  ctx.fillStyle = 'rgba(214, 232, 255, 0.85)';
  ctx.font = `13px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('PRESS R TO FLY AGAIN', 640, 570);
}

/** Draw one frame. `time` is seconds since boot, for twinkle and pulses. */
export function render(ctx, game, time) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawStarfield(ctx, game, time);
  ctx.save();
  for (const p of game.world.planets) drawOrbit(ctx, game, p.orbit);
  drawStar(ctx, game);
  drawAsteroids(ctx, game);
  for (const p of game.world.planets) {
    if (p.found) drawPlanet(ctx, game, p, time);
  }
  for (const site of game.world.sites) drawSite(ctx, game, site, time);
  drawStation(ctx, game);
  drawRoute(ctx, game);
  drawScan(ctx, game);
  drawParticles(ctx, game);
  drawShip(ctx, game);
  ctx.restore();
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(255, 240, 200, ${Math.min(0.35, game.flash)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (game.screen === SCREEN_PLAY || game.screen === SCREEN_OVER) drawHud(ctx, game);
  if (game.screen === SCREEN_TITLE) drawTitle(ctx, game, time);
  if (game.screen === SCREEN_OVER) drawOver(ctx, game);
}
