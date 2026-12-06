// VOIDLIGHT SURVEY — tuning numbers and colours in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 13,
  accel: 420,
  maxSpeed: 300,
  drag: 0.55,
  fuelDrain: 2.0,
  invulnerable: 1.0,
  turn: 0,
};

export const SCAN = {
  range: 135,
  holdRange: 175,
  seconds: 2.0,
};

export const STATION = { x: 640, y: 360, radius: 26, range: 130, refuel: 10, repair: 6 };

export const ASTEROID = { count: 12, minRadius: 10, maxRadius: 22, maxSpeed: 42, hitDamage: 12 };

export const MISSION = { planetsToSurvey: 14 };

export const PALETTE = {
  backdrop: '#04060f',
  deep: '#070b1d',
  panel: 'rgba(8, 14, 32, 0.82)',
  panelBorder: '#2b3f66',
  text: '#e8f0ff',
  muted: '#93a5c8',
  accent: '#6fd3ff',
  gold: '#ffd166',
  green: '#7dffb0',
  red: '#ff6b6b',
  fuel: '#ffb347',
  hull: '#6fd3ff',
  crystal: '#c084fc',
  data: '#6fd3ff',
  credit: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'voidlight-survey.best';
