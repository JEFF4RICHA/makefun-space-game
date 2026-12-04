// Tuning and world data for AURORA DRIFT. One file, one job: every number
// the game balances on lives here, so a balance change is a one-line edit.
export const STEP = 1 / 60;
export const WORLD_W = 2600;
export const WORLD_H = 1800;
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const STAR = { x: 1300, y: 900, r: 92, name: 'Vela Prime' };

// Mission: 12 minutes on the clock, 100 fuel, 100 hull.
export const MISSION_SECONDS = 720;
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const THRUST_BURN = 2.2; // fuel per second at full thrust
export const BRAKE_BURN = 1;
export const SCAN_COST = 3;
export const SCAN_COOLDOWN = 4;
export const SCAN_RADIUS = 460;
export const CHART_RANGE = 90; // extra reach beyond a body's radius
export const DOCK_RANGE = 130; // refuel / finish range from Port Vela
export const REFUEL_RATE = 25; // fuel per second while docked
export const CHART_FUEL_BONUS = 12; // salvage fuel found on a charted world

// Ship handling.
export const SHIP_THRUST = 240; // px/s^2
export const SHIP_TURN = 3.4; // rad/s
export const SHIP_DRAG = 0.35; // 1/s velocity damping
export const SHIP_MAX_SPEED = 300;

// Resource values for the final score.
export const RESOURCE_VALUE = { helium: 5, titanium: 4, xenocrystal: 8, artifact: 50 };
export const CHART_SCORE = 100;

// Six worlds to chart, each with its own look, orbit and yield. Angles are
// fixed so the map reads the same every run; only the asteroids are seeded.
export const PLANETS = [
  {
    id: 'cinder', name: 'Cinder', kind: 'lava', orbit: 260, angle: 0.6, speed: 0.011,
    radius: 30, color: '#e85d26', dark: '#7a2410', yield: { titanium: 12 },
    blurb: 'A lava world, still cooling. Titanium veins glow in the cracks.',
  },
  {
    id: 'thale', name: 'Thale', kind: 'ocean', orbit: 380, angle: 2.4, speed: 0.008,
    radius: 36, color: '#2e9fd8', dark: '#123f63', yield: { xenocrystal: 8 },
    blurb: 'One ocean, no land. Xenocrystals grow on the sea floor.',
  },
  {
    id: 'brume', name: 'Brume', kind: 'giant', orbit: 520, angle: 4.2, speed: 0.006,
    radius: 48, color: '#57c8b0', dark: '#1f6b5c', ring: true, yield: { helium: 14 },
    blurb: 'A ringed giant. Scoop helium-3 from the high clouds.',
  },
  {
    id: 'kestrel', name: 'Kestrel Rock', kind: 'rock', orbit: 640, angle: 5.5, speed: 0.005,
    radius: 24, color: '#9a938a', dark: '#4a453f', yield: { titanium: 10, artifact: 1 },
    blurb: 'A hollowed asteroid mine. Something old is bolted to the core.',
  },
  {
    id: 'voss', name: 'Pale Voss', kind: 'ice', orbit: 760, angle: 1.5, speed: 0.004,
    radius: 34, color: '#cfe8f5', dark: '#6f93a8', yield: { helium: 10, artifact: 1 },
    blurb: 'An ice world at the edge of the light. Signals under the frost.',
  },
  {
    id: 'shroud', name: 'The Shroud', kind: 'anomaly', orbit: 880, angle: 3.5, speed: 0.003,
    radius: 28, color: '#a06ee0', dark: '#3d2066', hidden: true, yield: { artifact: 2 },
    blurb: 'It does not orbit so much as wait. Scan to find it.',
  },
];

// Sites that are not planets: the home station and two hidden finds.
export const STATION = { x: 430, y: 330, name: 'Port Vela' };
export const SITES = [
  {
    id: 'meridian', name: 'SS Meridian', kind: 'derelict', x: 2150, y: 430, radius: 26,
    hidden: true, yield: { artifact: 1 },
    blurb: 'A colony ship, silent for forty years. Her log is still warm.',
  },
  {
    id: 'choir', name: 'The Choir', kind: 'anomaly', x: 2250, y: 1450, radius: 30,
    hidden: true, yield: { artifact: 1 },
    blurb: 'A signal that sings back in your own voice. Chart it anyway.',
  },
];

export const ASTEROID_BELT = { inner: 950, outer: 1090, count: 46 };
export const STARFIELD_COUNT = 420;
export const NEBULA_COUNT = 9;

export const RESOURCE_LABEL = {
  helium: 'HELIUM-3',
  titanium: 'TITANIUM',
  xenocrystal: 'XENOCRYSTAL',
  artifact: 'ARTIFACT',
};
