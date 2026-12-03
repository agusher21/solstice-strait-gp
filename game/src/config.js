// Every tuning number, colour and name in one place: the simulation and the renderer read these,
// so a change of feel or palette is one edit here and never a hunt through the code.
// World units are pixels of the circuit map; the camera decides how much of it the window shows.

/** The logical size of a capture: the window may be any size, the frame is laid out for this one. */
export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step in seconds. Every frame runs whole steps, so a seed replays identically. */
export const STEP = 1 / 60;

/** How much of the circuit map the world spans; the overview camera fits this, nothing more. */
export const WORLD = { width: 2200, height: 1400 };

export const RACE = {
  laps: 3,
  cars: 6,
  /** Grid slots behind the start line, in the order the field takes them: row by row, two abreast. */
  gridRows: 3,
  gridGap: 46,
  gridSpread: 26,
  /** The countdown: each red bulb lights this many seconds after the last, then the green. */
  bulbSeconds: 0.75,
  bulbCount: 5,
  greenHold: 1.15,
  /** Seconds the results board waits before it offers a restart. */
  resultsHold: 1.6,
};

export const TRACK = {
  /** The racing surface between the kerbs. */
  width: 78,
  /** Painted kerb band either side of the surface. */
  kerb: 11,
  /** Spacing of the samples the physics and the painter both walk. */
  spacing: 10,
  /** Distance either side of a sample that still counts as on the racing surface. */
  gripEdge: 39,
  /** A car outside this offset is off the circuit and pays for it. */
  offTrack: 52,
};

export const CAR = {
  length: 34,
  width: 18,
  wheelbase: 20,
  /** Top speed on the racing surface, world units a second (~0.62 km/h a unit). */
  topSpeed: 372,
  accel: 430,
  brake: 980,
  reverse: 150,
  /** How fast sideways slip dies away: the racing surface grips far harder than the run-off. */
  gripTrack: 11.5,
  gripGrass: 4.6,
  gripHandbrake: 2.9,
  /** Yaw rate at low speed, and how much of it the top speed takes away. */
  turnRate: 2.55,
  turnFade: 0.42,
  /** Slip beyond this is a drift worth painting: smoke, marks, a wide line. */
  driftSlip: 46,
  /** Ballast added when a car runs wide, so the grass is a real penalty. */
  grassDrag: 1.9,
  /** The pull a car gets tucking in behind another, world units a second squared at full draft. */
  draftPush: 46,
  /** What a boost pad gives a car: seconds of boost, and how much of the pad counts as on it. */
  padBoost: 1.15,
  padLength: 30,
  padHalfWidth: 16,
  /** How hard two cars push each other apart when their bodies touch. */
  bump: 120,
  /** Displayed speed = world units a second times this. */
  kmhPerUnit: 0.72,
};

/** The field. The first entry is the car the person drives; the rest are the rivals. */
export const TEAMS = [
  { name: 'VECTOR', driver: 'YOU', body: '#ff5a2b', trim: '#ffd166', number: '07', silhouette: 'wedge' },
  { name: 'KESTREL', driver: 'J. OKARA', body: '#38b6ff', trim: '#eaf6ff', number: '21', silhouette: 'canopy' },
  { name: 'SABLE', driver: 'M. SUN', body: '#8ef07a', trim: '#1b3320', number: '44', silhouette: 'longtail' },
  { name: 'IBIS', driver: 'T. BRANDT', body: '#c58cff', trim: '#f3e8ff', number: '12', silhouette: 'wedge' },
  { name: 'CORSA', driver: 'K. IBARRA', body: '#ffd23f', trim: '#2a2410', number: '03', silhouette: 'longtail' },
  { name: 'MERIDIAN', driver: 'A. VOSS', body: '#f5f7fb', trim: '#0f1a2b', number: '88', silhouette: 'canopy' },
];

/** How good each rival is: a share of the car's limit it is willing to use, and how tidy its line is. */
export const SKILL = [1.0, 0.955, 0.978, 0.94, 0.965, 0.948];

export const PALETTE = {
  sea: '#14607d',
  seaDeep: '#0d4759',
  seaShallow: '#1a86a3',
  foam: '#8fd8e8',
  sand: '#e9d7a6',
  grass: '#3f7a4c',
  grassDark: '#356b42',
  grassLight: '#4d8f5a',
  asphalt: '#343a44',
  asphaltEdge: '#1b1f25',
  asphaltLine: '#4a525e',
  kerbRed: '#d63a2f',
  kerbWhite: '#f2efe6',
  runOff: '#57814f',
  gravel: '#b09668',
  tyre: '#15181d',
  crowd: '#f6d8a0',
  ink: '#f7fafc',
  inkDim: '#9fb0bd',
  panel: 'rgba(10,19,27,0.88)',
  panelEdge: 'rgba(255,255,255,0.14)',
  accent: '#ffd166',
  danger: '#ff5a2b',
  ok: '#8ef07a',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_MONO = '"SF Mono", "Consolas", "Menlo", monospace';

/** Where the best lap is kept between visits (this browser only). */
export const BEST_KEY = 'solstice-strait.best-lap';
