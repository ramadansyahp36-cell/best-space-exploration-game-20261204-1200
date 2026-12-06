// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. Layered starfield, nebulae, glowing stars,
// ringed planets, the SS Lumen with thrust particles, a full HUD (fuel, hull,
// resources, systems, score), a discovery log, a minimap and title/end panels.
import { FIELD, FONT, PALETTE, STATION } from './config.js';
import { PLANET_TYPES } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// Deterministic pseudo-random in [0, 1) from an integer: render must not use
// Math.random(), or the same seed would not paint the same frame twice.
function detRand(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight = '') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function bar(x, y, w, h, frac, color, label) {
    context.fillStyle = 'rgba(0,0,0,0.78)';
    context.fillRect(x, y, w, h);
    context.fillStyle = color;
    context.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(frac, 0, 1)), h - 2);
    context.strokeStyle = 'rgba(255,255,255,0.25)';
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, w, h);
    // Bright label with a dark outline, so it stays readable over the bar
    // fill at any fuel/hull level.
    context.font = `700 11px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineWidth = 3;
    context.strokeStyle = 'rgba(0,0,0,0.85)';
    context.strokeText(label, x + w / 2, y + h / 2 + 0.5);
    context.fillStyle = '#ffffff';
    context.fillText(label, x + w / 2, y + h / 2 + 0.5);
  }

  function drawBackground(state, time) {
    const g = context.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, '#05081a');
    g.addColorStop(0.55, '#04060f');
    g.addColorStop(1, '#0a0618');
    context.fillStyle = g;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const n of state.nebulae) {
      const rg = context.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      rg.addColorStop(0, `hsla(${n.hue}, 70%, 45%, 0.20)`);
      rg.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
      context.fillStyle = rg;
      context.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    for (const s of state.stars) {
      const tw = 0.55 + 0.45 * Math.sin(time * (s.layer + 1) * 1.3 + s.tw);
      context.globalAlpha = tw * (s.layer === 2 ? 1 : 0.75);
      context.fillStyle = s.layer === 2 ? '#ffffff' : '#cdd9ff';
      context.beginPath();
      context.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawStar(system) {
    const glow = context.createRadialGradient(system.x, system.y, 0, system.x, system.y, system.radius * 3.2);
    glow.addColorStop(0, system.color);
    glow.addColorStop(0.35, system.color + '55');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(system.x, system.y, system.radius * 3.2, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = system.color;
    context.beginPath();
    context.arc(system.x, system.y, system.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.85)';
    context.beginPath();
    context.arc(system.x - system.radius * 0.3, system.y - system.radius * 0.3, system.radius * 0.45, 0, Math.PI * 2);
    context.fill();
    context.textBaseline = 'top';
    text(system.name.toUpperCase(), system.x, system.y + system.radius + 6, 11, PALETTE.muted, 'center', '700');
  }

  function drawPlanet(p, time, highlight) {
    const def = PLANET_TYPES[p.type];
    // Orbit ring.
    context.strokeStyle = 'rgba(147,165,200,0.18)';
    context.lineWidth = 1;
    context.beginPath();
    context.arc(p.star.x, p.star.y, p.orbit, 0, Math.PI * 2);
    context.stroke();
    // Atmosphere glow.
    const glow = context.createRadialGradient(p.x, p.y, p.size * 0.4, p.x, p.y, p.size * 2.1);
    glow.addColorStop(0, def.color + '44');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(p.x, p.y, p.size * 2.1, 0, Math.PI * 2);
    context.fill();
    // Body.
    const g = context.createRadialGradient(p.x - p.size * 0.35, p.y - p.size * 0.35, p.size * 0.1, p.x, p.y, p.size);
    g.addColorStop(0, def.color);
    g.addColorStop(1, def.color2);
    context.fillStyle = g;
    context.beginPath();
    context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    context.fill();
    // Surface detail: a couple of darker patches.
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.arc(p.x + p.size * 0.3, p.y + p.size * 0.2, p.size * 0.35, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(p.x - p.size * 0.4, p.y + p.size * 0.35, p.size * 0.22, 0, Math.PI * 2);
    context.fill();
    if (p.type === 'gas') {
      context.strokeStyle = 'rgba(255,255,255,0.5)';
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(p.x, p.y, p.size * 1.7, p.size * 0.45, -0.25, 0, Math.PI * 2);
      context.stroke();
    }
    if (p.type === 'crystal') {
      context.fillStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < 3; i += 1) {
        const a = time * 0.4 + (i * Math.PI * 2) / 3;
        context.beginPath();
        context.arc(p.x + Math.cos(a) * p.size * 0.5, p.y + Math.sin(a) * p.size * 0.5, 1.8, 0, Math.PI * 2);
        context.fill();
      }
    }
    // Scanned checkmark, or pulsing marker when it is the scan target.
    if (p.scanned) {
      context.strokeStyle = PALETTE.green;
      context.lineWidth = 2.5;
      context.beginPath();
      context.moveTo(p.x - 5, p.y - p.size - 14);
      context.lineTo(p.x - 1, p.y - p.size - 9);
      context.lineTo(p.x + 6, p.y - p.size - 18);
      context.stroke();
    }
    if (highlight) {
      const pulse = 1 + 0.08 * Math.sin(time * 5);
      context.strokeStyle = PALETTE.accent;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(p.x, p.y, (p.size + 10) * pulse, 0, Math.PI * 2);
      context.stroke();
    }
    context.textBaseline = 'top';
    text(p.name, p.x, p.y + p.size + 5, 11, p.scanned ? PALETTE.green : PALETTE.text, 'center');
  }

  function drawStation(time) {
    const { x, y, radius } = STATION;
    const glow = context.createRadialGradient(x, y, 0, x, y, radius * 2.6);
    glow.addColorStop(0, 'rgba(111,211,255,0.35)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(x, y, radius * 2.6, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.accent;
    context.lineWidth = 2;
    context.beginPath();
    // A partial arc that rotates, so the ring visibly spins (a full 2π arc
    // never looks like it moves).
    context.arc(x, y, radius, time * 0.5, time * 0.5 + Math.PI * 1.25);
    context.stroke();
    context.fillStyle = '#dfe9ff';
    context.fillRect(x - 4, y - 4, 8, 8);
    context.fillStyle = PALETTE.gold;
    context.fillRect(x - 14, y - 3, 6, 6);
    context.fillRect(x + 8, y - 3, 6, 6);
    context.textBaseline = 'top';
    text('RELAY LUMEN', x, y + radius + 5, 11, PALETTE.accent, 'center', '700');
    text('refuel + repair', x, y + radius + 19, 10, PALETTE.muted, 'center');
  }

  function drawAsteroids(state) {
    for (const a of state.asteroids) {
      context.save();
      context.translate(a.x, a.y);
      context.rotate(a.rot);
      context.fillStyle = '#6b7280';
      context.strokeStyle = '#9aa3b2';
      context.lineWidth = 1.5;
      context.beginPath();
      for (let i = 0; i < a.verts.length; i += 1) {
        const ang = (i / a.verts.length) * Math.PI * 2;
        const r = a.r * a.verts[i];
        if (i === 0) context.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else context.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      context.closePath();
      context.fill();
      context.stroke();
      context.fillStyle = 'rgba(0,0,0,0.3)';
      context.beginPath();
      context.arc(-a.r * 0.25, a.r * 0.2, a.r * 0.25, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  function drawShip(state, time) {
    const ship = state.ship;
    for (const pt of state.particles) {
      if (!pt.active) continue;
      context.globalAlpha = clamp(pt.life / pt.max, 0, 1);
      context.fillStyle = pt.life > pt.max * 0.5 ? '#ffd166' : '#ff7a45';
      context.beginPath();
      context.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    const glow = context.createRadialGradient(ship.x, ship.y, 0, ship.x, ship.y, 34);
    glow.addColorStop(0, 'rgba(111,211,255,0.35)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(ship.x, ship.y, 34, 0, Math.PI * 2);
    context.fill();
    if (ship.invulnerable === 0 || Math.floor(time * 10) % 2 === 0) {
      context.save();
      context.translate(ship.x, ship.y);
      context.rotate(ship.angle);
      if (ship.thrusting) {
        const flick = 10 + detRand(Math.floor(time * 60)) * 8;
        context.fillStyle = '#ff9a3d';
        context.beginPath();
        context.moveTo(-10, -5);
        context.lineTo(-10 - flick, 0);
        context.lineTo(-10, 5);
        context.closePath();
        context.fill();
      }
      context.fillStyle = '#dfe9ff';
      context.strokeStyle = '#6fd3ff';
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(16, 0);
      context.lineTo(-10, -10);
      context.lineTo(-6, 0);
      context.lineTo(-10, 10);
      context.closePath();
      context.fill();
      context.stroke();
      context.fillStyle = '#0b2a4a';
      context.beginPath();
      context.arc(4, 0, 4, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    // Scan progress ring.
    if (state.scanTarget) {
      const t = state.scanTarget;
      context.strokeStyle = 'rgba(111,211,255,0.35)';
      context.lineWidth = 1.5;
      context.setLineDash([4, 6]);
      context.beginPath();
      context.arc(t.x, t.y, t.size + 14, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      context.strokeStyle = PALETTE.accent;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(ship.x, ship.y, 24, -Math.PI / 2, -Math.PI / 2 + state.scanProgress * Math.PI * 2);
      context.stroke();
      context.textBaseline = 'top';
      text('SCANNING…', ship.x, Math.max(ship.y - 36, 78), 12, PALETTE.accent, 'center', '700');
    }
  }

  function drawFloaters(state) {
    context.textBaseline = 'top';
    for (const f of state.floaters) {
      if (!f.active) continue;
      context.globalAlpha = clamp(f.life / 1.4, 0, 1);
      // Keep floaters clear of the HUD hint line (y 60) and inside the field.
      text(f.text, clamp(f.x, 110, FIELD.width - 110), Math.max(f.y, 110), 15, PALETTE.gold, 'center', '800');
    }
    context.globalAlpha = 1;
  }

  function drawHud(state) {
    const ship = state.ship;
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, 52);
    context.strokeStyle = PALETTE.panelBorder;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, 52.5);
    context.lineTo(FIELD.width, 52.5);
    context.stroke();
    context.textBaseline = 'middle';
    text('VOIDLIGHT SURVEY', 16, 27, 17, PALETTE.text, 'left', '800');
    bar(210, 16, 130, 20, ship.fuel / 100, PALETTE.fuel, `FUEL ${Math.round(ship.fuel)}`);
    bar(352, 16, 130, 20, ship.hull / 100, ship.hull < 30 ? PALETTE.red : PALETTE.hull, `HULL ${Math.round(ship.hull)}`);
    text(`◆ KRISTAL ${state.crystal}`, 512, 27, 15, PALETTE.crystal, 'left', '700');
    text(`▣ DATA ${state.data}`, 650, 27, 15, PALETTE.data, 'left', '700');
    text(`◉ KREDIT ${state.credits}`, 770, 27, 15, PALETTE.credit, 'left', '700');
    text(`SYSTEMS ${state.surveyed}/14`, 920, 27, 15, PALETTE.text, 'left', '700');
    text(`SCORE ${state.score}`, 1070, 27, 15, PALETTE.gold, 'left', '800');
    // Hint line under the bar.
    context.textBaseline = 'top';
    text('WASD / arrows — thrust    •    E or click — scan a planet in range    •    Gas giants refuel    •    P / Esc — pause', 16, 60, 12, PALETTE.muted, 'left');
  }

  function drawLog(state) {
    // Height from the lines actually drawn (slice(-6)), so there is no empty
    // row when the log holds 7 entries; entries are kept short in world.js,
    // so nothing is truncated here.
    const lines = state.log.slice(-6);
    const w = 300;
    const h = 34 + lines.length * 19;
    const x = FIELD.width - w - 14;
    const y = 66;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.panelBorder;
    context.strokeRect(x + 0.5, y + 0.5, w, h);
    context.textBaseline = 'top';
    text('✦ DISCOVERY LOG', x + 12, y + 10, 13, PALETTE.gold, 'left', '800');
    lines.forEach((line, i) => {
      text(line, x + 12, y + 34 + i * 19, 12, i === lines.length - 1 ? PALETTE.text : PALETTE.muted, 'left');
    });
  }

  function drawMinimap(state) {
    const mw = 190;
    const mh = 107;
    const x = 14;
    const y = FIELD.height - mh - 14;
    const sx = mw / FIELD.width;
    const sy = mh / FIELD.height;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, mw, mh);
    context.strokeStyle = PALETTE.panelBorder;
    context.strokeRect(x + 0.5, y + 0.5, mw, mh);
    context.textBaseline = 'top';
    text('KEPLER VERGE', x + 8, y + 6, 10, PALETTE.muted, 'left', '700');
    for (const s of state.systems) {
      context.fillStyle = s.color;
      context.beginPath();
      context.arc(x + s.x * sx, y + s.y * sy, 3, 0, Math.PI * 2);
      context.fill();
    }
    for (const p of state.planets) {
      context.fillStyle = p.scanned ? PALETTE.green : 'rgba(232,240,255,0.75)';
      context.beginPath();
      context.arc(x + p.x * sx, y + p.y * sy, p.scanned ? 2.4 : 1.6, 0, Math.PI * 2);
      context.fill();
    }
    for (const a of state.asteroids) {
      context.fillStyle = 'rgba(154,163,178,0.9)';
      context.beginPath();
      context.arc(x + a.x * sx, y + a.y * sy, 1.2, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.accent;
    context.beginPath();
    context.arc(x + STATION.x * sx, y + STATION.y * sy, 3, 0, Math.PI * 2);
    context.fill();
    const ship = state.ship;
    context.fillStyle = '#ffffff';
    context.strokeStyle = PALETTE.accent;
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(x + ship.x * sx, y + ship.y * sy, 4, 0, Math.PI * 2);
    context.fill();
    context.stroke();
  }

  function drawPanel(title, lines, prompt, accent, top) {
    const width = 640;
    const height = 150 + lines.length * 30;
    const x = (FIELD.width - width) / 2;
    // Centred by default; the title panel sits high so the ship and Relay
    // Lumen below it stay visible on the cover.
    const y = top !== undefined ? top : (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(4, 8, 20, 0.88)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent || PALETTE.accent;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, width - 2, height - 2);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 44, PALETTE.text, 'center', '800');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 118 + i * 30, 17, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 19, PALETTE.gold, 'center', '700');
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, time = 0) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Screen shake (render-only; the simulation stays deterministic).
    const sh = state.shake > 0 ? state.shake * 12 : 0;
    const frameNo = Math.floor(time * 60);
    const shx = sh ? (detRand(frameNo * 2 + 1) - 0.5) * sh : 0;
    const shy = sh ? (detRand(frameNo * 2 + 2) - 0.5) * sh : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shx * view.scale, view.y + shy * view.scale);
    drawBackground(state, time);
    for (const s of state.systems) drawStar(s);
    for (const p of state.planets) {
      const hl = state.hoverPlanet === p || state.scanTarget === p;
      drawPlanet(p, time, hl);
    }
    drawStation(time);
    drawAsteroids(state);
    drawShip(state, time);
    drawFloaters(state);
    // HUD and panels stay steady: drop the shake offset before drawing them.
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawPanel('VOIDLIGHT SURVEY', [
        'Pilot the survey ship SS Lumen across Kepler Verge.',
        'Scan all 14 worlds, harvest Kristal, Data and Kredit, dodge asteroids.',
        'WASD / arrows to thrust  •  E or click to scan  •  Gas giants refuel',
        best > 0 ? `Best score: ${best}` : 'No survey yet — the Verge is waiting.',
      ], 'Press Space or click to launch', PALETTE.accent, 48);
      return;
    }
    drawHud(state);
    drawLog(state);
    drawMinimap(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The Verge will wait for you.'], 'Press P / Esc, Space or click to resume', PALETTE.muted);
    } else if (screen === SCREEN_OVER) {
      drawPanel('SHIP LOST', [
        `The SS Lumen broke apart among the asteroids.`,
        `Worlds surveyed: ${state.surveyed} / 14    •    Score: ${state.score}`,
        `Best score: ${best}`,
      ], 'Press Space or click to fly again', PALETTE.red);
    } else if (screen === SCREEN_WIN) {
      drawPanel('★ MISSION COMPLETE ★', [
        'Every world of Kepler Verge is surveyed. The map is yours.',
        `Kristal ${state.crystal}  •  Data ${state.data}  •  Kredit ${state.credits}`,
        `Worlds surveyed: ${state.surveyed} / 14    •    Score: ${state.score}`,
        `Best score: ${best}`,
      ], 'Press Space or click to survey again', PALETTE.gold);
    }
  }

  /** Convert a client-space pointer position (CSS px relative to the canvas) to logical field coords. */
  function logicalFromClient(cx, cy) {
    const ratio = window.devicePixelRatio || 1;
    return { x: (cx * ratio - view.x) / view.scale, y: (cy * ratio - view.y) / view.scale };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, logicalFromClient };
}
