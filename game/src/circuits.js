// The championship's three circuits: the cape at dusk, the Cinder Row street grid at night in the
// rain, and the Hollow Mesa canyon in the heat haze. Each one is a list of corners in order plus the
// world it is cut into, so the track builder, the painter and the camera all read the same file.

export const CIRCUITS = [
  {
    id: 'meridian',
    title: 'MERIDIAN POINT',
    subtitle: 'Solstice Strait',
    world: 'coast',
    weather: 'clear',
    /** Boost pads: a fraction of the lap and the offset from the centre line. */
    pads: [[0.09, -16], [0.47, 14], [0.78, -10]],
    /** Corners in order, on the map: the long pit straight, Turn 1, the lighthouse, the esses. */
    points: [
      [1150, 1202], // start/finish line, on the pit straight
      [1410, 1160], // Turn 1: a fast right onto the climb
      [1660, 1040],
      [1800, 856],
      [1812, 664],
      [1742, 500], // Turn 3: the approach to the lighthouse
      [1608, 404],
      [1452, 418], // Lighthouse hairpin
      [1360, 528],
      [1330, 668], // the esses
      [1218, 748],
      [1080, 716],
      [944, 772],
      [806, 742], // the chicane through the cape's middle
      [668, 648],
      [524, 520], // Windward: the long left sweeper
      [344, 468],
      [196, 548],
      [158, 716],
      [186, 900], // south-west hairpin
      [212, 1064],
      [300, 1196],
      [700, 1214],
      [1090, 1206],
    ],
  },
  {
    id: 'cinder',
    title: 'CINDER ROW',
    subtitle: 'Neon Street Circuit',
    world: 'city',
    weather: 'rain',
    pads: [[0.12, 18], [0.5, -14], [0.82, 12]],
    /** A street grid: square corners with chamfered fillets, two notches into the blocks, one long
     *  back straight, and a wide right onto the start straight. */
    points: [
      [300, 1140],
      [660, 1140],
      [700, 1100],
      [700, 920],
      [740, 880],
      [1020, 880],
      [1060, 920],
      [1060, 1100],
      [1100, 1140],
      [1480, 1140],
      [1700, 1010],
      [1700, 620],
      [1520, 460],
      [1140, 460],
      [1100, 500],
      [1100, 650],
      [1060, 690],
      [860, 690],
      [820, 650],
      [820, 500],
      [780, 460],
      [440, 460],
      [280, 620],
      [262, 880],
    ],
  },
  {
    id: 'hollow',
    title: 'HOLLOW MESA',
    subtitle: 'Canyon Sprint',
    world: 'canyon',
    weather: 'dust',
    pads: [[0.16, -18], [0.44, 12], [0.7, -12]],
    /** Fast, wide and flowing: a long opening straight, a climb, and a tight hairpin at the mesa. */
    points: [
      [340, 1120],
      [900, 1160],
      [1380, 1100],
      [1640, 900],
      [1600, 660],
      [1320, 540],
      [1040, 620],
      [860, 500],
      [560, 470],
      [300, 600],
      [230, 860],
    ],
  },
];

export function circuitById(id) {
  return CIRCUITS.find((circuit) => circuit.id === id) ?? CIRCUITS[0];
}
