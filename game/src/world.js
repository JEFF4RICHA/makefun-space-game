// Builds the Vela Reach star system from a seed: the star, six planets on
// their orbits, the home station, hidden sites and the asteroid belt.
import {
  ASTEROID_BELT, NEBULA_COUNT, PLANETS, SITES, STAR, STARFIELD_COUNT,
  STATION, WORLD_H, WORLD_W,
} from './config.js';
import { mulberry32, range } from './random.js';

/** The whole system: planets (with live positions), sites, asteroids, stars. */
export function createWorld(seed) {
  const random = mulberry32(seed);
  const planets = PLANETS.map((def) => ({
    ...def,
    yield: { ...def.yield },
    x: STAR.x + Math.cos(def.angle) * def.orbit,
    y: STAR.y + Math.sin(def.angle) * def.orbit,
    charted: false,
    found: !def.hidden,
  }));
  const sites = SITES.map((def) => ({
    ...def,
    yield: { ...def.yield },
    found: false,
    charted: false,
  }));
  const asteroids = [];
  for (let i = 0; i < ASTEROID_BELT.count; i += 1) {
    const angle = random() * Math.PI * 2;
    const dist = range(random, ASTEROID_BELT.inner, ASTEROID_BELT.outer);
    asteroids.push({
      x: STAR.x + Math.cos(angle) * dist,
      y: STAR.y + Math.sin(angle) * dist,
      r: range(random, 7, 18),
      angle: random() * Math.PI * 2,
      spin: range(random, -0.4, 0.4),
      vx: range(random, -6, 6),
      vy: range(random, -6, 6),
      shade: random(),
    });
  }
  const stars = [];
  for (let i = 0; i < STARFIELD_COUNT; i += 1) {
    stars.push({
      x: random() * WORLD_W,
      y: random() * WORLD_H,
      r: range(random, 0.5, 1.8),
      twinkle: range(random, 0, Math.PI * 2),
      warm: random() < 0.25,
    });
  }
  const nebulae = [];
  for (let i = 0; i < NEBULA_COUNT; i += 1) {
    nebulae.push({
      x: random() * WORLD_W,
      y: random() * WORLD_H,
      r: range(random, 180, 380),
      hue: Math.floor(range(random, 200, 290)),
      alpha: range(random, 0.05, 0.1),
    });
  }
  return {
    seed,
    star: { ...STAR },
    station: { ...STATION },
    planets,
    sites,
    asteroids,
    stars,
    nebulae,
  };
}

/** Advance the planets along their orbits and drift the asteroids. */
export function stepWorld(world, dt) {
  for (const planet of world.planets) {
    planet.angle += planet.speed * dt;
    planet.x = world.star.x + Math.cos(planet.angle) * planet.orbit;
    planet.y = world.star.y + Math.sin(planet.angle) * planet.orbit;
  }
  for (const rock of world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    const dx = rock.x - world.star.x;
    const dy = rock.y - world.star.y;
    const dist = Math.hypot(dx, dy);
    if (dist > ASTEROID_BELT.outer + 40 || dist < ASTEROID_BELT.inner - 40) {
      rock.vx = -rock.vx;
      rock.vy = -rock.vy;
    }
  }
}

/** Every chartable body: the six planets plus the two hidden sites. */
export function chartables(world) {
  return [...world.planets, ...world.sites];
}

/** How many chartable bodies are charted. */
export function chartedCount(world) {
  return chartables(world).filter((b) => b.charted).length;
}

/** Total chartable bodies (6 planets + 2 sites). */
export function chartableTotal(world) {
  return chartables(world).length;
}
