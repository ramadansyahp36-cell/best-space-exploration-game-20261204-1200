// The game's rules and state, with no drawing and no browser in it: the survey
// ship SS Lumen, seven hand-placed star systems with fourteen planets, drifting
// asteroids, scanning, fuel and hull, the discovery log and the mission goal.
// step() advances one fixed step and returns what happened as bit flags, so the
// caller can react without the world knowing about screens or sound.
import { ASTEROID, FIELD, MISSION, SCAN, SHIP, STATION } from './config.js';

export const EVENT_SCAN = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_REFUEL = 16;

export const PLANET_TYPES = {
  terran: { label: 'Terran World', short: 'Terran', data: 12, crystal: 0, credits: 25, fuel: 0, color: '#4da6ff', color2: '#1d5fb8' },
  crystal: { label: 'Crystal World', short: 'Crystal', data: 6, crystal: 18, credits: 10, fuel: 0, color: '#c084fc', color2: '#6d28d9' },
  ice: { label: 'Ice World', short: 'Ice', data: 8, crystal: 6, credits: 5, fuel: 20, color: '#bfe9ff', color2: '#5aa9d6' },
  volcanic: { label: 'Volcanic World', short: 'Volcanic', data: 4, crystal: 12, credits: 15, fuel: 0, color: '#ff7a45', color2: '#8c2f10' },
  gas: { label: 'Gas Giant', short: 'Gas', data: 8, crystal: 0, credits: 10, fuel: 50, color: '#f2b879', color2: '#a86a2e' },
  ruin: { label: 'Ancient Ruin', short: 'Ruin', data: 20, crystal: 4, credits: 40, fuel: 0, color: '#7dffb0', color2: '#1f7a4d' },
};

// Hand-placed systems: the map is the same every run, only orbit angles,
// asteroids and stars are seeded, so screenshots are repeatable.
const SYSTEMS = [
  { name: 'Aurelia', x: 185, y: 140, color: '#ffd166', radius: 22, planets: [
    { name: 'Aurelia I', type: 'terran', orbit: 62, size: 13 },
    { name: 'Aurelia II', type: 'crystal', orbit: 96, size: 11 } ] },
  { name: 'Veyl', x: 640, y: 115, color: '#cfe6ff', radius: 18, planets: [
    { name: 'Veyl Prime', type: 'gas', orbit: 70, size: 20 },
    { name: 'Veyl Frost', type: 'ice', orbit: 104, size: 10 } ] },
  { name: 'Korran', x: 1100, y: 300, color: '#ff9a5c', radius: 24, planets: [
    { name: 'Korran Ash', type: 'volcanic', orbit: 66, size: 12 },
    { name: 'Korran Shard', type: 'crystal', orbit: 100, size: 10 } ] },
  { name: 'Ilyss', x: 285, y: 445, color: '#b78cff', radius: 19, planets: [
    { name: 'Ilyss Relic', type: 'ruin', orbit: 64, size: 11 },
    { name: 'Ilyss Green', type: 'terran', orbit: 98, size: 13 } ] },
  { name: 'Tharn', x: 770, y: 480, color: '#ff6b6b', radius: 21, planets: [
    { name: 'Tharn Ember', type: 'volcanic', orbit: 62, size: 12 },
    { name: 'Tharn Glace', type: 'ice', orbit: 96, size: 10 } ] },
  { name: 'Ossun', x: 1125, y: 530, color: '#5ce8d8', radius: 18, planets: [
    { name: 'Ossun Gale', type: 'gas', orbit: 68, size: 19 },
    { name: 'Ossun Prism', type: 'crystal', orbit: 100, size: 10 } ] },
  { name: 'Nerava', x: 520, y: 610, color: '#ffffff', radius: 17, planets: [
    { name: 'Nerava Echo', type: 'ruin', orbit: 60, size: 11 },
    { name: 'Nerava Bloom', type: 'terran', orbit: 94, size: 12 } ] },
];

function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createWorld(random) {
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = layer === 0 ? 90 : layer === 1 ? 60 : 36;
    for (let i = 0; i < count; i += 1) {
      stars.push({ x: random() * FIELD.width, y: random() * FIELD.height, layer, size: 0.6 + random() * (layer === 2 ? 1.6 : 1.0), tw: random() * Math.PI * 2 });
    }
  }
  const nebulae = [];
  for (let i = 0; i < 5; i += 1) {
    nebulae.push({ x: random() * FIELD.width, y: random() * FIELD.height, r: 130 + random() * 150, hue: [265, 210, 320, 190, 20][i] });
  }

  const systems = SYSTEMS.map((s) => ({
    ...s,
    planets: s.planets.map((p) => ({
      ...p,
      angle: random() * Math.PI * 2,
      speed: (0.05 + random() * 0.05) * (random() < 0.5 ? 1 : -1),
      scanned: false,
      x: 0, y: 0,
    })),
  }));
  const planets = [];
  for (const s of systems) for (const p of s.planets) { p.star = s; planets.push(p); }

  const asteroids = [];
  for (let i = 0; i < ASTEROID.count; i += 1) {
    const a = random() * Math.PI * 2;
    asteroids.push({
      x: 120 + random() * (FIELD.width - 240), y: 80 + random() * (FIELD.height - 160),
      vx: Math.cos(a) * (8 + random() * ASTEROID.maxSpeed), vy: Math.sin(a) * (8 + random() * ASTEROID.maxSpeed),
      r: ASTEROID.minRadius + random() * (ASTEROID.maxRadius - ASTEROID.minRadius),
      rot: random() * Math.PI * 2, vr: (random() - 0.5) * 0.6,
      verts: Array.from({ length: 8 }, () => 0.75 + random() * 0.45),
    });
  }

  // Snapshot of the asteroids' initial state, so reset() can put every rock
  // back where the seed put it instead of leaving it mid-drift.
  const asteroidInit = asteroids.map((a) => ({ ...a, verts: [...a.verts] }));

  const ship = { x: 640, y: 440, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: 100, hull: 100, invulnerable: 0, thrusting: false };
  // Object pools (pre-allocated, toggled active — no allocation in the loop):
  // thrust particles and floating pickup texts.
  const particles = [];
  for (let i = 0; i < 96; i += 1) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 0.6, size: 2 });
  const floaters = [];
  for (let i = 0; i < 8; i += 1) floaters.push({ active: false, x: 0, y: 0, text: '', life: 0 });
  const state = {
    ship, systems, planets, asteroids, stars, nebulae, particles, floaters,
    crystal: 0, data: 0, credits: 0, score: 0, surveyed: 0, winBonus: 0,
    elapsed: 0, log: [], scanTarget: null, scanProgress: 0, won: false, over: false,
    hoverPlanet: null, shake: 0, emergency: false, reserveAnnounced: false,
  };

  function spawnParticle(x, y, vx, vy) {
    for (const pt of particles) {
      if (pt.active) continue;
      pt.active = true;
      pt.x = x; pt.y = y; pt.vx = vx; pt.vy = vy;
      pt.max = 0.35 + random() * 0.25; pt.life = pt.max;
      pt.size = 2 + random() * 2;
      return;
    }
  }

  function spawnFloater(x, y, text) {
    for (const f of floaters) {
      if (f.active) continue;
      f.active = true; f.x = x; f.y = y; f.text = text; f.life = 1.4;
      return;
    }
  }

  function reset() {
    ship.x = 640; ship.y = 440; ship.vx = 0; ship.vy = 0; ship.angle = -Math.PI / 2;
    ship.fuel = 100; ship.hull = 100; ship.invulnerable = 0; ship.thrusting = false;
    for (const p of planets) { p.scanned = false; p.angle = random() * Math.PI * 2; }
    for (let i = 0; i < asteroids.length; i += 1) {
      const a = asteroids[i];
      const s = asteroidInit[i];
      a.x = s.x; a.y = s.y; a.vx = s.vx; a.vy = s.vy; a.r = s.r;
      a.rot = s.rot; a.vr = s.vr; a.verts = [...s.verts];
    }
    state.crystal = 0; state.data = 0; state.credits = 0; state.score = 0; state.surveyed = 0; state.winBonus = 0;
    state.elapsed = 0; state.log = []; state.scanTarget = null; state.scanProgress = 0;
    state.won = false; state.over = false; state.hoverPlanet = null; state.shake = 0;
    state.emergency = false; state.reserveAnnounced = false;
    for (const pt of particles) pt.active = false;
    for (const f of floaters) f.active = false;
    state.log.push('SS Lumen launched — survey 14 worlds.');
    updatePlanetPositions(0);
  }

  function updatePlanetPositions(dt) {
    for (const p of planets) {
      p.angle += p.speed * dt;
      p.x = p.star.x + Math.cos(p.angle) * p.orbit;
      p.y = p.star.y + Math.sin(p.angle) * p.orbit;
    }
  }

  function addLog(text) {
    state.log.push(text);
    if (state.log.length > 7) state.log.shift();
  }

  function nearestUnscanned() {
    let bestP = null;
    let bestD = Infinity;
    for (const p of planets) {
      if (p.scanned) continue;
      const d = dist(ship.x, ship.y, p.x, p.y);
      if (d < bestD) { bestD = d; bestP = p; }
    }
    return { planet: bestP, dist: bestD };
  }

  /**
   * One fixed step. `thrust` is {x, y} in [-1, 1]. `scanRequest` starts a scan
   * when a planet is in range. With `harmless` set (the title backdrop) the
   * ship drifts, planets orbit and nothing is scanned or damaged.
   */
  function step(dt, thrust, scanRequest, harmless) {
    let events = 0;
    state.elapsed += dt;
    updatePlanetPositions(dt);

    const mag = Math.hypot(thrust.x, thrust.y);
    const thrusting = mag > 0.1 && ship.fuel > 0 && !harmless;
    ship.thrusting = thrusting;
    if (thrusting) {
      const nx = thrust.x / Math.max(1, mag);
      const ny = thrust.y / Math.max(1, mag);
      ship.vx += nx * SHIP.accel * dt;
      ship.vy += ny * SHIP.accel * dt;
      ship.angle = Math.atan2(ny, nx);
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelDrain * dt);
      if (random() < 0.9) {
        spawnParticle(
          ship.x - Math.cos(ship.angle) * 14, ship.y - Math.sin(ship.angle) * 14,
          -Math.cos(ship.angle) * 90 + (random() - 0.5) * 40,
          -Math.sin(ship.angle) * 90 + (random() - 0.5) * 40,
        );
      }
    }
    // Emergency reserve: fuel at 0 is a softlock far from any refuel, so the
    // ship trickles fuel back (up to 15) while it is not thrusting, enough to
    // limp to a gas giant or the relay. Announced once per run.
    if (!harmless) {
      if (ship.fuel <= 0 && !state.emergency) {
        state.emergency = true;
        if (!state.reserveAnnounced) {
          state.reserveAnnounced = true;
          addLog('Fuel empty! Emergency reserve active.');
        }
      }
      if (state.emergency && !thrusting) {
        ship.fuel = Math.min(15, ship.fuel + 1.5 * dt);
        if (ship.fuel >= 15) state.emergency = false;
      }
    }
    // Drag and speed cap.
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > SHIP.maxSpeed) { ship.vx *= SHIP.maxSpeed / sp; ship.vy *= SHIP.maxSpeed / sp; }
    ship.vx *= (1 - SHIP.drag * dt);
    ship.vy *= (1 - SHIP.drag * dt);
    ship.x = Math.min(FIELD.width - 16, Math.max(16, ship.x + ship.vx * dt));
    ship.y = Math.min(FIELD.height - 16, Math.max(16, ship.y + ship.vy * dt));
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    for (const pt of particles) {
      if (!pt.active) continue;
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
      if (pt.life <= 0) pt.active = false;
    }
    for (const f of floaters) {
      if (!f.active) continue;
      f.y -= 26 * dt; f.life -= dt;
      if (f.life <= 0) f.active = false;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.6);

    for (const a of asteroids) {
      a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vr * dt;
      if (a.x < -30) a.x = FIELD.width + 30; if (a.x > FIELD.width + 30) a.x = -30;
      if (a.y < -30) a.y = FIELD.height + 30; if (a.y > FIELD.height + 30) a.y = -30;
    }

    // Station refuel + repair.
    if (!harmless && dist(ship.x, ship.y, STATION.x, STATION.y) < STATION.range) {
      const before = ship.fuel;
      ship.fuel = Math.min(100, ship.fuel + STATION.refuel * dt);
      ship.hull = Math.min(100, ship.hull + STATION.repair * dt);
      if (ship.fuel - before > 0.05) events |= EVENT_REFUEL;
    }

    // Scanning.
    if (!harmless) {
      if (scanRequest && !state.scanTarget) {
        // Scan the planet under the cursor when it is in range; otherwise the
        // nearest unscanned planet in range (keyboard E with no hover).
        const hover = state.hoverPlanet;
        let target = null;
        if (hover && !hover.scanned && dist(ship.x, ship.y, hover.x, hover.y) < SCAN.range) target = hover;
        else {
          const { planet, dist: d } = nearestUnscanned();
          if (planet && d < SCAN.range) target = planet;
        }
        if (target) { state.scanTarget = target; state.scanProgress = 0; }
      }
      if (state.scanTarget) {
        const t = state.scanTarget;
        const d = dist(ship.x, ship.y, t.x, t.y);
        if (t.scanned || d > SCAN.holdRange) {
          state.scanTarget = null; state.scanProgress = 0;
        } else {
          state.scanProgress += dt / SCAN.seconds;
          if (state.scanProgress >= 1) {
            t.scanned = true;
            const def = PLANET_TYPES[t.type];
            state.crystal += def.crystal; state.data += def.data; state.credits += def.credits;
            ship.fuel = Math.min(100, ship.fuel + def.fuel);
            state.surveyed += 1;
            state.score = state.credits + state.data * 2 + state.crystal * 3 + state.surveyed * 50;
            const gains = [];
            if (def.crystal) gains.push(`+${def.crystal} Kristal`);
            if (def.data) gains.push(`+${def.data} Data`);
            if (def.credits) gains.push(`+${def.credits} Kredit`);
            if (def.fuel) gains.push(`+${def.fuel} Fuel`);
            // Short log line that fits the 300 px panel without truncation:
            // drop trailing gains until it fits (~42 chars).
            let entry = `${t.name} (${def.short}) ${gains.join(' ')}`;
            while (entry.length > 42 && gains.length > 1) {
              gains.pop();
              entry = `${t.name} (${def.short}) ${gains.join(' ')}`;
            }
            addLog(entry);
            spawnFloater(t.x, t.y - t.size - 22, gains.join('  '));
            state.scanTarget = null; state.scanProgress = 0;
            events |= EVENT_SCAN;
            if (state.surveyed >= MISSION.planetsToSurvey) {
              state.won = true;
              // End bonus, so the final score varies with how the run went:
              // hull and fuel left over plus a speed bonus for finishing fast.
              const hullBonus = Math.round(ship.hull);
              const fuelBonus = Math.round(ship.fuel);
              const timeBonus = Math.max(0, Math.round(900 - state.elapsed * 1.5));
              state.winBonus = hullBonus + fuelBonus + timeBonus;
              state.score += state.winBonus;
              addLog(`Mission bonus +${state.winBonus}!`);
              addLog('ALL WORLDS SURVEYED — mission complete!');
              events |= EVENT_WIN;
            }
          }
        }
      }
    }

    // Asteroid collisions.
    if (!harmless && ship.invulnerable === 0) {
      for (const a of asteroids) {
        if (dist(ship.x, ship.y, a.x, a.y) < a.r + SHIP.radius - 2) {
          ship.hull -= ASTEROID.hitDamage;
          ship.invulnerable = SHIP.invulnerable;
          state.shake = 0.6;
          // Bounce away from the rock.
          const d = Math.max(1, dist(ship.x, ship.y, a.x, a.y));
          ship.vx = ((ship.x - a.x) / d) * 220;
          ship.vy = ((ship.y - a.y) / d) * 220;
          addLog(`Hull hit by asteroid! -${ASTEROID.hitDamage} hull.`);
          events |= EVENT_HIT;
          if (ship.hull <= 0) {
            ship.hull = 0;
            state.over = true;
            events |= EVENT_OVER;
          }
          break;
        }
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, nearestUnscanned };
}
