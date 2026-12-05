/*
  THE MAP, AS DATA. Metres, top-down: x east, z SOUTH (the map's y).
  Pine Ridge comes down to Willow Roundabout (with the Orchard Lane loop);
  Orchard Road runs west along the river, through the Sea Tunnel under the
  headland, along the Coast Road with the sea just below it, into Harbor
  Town and over Tower Bridge to the south bank.

  The sea lies EAST of the coast road and traffic keeps right, so the water
  is on the driver's left: every offset below that points at the sea is
  negative (left of the direction of travel), every one that points at the
  cliff is positive.
*/
export const ROUTE = {
  terrain: {
    // The sea, east. Its shore along the coast road is worked out from the
    // road itself (shore below); these are the rest of it, north and south.
    seaNorth: [[1880, -2080], [-260, -2080], [-260, 0], [-300, 420], [-330, 560], [-372, 640], [-404, 700]],
    seaSouth: [[-312, 1160], [-304, 1260], [-298, 1350], [-292, 1450], [-284, 1560], [-300, 1700], [-420, 2300], [-700, 3880], [1880, 3880]],
    // The coast road's sea wall: the shore runs `offset` metres off the road
    // (negative: to its left) between these two map points, flaring at the
    // tunnel mouth to support the portal. The beacon has its own rock offshore.
    shore: { from: [-414, 750], to: [-338, 1090], offset: -8.5, flare: -16, lighthouse: [-351, 890], offshore: -64 },
    // The water lies this far below the land, so the coast road looks down on
    // the sea and the bridge clears the river.
    waterDepth: 3.5,
    river: [[-2600, 820], [-2400, 820], [-2000, 830], [-1650, 800], [-1300, 810], [-1000, 840], [-820, 930], [-740, 1080], [-680, 1230],
            [-610, 1335], [-530, 1388], [-460, 1398], [-380, 1398], [-300, 1398], [-230, 1398]],
    riverWidth: 70,
    meadow: [[-700, 600], [-1750, 500], [-1800, 745], [-1050, 772], [-780, 790]],
    // The town's two banks (ground only; buildings keep off roads and water).
    city: [
      [[-322, 1196], [-356, 1186], [-392, 1232], [-440, 1218], [-560, 1222], [-592, 1250], [-556, 1306], [-510, 1346], [-330, 1356]],
      [[-300, 1442], [-700, 1442], [-770, 1500], [-770, 1700], [-540, 1760], [-318, 1700]]
    ],
    tower: [-612, 1548],
    // The bridge: the map point nearest its middle (the road decides the rest).
    bridge: [-469, 1398],
    // Where the coast road becomes the town.
    cityGate: [-356, 1150],
    // The headland the tunnel goes through: a heightfield over this outline
    // (from the south end of the cliff that runs along the coast road, round
    // the west and north, back to the sea face by the east mouth). The cliff
    // edge itself is the coast road's right side, `arm` metres off.
    headland: {
      outline: [[-392, 1128], [-432, 1060], [-452, 980], [-500, 920], [-600, 900], [-700, 872], [-770, 820], [-808, 752], [-806, 672],
                [-762, 600], [-660, 556], [-540, 552], [-440, 590], [-392, 650], [-380, 712], [-404, 760]],
      arm: { from: [-404, 760], to: [-340, 1100], side: 9 },
      peak: 72, fall: 55, grid: 4, full: 15,
      ridge: [[-700, 600], [-430, 900]]
    },
    // Mountains: cones (x, z, base radius, height), north of the valley.
    peaks: [[-700, 120, 260, 230], [-980, -60, 320, 320], [-1300, 160, 300, 260], [-1600, -20, 360, 340], [-1950, 200, 320, 280],
            [-2250, 40, 360, 300], [-1150, 380, 180, 120], [-1450, 400, 200, 140], [-1800, 420, 210, 150], [-520, 380, 200, 160]]
  },
  ring: { centre: [-1650, 560], radius: 22 },
  // Angles in degrees on the map (0 = east, counter-clockwise, north up).
  // Traffic drives on the right, so the ring runs counter-clockwise; coming
  // down from the ridge the exits are Orchard Lane, then the coast road.
  ringAngles: { ridge: 68, meadow: 325, loopOut: 146, loopIn: 222 },
  ridgeTail: [[-1290, 350], [-1380, 395], [-1470, 380], [-1560, 430]],
  loop: [[-1790, 470], [-1930, 500], [-1960, 610], [-1840, 660]],
  // Orchard Road runs on through the tunnel, along the coast and over the
  // bridge into town: one road, so the autopilot's route covers it all.
  meadow: [[-1500, 640], [-1340, 650], [-1180, 700], [-1020, 690], [-870, 730], [-740, 715], [-620, 712], [-510, 722], [-430, 744],
           [-378, 772], [-343, 810], [-326, 858], [-320, 912], [-322, 970], [-328, 1030], [-338, 1090], [-356, 1150], [-386, 1208],
           [-424, 1262], [-452, 1312], [-465, 1358], [-469, 1398], [-472, 1440], [-480, 1500], [-494, 1570], [-510, 1640]],
  // Things on Orchard Road, by nearest map point.
  ducks: [-1180, 700],
  tractor: { from: [-1430, 645], gate: [-1040, 692] },
  // The one-lane works just inside the tunnel's inland mouth (metres).
  worksLength: 55
};
