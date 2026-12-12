/*
  EVERY WORD THE GAME SHOWS, in one place. game.js reads them with say(key,
  fallback); a key set to "" means "say nothing" (the reach* lines and the
  night-time ones are optional moments, once per drive).
*/
export const WORDS = {
  // Signs and places.
  signFirst: "1st exit · Salt Marsh",
  signSecond: "2nd exit · Coast & town",
  signThird: "3rd exit · Cinder Pass",
  signCoast: "Coast & town",
  signLane: "Salt Marsh",
  signRidge: "Cinder Pass",
  welcome: "Welcome to",
  townName: "Harbor Town",
  placeRidge: "South Pier",
  placeRidgeBack: "Juniper Rim",
  placeRoundabout: "Windmill Circle",
  placeLane: "Salt Marsh",
  placeMeadow: "Orchard Road",
  placeTunnel: "Sea Tunnel",
  placeCoast: "Coast Road",
  placeCity: "Harbor Town",
  placeBridge: "Tower Bridge",
  placeFarBank: "Harbor Town · south bank",
  exitRidge: "Cinder Pass",
  exitTown: "Town again",

  // The HUD.
  gearMax: "max {n}",
  gearBrake: "BRAKE",
  gearReverse: "REVERSE",
  viewLabel: "View",
  viewChase: "Chase camera",
  viewMine: "First person",
  viewPassenger: "Passenger's view",
  autoOn: "Autopilot on. Sit back.",
  autoOff: "You have the wheel.",

  // The end card.
  endTitle: "Back at South Pier",
  endBack: "The other way round",

  // Soft rules.
  ranRed: "Let's call that amber.",
  bump: "Bump! No harm done.",
  verge: "Off the road. Gently does it.",
  island: "Up the kerb? The flowers say no thank you.",
  ducks: "Ducks have right of way.",
  byeTractor: "Bye, tractor.",

  // The honk and who hears it.
  honkHurry: "They heard you. Off they go.",
  honkTractor: "The tractor waves you past.",
  honkDucks: "The ducks pick up the pace. Politely.",
  honkBack: "Beep beep, back! Friendly road.",
  honkSorry: "Sorry, sorry, moving now.",
  honkCat: "The cat does not care. At all.",
  honkNight: "Shh… the town's asleep.",

  // Moments, once per drive.
  reachRoundabout: "Give way to anyone already on the roundabout.",
  reachCoast: "There's a lookout car park on the right, after the lighthouse.",
  cat: "A cat by two bowls. Biscuit is trying very hard to sit still.",
  wish: "A shooting star. Make a wish."
};
