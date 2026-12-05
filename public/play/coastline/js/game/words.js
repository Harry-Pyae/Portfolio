/*
  EVERY WORD THE GAME SHOWS, in one place. game.js reads them with say(key,
  fallback); a key set to "" means "say nothing" (the reach* lines and the
  night-time ones are optional moments, once per drive).
*/
export const WORDS = {
  // Signs and places.
  signFirst: "1st exit · Orchard Lane",
  signSecond: "2nd exit · Coast & town",
  signThird: "3rd exit · Pine Ridge",
  signCoast: "Coast & town",
  signLane: "Orchard Lane",
  signRidge: "Pine Ridge",
  welcome: "Welcome to",
  townName: "Harbor Town",
  placeRidge: "Pine Ridge",
  placeRidgeBack: "Back up Pine Ridge",
  placeRoundabout: "Willow Roundabout",
  placeLane: "Orchard Lane",
  placeMeadow: "Orchard Road",
  placeTunnel: "Sea Tunnel",
  placeCoast: "Coast Road",
  placeCity: "Harbor Town",
  placeBridge: "Tower Bridge",
  placeFarBank: "Harbor Town · south bank",
  exitRidge: "Back to Pine Ridge",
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
  endTitle: "You reached Harbor Town.",
  endBack: "Back where you started.",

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
