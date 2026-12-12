/*
  THE MAP, AS DATA. Metres, top-down: x east, z SOUTH (the map's y).
  The harbour circuit crosses the tidal flats, climbs Cinder Pass and
  descends into the salt meadows (with the optional marsh loop).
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
    seaSouth: [[-312, 1160], [-304, 1260], [-298, 1350], [-292, 1450], [-284, 1560], [-300, 1700], [-312, 1760], [-465, 1800], [-620, 1795], [-788, 1740],
      [-920, 1540], [-1090, 1460], [-1250, 1490], [-1460, 1370], [-1620, 1420],
      [-1710, 1590], [-1870, 1670], [-2020, 1875], [-2230, 1970], [-2600, 2150], [-2800, 3880], [1880, 3880]],
    // The coast road's sea wall: the shore runs `offset` metres off the road
    // (negative: to its left) between these two map points, flaring at the
    // tunnel mouth to support the portal. The beacon has its own rock offshore.
    shore: { from: [-414, 750], to: [-338, 1090], offset: -8.5, flare: -16, lighthouse: [-214, 861], offshore: -64 },
    // The water lies this far below the land, so the coast road looks down on
    // the sea and the bridge clears the river.
    waterDepth: 3.5,
    river: [[-2600, 820], [-2400, 820], [-2000, 830], [-1650, 800], [-1300, 810], [-1000, 840], [-820, 930], [-740, 1080], [-680, 1230],
            [-610, 1335], [-530, 1388], [-460, 1398], [-380, 1398], [-300, 1398], [-230, 1398]],
    riverWidth: 70,
    meadow: [[-700, 600], [-1750, 500], [-1800, 745], [-1050, 772], [-780, 790]],
    // The town's two banks (ground only; buildings keep off roads and water).
    city: [
      [[-322, 1196], [-361, 1165], [-439, 1140], [-539, 1150], [-594, 1192], [-565, 1282], [-551, 1312], [-510, 1346], [-330, 1356]],
      [[-300, 1442], [-775, 1442], [-861, 1510], [-862, 1616], [-760, 1690], [-540, 1760], [-318, 1700]]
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
    peaks: [[-700, 120, 260, 230], [-980, -60, 320, 320], [-1300, 160, 300, 260], [-1730, -260, 360, 340], [-2150, -400, 320, 280],
            [-2700, -150, 360, 300], [-1100, 340, 165, 120], [-3100, 650, 270, 315], [-3240, 1300, 350, 260], [-520, 380, 200, 160]]
  },
  ring: { centre: [-1650, 560], radius: 22 },
  // Angles in degrees on the map (0 = east, counter-clockwise, north up).
  // Traffic drives on the right, so the ring runs counter-clockwise; coming
  // down from the ridge the exits are Salt Marsh, then the coast road.
  ringAngles: { ridge: 68, meadow: 325, loopOut: 146, loopIn: 222 },
  ridgeTail: [
    // Depart the south quay, cross the tidal basin, then turn inland.
    [-510,1640],[-528,1719],[-572,1798],[-678,1845],[-865,1858],[-1170,1858],
    [-1440,1820],[-1600,1792],[-1830,1806],[-2010,1780],[-2150,1700],
    // The three shelves of the caldera. The straight summit hosts a trail.
    [-2270,1600],[-2450,1570],[-2690,1615],[-2790,1590],[-2825,1510],
    [-2765,1440],[-2520,1425],[-2360,1400],[-2310,1340],[-2360,1280],
    [-2510,1270],[-2740,1320],[-2850,1280],[-2880,1190],[-2820,1110],
    [-2660,1080],[-2500,1080],[-2340,1080],[-2210,1040],[-2160,935],
    // Gorge viaduct and the north rim.
    [-2160,705],[-2200,570],[-2360,425],[-2395,290],[-2300,205],
    [-2120,218],[-1950,276],[-1875,220],[-1930,135],[-2070,46],
    [-2100,-36],[-2020,-103],[-1880,-64],[-1810,40],[-1680,90],
    [-1500,40],[-1410,130],[-1440,255],[-1550,372],[-1604,443]
  ],
  loop: [[-1770,466],[-1835,407],[-1940,398],[-2010,486],[-1980,564],[-2020,654],[-1910,715],[-1820,658]],
  // Orchard Road runs on through the tunnel, along the coast and over the
  // bridge into town: one road, so the autopilot's route covers it all.
  meadow: [[-1500, 627], [-1360, 588], [-1180, 681], [-1030, 647], [-870, 723], [-740, 715], [-620, 664], [-510, 678], [-430, 744],
           [-365, 779], [-287, 780], [-225, 827], [-215, 896], [-261, 944], [-321, 988], [-333, 1041], [-338, 1090], [-356, 1150], [-386, 1208],
           [-424, 1262], [-452, 1312], [-465, 1358], [-469, 1398], [-472, 1440], [-480, 1500], [-494, 1570], [-510, 1640]],
  // Things on Orchard Road, by nearest map point.
  ducks: [-1180, 681],
  tractor: { from: [-1430, 645], gate: [-1040, 692] },
  // The one-lane works just inside the tunnel's inland mouth (metres).
  worksLength: 55
};
