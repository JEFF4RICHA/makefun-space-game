// AURORA DRIFT — the game itself: fly the survey ship Aurora through the
// Vela Reach, chart six worlds and two hidden sites, mind fuel and the
// mission clock, and bring the log home to Port Vela.
import {
  BRAKE_BURN, CHART_FUEL_BONUS, CHART_RANGE, CHART_SCORE, DOCK_RANGE,
  FUEL_MAX, HULL_MAX, MISSION_SECONDS, REFUEL_RATE, RESOURCE_VALUE,
  SCAN_COOLDOWN, SCAN_COST, SCAN_RADIUS, SHIP_MAX_SPEED, STEP,
  STATION, THRUST_BURN, VIEW_H, VIEW_W, WORLD_H, WORLD_W,
} from './config.js';
import { angleDiff, angleTo, clampToWorld, createShip, stepShip } from './physics.js';
import { addLog, createLog } from './log.js';
import { chartableTotal, chartables, chartedCount, createWorld, stepWorld } from './world.js';
import { endFrame, keyDown, keyPressed, mouseClicked } from './input.js';
import {
  playDiscovery, playDock, playScan, playThud, setThrust, toggleMute, unlockAudio,
} from './audio.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** A fresh mission, ready at the title screen. */
export function createGame(seed) {
  const world = createWorld(seed);
  return {
    seed,
    screen: SCREEN_TITLE,
    world,
    ship: createShip(STATION.x + 70, STATION.y + 70),
    camera: { x: STATION.x + 70, y: STATION.y + 70 },
    fuel: FUEL_MAX,
    hull: HULL_MAX,
    timeLeft: MISSION_SECONDS,
    elapsed: 0,
    resources: { helium: 0, titanium: 0, xenocrystal: 0, artifact: 0 },
    log: createLog(),
    banner: null,
    scan: { t: 0, cooldown: 0 },
    waypoint: null, // { x, y, label } plotted by click, or null
    target: null, // chartable body the course is plotted to, or null
    particles: [],
    result: null, // { outcome, score, ... } on the end screen
    stranded: 0, // seconds out of fuel while adrift
    docked: false,
    flash: 0, // white flash timer after a discovery
    surveyIndex: 0, // autopilot's search pattern when nothing is on the scope
  };
}

/** Start a fresh mission from the title screen. */
export function startMission(game) {
  const fresh = createGame(game.seed);
  fresh.screen = SCREEN_PLAY;
  addLog(fresh.log, fresh.timeLeft, 'MISSION START — chart the Reach.');
  addLog(fresh.log, fresh.timeLeft, 'Six worlds, two lost signals. Go.');
  showBanner(fresh, 'MISSION START', 'Chart the Vela Reach — six worlds, two lost signals.');
  return fresh;
}

/** Score: charting plus the value of everything hauled home. */
export function scoreGame(game) {
  let score = chartedCount(game.world) * CHART_SCORE;
  for (const [key, amount] of Object.entries(game.resources)) {
    score += amount * (RESOURCE_VALUE[key] ?? 0);
  }
  if (game.result?.outcome === 'complete') score += Math.round(game.timeLeft) * 2;
  return score;
}

function showBanner(game, title, sub) {
  game.banner = { title, sub, until: game.elapsed + 3.2 };
}

function burst(game, x, y, color, n = 26) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 160;
    game.particles.push({
      x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      life: 0.5 + Math.random() * 0.7, max: 1.2, color, r: 1.5 + Math.random() * 2.5,
    });
  }
}

function nearestChartable(game, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const body of chartables(game.world)) {
    if (body.charted || !body.found) continue;
    const d = Math.hypot(body.x - game.ship.x, body.y - game.ship.y) - body.radius;
    if (d < bestD) { best = body; bestD = d; }
  }
  return best;
}

function chartBody(game, body, audio) {
  body.charted = true;
  for (const [key, amount] of Object.entries(body.yield)) {
    game.resources[key] = (game.resources[key] ?? 0) + amount;
  }
  game.fuel = Math.min(FUEL_MAX, game.fuel + CHART_FUEL_BONUS);
  const gains = Object.entries(body.yield)
    .map(([k, v]) => `+${v} ${k.toUpperCase()}`)
    .join('  ');
  addLog(game.log, game.timeLeft, `CHARTED ${body.name}`);
  addLog(game.log, game.timeLeft, `SALVAGE ${gains}`);
  showBanner(game, `DISCOVERY — ${body.name}`, body.blurb);
  burst(game, body.x, body.y, '#ffd76a', 34);
  game.flash = 0.25;
  playDiscovery(audio);
  if (game.target === body) game.target = null;
  if (game.waypoint?.body === body) game.waypoint = null;
}

/** Send out a scan pulse: hidden bodies in range appear on the scope. */
export function fireScan(game, audio) {
  if (game.scan.cooldown > 0 || game.fuel < SCAN_COST) return;
  game.fuel -= SCAN_COST;
  game.scan.t = 0;
  game.scan.cooldown = SCAN_COOLDOWN;
  playScan(audio);
  let found = 0;
  for (const body of chartables(game.world)) {
    if (body.found) continue;
    const d = Math.hypot(body.x - game.ship.x, body.y - game.ship.y);
    if (d < SCAN_RADIUS + 200) {
      body.found = true;
      found += 1;
      addLog(game.log, game.timeLeft, `SCAN — contact: ${body.name}.`);
    }
  }
  if (found === 0) addLog(game.log, game.timeLeft, 'SCAN — nothing new in range.');
  else showBanner(game, 'SCAN CONTACT', found === 1 ? 'One unknown body on the scope.' : `${found} unknown bodies on the scope.`);
}

/** Close the mission with an outcome and its summary. */
export function endMission(game, outcome, audio) {
  game.screen = SCREEN_OVER;
  game.result = {
    outcome,
    score: 0,
    charted: chartedCount(game.world),
    total: chartableTotal(game.world),
    timeLeft: Math.max(0, Math.round(game.timeLeft)),
    resources: { ...game.resources },
  };
  game.result.score = scoreGame(game);
  setThrust(audio, false, 0);
  const lines = {
    complete: 'MISSION COMPLETE — Reach charted.',
    time: 'TIME UP — the window closed.',
    fuel: 'OUT OF FUEL — tug inbound.',
    hull: 'HULL LOST — the belt wins.',
  };
  addLog(game.log, game.timeLeft, lines[outcome]);
}

function stepParticles(game, dt) {
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  if (game.flash > 0) game.flash -= dt;
}

/** Steer toward a point: turn to face it, thrust when lined up. */
export function steerToward(ship, x, y) {
  const want = angleTo(ship, x, y);
  const diff = angleDiff(ship.angle, want);
  const dist = Math.hypot(x - ship.x, y - ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  const brake = dist < 140 && speed > 60;
  return {
    turn: Math.abs(diff) < 0.08 ? 0 : diff > 0 ? 1 : -1,
    thrust: Math.abs(diff) < 0.9 && !brake,
    brake,
  };
}

// Survey points the autopilot sweeps when nothing is on the scope: the
// derelict's last known bearing, the Choir's, the Shroud's orbit, and the
// far side of the star. Sweeping them with scans finds the hidden bodies.
const SURVEY_POINTS = [
  { x: 2150, y: 430 },
  { x: 2250, y: 1450 },
  { x: 480, y: 590 },
  { x: 1300, y: 240 },
];

/**
 * The autopilot: the objective is the nearest uncharted world found, the
 * station when fuel runs low, and home once everything is charted. It also
 * charts on arrival. Used by click-to-fly and by the screenshot scenes.
 */
export function autopilotDrive(game) {
  const ship = game.ship;
  const allCharted = chartedCount(game.world) === chartableTotal(game.world);
  if (allCharted) return steerToward(ship, game.world.station.x, game.world.station.y);
  if (game.fuel < 40) {
    const d = Math.hypot(game.world.station.x - ship.x, game.world.station.y - ship.y);
    if (d < DOCK_RANGE) return { turn: 0, thrust: false, brake: true };
    return steerToward(ship, game.world.station.x, game.world.station.y);
  }
  let best = null;
  let bestD = Infinity;
  for (const body of chartables(game.world)) {
    if (body.charted || !body.found) continue;
    const d = Math.hypot(body.x - ship.x, body.y - ship.y);
    if (d < bestD) { best = body; bestD = d; }
  }
  if (best) return steerToward(ship, best.x, best.y);
  const point = SURVEY_POINTS[game.surveyIndex % SURVEY_POINTS.length];
  const d = Math.hypot(point.x - ship.x, point.y - ship.y);
  if (d < 120) {
    game.surveyIndex += 1;
    return { turn: 0, thrust: false, brake: true };
  }
  return steerToward(ship, point.x, point.y);
}

/** One frame of the mission. `drive` is the player's keys, or null. */
export function stepGame(game, input, audio, dt) {
  if (game.screen === SCREEN_TITLE) {
    stepWorld(game.world, dt);
    return game;
  }
  if (game.screen === SCREEN_OVER) {
    stepWorld(game.world, dt);
    stepParticles(game, dt);
    return game;
  }

  game.elapsed += dt;
  game.timeLeft -= dt;
  if (game.scan.cooldown > 0) game.scan.cooldown -= dt;
  if (game.scan.t < 1) game.scan.t = Math.min(1, game.scan.t + dt * 1.4);

  // Steering: keys, or the plotted course when the player clicked a target.
  let drive;
  const manual = keyDown(input, 'ArrowUp', 'w', 'W') || keyDown(input, 'ArrowLeft', 'a', 'A')
    || keyDown(input, 'ArrowRight', 'd', 'D') || keyDown(input, 'ArrowDown', 's', 'S');
  if (manual) {
    game.target = null;
    game.waypoint = null;
    drive = {
      turn: (keyDown(input, 'ArrowLeft', 'a', 'A') ? -1 : 0)
        + (keyDown(input, 'ArrowRight', 'd', 'D') ? 1 : 0),
      thrust: keyDown(input, 'ArrowUp', 'w', 'W'),
      brake: keyDown(input, 'ArrowDown', 's', 'S'),
    };
  } else if (game.target) {
    drive = steerToward(game.ship, game.target.x, game.target.y);
  } else if (game.waypoint) {
    drive = steerToward(game.ship, game.waypoint.x, game.waypoint.y);
    if (Math.hypot(game.waypoint.x - game.ship.x, game.waypoint.y - game.ship.y) < 30) {
      game.waypoint = null;
    }
  } else {
    drive = { turn: 0, thrust: false, brake: false };
  }

  // Out of fuel: no thrust, the ship drifts until rescue.
  if (game.fuel <= 0) {
    drive.thrust = false;
    drive.brake = false;
    game.stranded += dt;
    if (game.stranded > 8) return endMission(game, 'fuel', audio), game;
  } else {
    game.stranded = 0;
  }

  const burn = stepShip(game.ship, drive, dt);
  game.fuel = Math.max(0, game.fuel - burn);
  clampToWorld(game.ship, WORLD_W, WORLD_H);
  stepWorld(game.world, dt);
  setThrust(audio, drive.thrust && game.fuel > 0, Math.hypot(game.ship.vx, game.ship.vy) / SHIP_MAX_SPEED);

  // Thrust particles behind the ship.
  if (drive.thrust && game.fuel > 0) {
    const bx = game.ship.x - Math.cos(game.ship.angle) * 16;
    const by = game.ship.y - Math.sin(game.ship.angle) * 16;
    game.particles.push({
      x: bx, y: by,
      vx: -Math.cos(game.ship.angle) * 90 + (Math.random() - 0.5) * 30,
      vy: -Math.sin(game.ship.angle) * 90 + (Math.random() - 0.5) * 30,
      life: 0.35, max: 0.35, color: '#ffb347', r: 2,
    });
  }
  stepParticles(game, dt);

  // Asteroid hits: bounce off, lose hull.
  for (const rock of game.world.asteroids) {
    const d = Math.hypot(rock.x - game.ship.x, rock.y - game.ship.y);
    if (d < rock.r + 12 && d > 0) {
      const nx = (game.ship.x - rock.x) / d;
      const ny = (game.ship.y - rock.y) / d;
      game.ship.x = rock.x + nx * (rock.r + 13);
      game.ship.y = rock.y + ny * (rock.r + 13);
      const into = game.ship.vx * nx + game.ship.vy * ny;
      if (into < 0) {
        game.ship.vx -= 1.6 * into * nx;
        game.ship.vy -= 1.6 * into * ny;
        game.hull = Math.max(0, game.hull - 12);
        burst(game, game.ship.x, game.ship.y, '#ff7a5c', 16);
        playThud(audio);
        addLog(game.log, game.timeLeft, 'HULL −12 — rock strike in the belt.');
        if (game.hull <= 0) return endMission(game, 'hull', audio), game;
      }
    }
  }

  // The star burns: keep your distance.
  const starD = Math.hypot(game.ship.x - game.world.star.x, game.ship.y - game.world.star.y);
  if (starD < game.world.star.r + 26) {
    const nx = (game.ship.x - game.world.star.x) / starD;
    const ny = (game.ship.y - game.world.star.y) / starD;
    game.ship.x = game.world.star.x + nx * (game.world.star.r + 27);
    game.ship.y = game.world.star.y + ny * (game.world.star.r + 27);
    game.ship.vx = nx * 120;
    game.ship.vy = ny * 120;
    game.hull = Math.max(0, game.hull - 8);
    addLog(game.log, game.timeLeft, 'WARNING — Vela Prime scorched the hull.');
    if (game.hull <= 0) return endMission(game, 'hull', audio), game;
  }

  // Docked at Port Vela: refuel, and finish if the Reach is charted.
  const dockD = Math.hypot(game.ship.x - game.world.station.x, game.ship.y - game.world.station.y);
  if (dockD < DOCK_RANGE) {
    if (!game.docked) {
      game.docked = true;
      playDock(audio);
      addLog(game.log, game.timeLeft, 'DOCKED — Port Vela, tanks filling.');
    }
    game.fuel = Math.min(FUEL_MAX, game.fuel + REFUEL_RATE * dt);
    if (chartedCount(game.world) === chartableTotal(game.world)) {
      return endMission(game, 'complete', audio), game;
    }
  } else {
    game.docked = false;
  }

  // One-shot actions.
  if (keyPressed(input, ' ')) fireScan(game, audio);
  if (keyPressed(input, 'e', 'E')) {
    const body = nearestChartable(game, CHART_RANGE);
    const near = nearestChartable(game, Infinity);
    if (body) chartBody(game, body, audio);
    else if (near) addLog(game.log, game.timeLeft, `Too far — close in to chart ${near.name}.`);
  }
  if (keyPressed(input, 'm', 'M')) toggleMute(audio);

  // Click: plot a course to a body, or a waypoint in open space.
  const click = mouseClicked(input);
  if (click) {
    const wx = game.camera.x - VIEW_W / 2 + click.x;
    const wy = game.camera.y - VIEW_H / 2 + click.y;
    let picked = null;
    let pickedD = 70;
    for (const body of chartables(game.world)) {
      if (!body.found) continue;
      const d = Math.hypot(body.x - wx, body.y - wy);
      if (d < body.radius + pickedD) { picked = body; pickedD = d; }
    }
    const stationD = Math.hypot(game.world.station.x - wx, game.world.station.y - wy);
    if (!picked && stationD < 70) {
      game.target = null;
      game.waypoint = { x: game.world.station.x, y: game.world.station.y, label: 'Port Vela' };
      addLog(game.log, game.timeLeft, 'COURSE — Port Vela plotted.');
    } else if (picked) {
      game.target = picked;
      game.waypoint = null;
      addLog(game.log, game.timeLeft, `COURSE — ${picked.name} plotted.`);
    } else {
      game.target = null;
      game.waypoint = { x: wx, y: wy, label: 'waypoint' };
    }
  }

  // Camera follows the ship, clamped to the world.
  game.camera.x = Math.min(Math.max(game.ship.x, VIEW_W / 2), WORLD_W - VIEW_W / 2);
  game.camera.y = Math.min(Math.max(game.ship.y, VIEW_H / 2), WORLD_H - VIEW_H / 2);

  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    return endMission(game, 'time', audio), game;
  }
  endFrame(input);
  return game;
}

/** The body in chart range, if any — the prompt the HUD shows. */
export function chartableInRange(game) {
  return nearestChartable(game, CHART_RANGE);
}

/** Step the whole game forward with the autopilot, for screenshot staging. */
export function runAutopilot(game, seconds, audio) {
  const steps = Math.round(seconds / STEP);
  let scanTimer = 0;
  for (let i = 0; i < steps; i += 1) {
    if (game.screen !== SCREEN_PLAY) break;
    const drive = autopilotDrive(game);
    // The autopilot flies with the same rules as a player: reuse stepGame
    // by feeding it a synthetic input is awkward, so drive it directly.
    game.elapsed += STEP;
    game.timeLeft -= STEP;
    if (game.scan.cooldown > 0) game.scan.cooldown -= STEP;
    if (game.scan.t < 1) game.scan.t = Math.min(1, game.scan.t + STEP * 1.4);
    if (game.fuel <= 0) break;
    const burn = stepShip(game.ship, drive, STEP);
    game.fuel = Math.max(0, game.fuel - burn);
    clampToWorld(game.ship, WORLD_W, WORLD_H);
    stepWorld(game.world, STEP);
    stepParticles(game, STEP);
    // Sweep with the scanner while searching: that is how hidden bodies
    // get found on a long survey run.
    scanTimer += STEP;
    if (scanTimer > 12 && game.fuel > 45) {
      scanTimer = 0;
      fireScan(game, audio);
    }
    const near = nearestChartable(game, CHART_RANGE);
    if (near) chartBody(game, near, audio);
    const dockD = Math.hypot(game.ship.x - game.world.station.x, game.ship.y - game.world.station.y);
    if (dockD < DOCK_RANGE) {
      game.fuel = Math.min(FUEL_MAX, game.fuel + REFUEL_RATE * STEP);
      if (chartedCount(game.world) === chartableTotal(game.world)) {
        endMission(game, 'complete', audio);
        break;
      }
    }
    game.camera.x = Math.min(Math.max(game.ship.x, VIEW_W / 2), WORLD_W - VIEW_W / 2);
    game.camera.y = Math.min(Math.max(game.ship.y, VIEW_H / 2), WORLD_H - VIEW_H / 2);
    if (game.timeLeft <= 0) break;
  }
  return game;
}
