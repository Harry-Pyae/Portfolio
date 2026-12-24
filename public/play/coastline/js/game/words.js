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
  wish: "A shooting star. Make a wish.",

  // The honesty stall at Orchard Farm.
  stall: { buy: "Buy plums at the stall", got: ["Coins in the tin, plums in the bag.", "Pears this time. The tin rattles.", "A jar of honey. Somebody rounded up."] },

  // Lamplight Loft, on Bridge Street.
  loft: {
    name: "Lamplight Loft",
    window: "Sit at the river window", sofa: "Sink into the sofa", lie: "Lie down for a while",
    tea: "Put the kettle on", teaReady: "Two mugs. One is chipped, both are good.",
    fridge: "Open the fridge", fridgeShut: "Close the fridge", snacks: ["Half a lemon and a plan.", "Pip heard that from two rooms away.", "Smoked fish from the harbour. Not for dogs.", "Someone labelled the last yoghurt."],
    cook: "Cook something", cooked: "Onions first. Everything good starts there.",
    wardrobe: "Find another coat", coats: ["Mustard, for fog.", "Harbour green.", "Plum, with deep pockets.", "Sailcloth white. Brave, with dogs.", "Navy. It goes with the sea."],
    wash: "Start the washing", washStop: "Stop the washing", washing: "Sand, mostly.",
    bath: "Run a bath", bathOut: "Pull the plug", bathReady: "Hot, and full of foam in a minute.",
    lights: ["Turn all the lamps up", "Turn the ceiling lamps off", "Back to evening light"], lightsNow: ["Evening light.", "Bright enough to find a sock.", "Just the small lamps."],
    tellyOn: "Turn on the television", channel: "Next channel", tellyOff: "Off. The river is on instead.",
    telly: { names: ["Harbour Weather", "The Biscuit Cup", "Noodles, Slowly", "The Last Boat In", "Log Fire", "Below the Pier"], lines: ["Light winds, then more light"] },
  },

  // Fairfield: the Glasshouse, the lantern market and the fair.
  fairfield: {
    district: "Fairfield", glasshouse: "The Glasshouse", market: "Lantern Market", fair: "Fairfield Fair", wheel: "The Skerry Wheel",
    glasshouseSign: "GLASSHOUSE", marketSign: "LANTERN MARKET", fairSign: "FAIRFIELD FAIR",
    fountainSeat: "Sit by the fountain", coin: "Toss in a coin", coined: "A wish, and a very small splash.",
    marketSeat: "Share a plate of skewers", skewers: "Order skewers", skewersGot: "Straight off the coals. Mind your fingers.",
    tea: "Order iced tea", teas: ["Peach, with too much ice.", "Hibiscus. It stains, it's worth it.", "Lemon and mint, two straws."],
    ring: "Try the ring toss", ringWon: "Ringed it! The stallholder looks worried.", ringLost: "Off the rim. Best of three?",
    lantern: "Pick up a paper lantern", lanternGot: "It lights the way. Come back for another colour.", lanternBack: "Lantern handed back.",
    fruit: "Buy cut mango", fruitGot: "Sliced, salted and gone in a minute.", scarves: "Look through the scarves", scarfGot: ["Wool from the farms on Orchard Road.", "Sea-green, and warmer than it looks.", "The striped one matches the lighthouse."],
    cinema: "The Bedsheet", filmSeat: "Sit down for the film", pickFilm: "Pick a film",
    films: { tide: ["Low Tide", "One chip, two takers", "The gull has better reviews than the crab."], ferry: ["The Late Boat", "Night, sea, one light", "It gets there. It's that kind of film."], stick: ["Nobody Drops It", "Biscuit and Pip star", "Biscuit is certain that's him up there."] },
    ride: "Ride the Skerry Wheel", land: "Bring us down", lapDone: "All the way round. It goes again.", fairSeat: "Sit by the stage",
    huts: ["Hot Chocolate", "Glass & Baubles", "Gingerbread", "Warm Knits", "Roast Nuts", "Candles"],
    hutBuy: ["Buy two hot chocolates", "Pick out a bauble", "Buy a gingerbread sailor", "Try on a scarf", "Buy a cone of hot nuts"],
    hutGot: ["Too hot to drink. Just right to hold.", "Blue glass, with a boat inside.", "The hat went first.", "Three metres long. Room for both.", "Pip got the one that fell. Biscuit got the next."],
    sweets: "Buy candy floss", sweetsGot: "Bigger than Biscuit. Lighter, too.", ponies: "Speed up the ponies", poniesOn: "Hold on!", sing: "Take the microphone", sang: "The back row clapped. So did Pip.",
    up: "Take the escalator up", down: "Take the escalator down", sofa: "Sink into the sofa", railSeat: "Sit above the hall", restSeat: "Rest a minute", eatSeat: "Sit down and eat", balcony: "Watch the square from here",
    arcades: ["HARBOR ARCADE", "ORCHARD ARCADE"], food: "THE TOP TABLE", desk: "Information", fresh: "IN THIS MORNING", mart: "SKERRY STORES", model: "FAIRFIELD, 1 : 200", ordered: "{x}: it's on the table by the rail.",
    basket: "Fill a basket", basketGot: ["Bread, plums and a rope of onions.", "Came in for milk. Left with soup, candles and a mop.", "The good marmalade was on the top shelf."],
    shops: { clothes: "Fern & Thread", shoes: "Cobble", hats: "Brim", perfume: "Tidewater", sweets: "Boiled & Pulled", coats: "Weatherside", books: "Second Chapter", paper: "Foldwell", records: "Long Player", art: "Print Room", tech: "Circuit", home: "Lamp & Loom", toys: "Tin Drum", pets: "Wag", knit: "Purl", lounge: "The Reading Sofas", jewels: "Facet", trainers: "Track Nine", evening: "Black Tie", arcade: "Coin-Op", sport: "First Whistle", plants: "Under Glass", bakery: "Proved", cats: "The Cat Room", music: "Sharps & Flats", salon: "Parting", travel: "Elsewhere", photo: "Contact Sheet", camping: "Dry Matches", pottery: "Slip & Glaze" },
    buy: { clothes: "Try a jacket", shoes: "Try a pair of boots", hats: "Try on hats", perfume: "Smell the samples", sweets: "Fill a paper bag", toys: "Wind up a tin toy", books: "Read a first page", paper: "Test the pens", records: "Drop the needle", art: "Leaf through the prints", tech: "Try the headphones", home: "Switch on the lamps", pets: "Buy Biscuit a treat", jewels: "Look in the case", sport: "Bounce a ball", plants: "Smell the herbs", arcade: "Play a round", bakery: "Buy a warm loaf", cats: "Meet the cats", music: "Try the piano", salon: "Ask about a trim", travel: "Spin the globe", photo: "Use the booth", camping: "Crawl into a tent", pottery: "Throw a pot" },
    got: { clothes: ["Good shoulders. Terrible price.", "It fits. That's the trouble."], shoes: ["They squeak. They'll stop.", "Sturdy enough for Cinder Pass."], hats: ["Too tall for the car.", "That one means business."], perfume: ["Salt, cedar, and something like rain.", "Now everything smells of oranges."], sweets: ["Mostly the green ones.", "A quarter of a pound, by eye."], toys: ["It walked off the shelf. Caught it.", "The drum is very loud. Sold."],
      books: ["It opens with a lighthouse and a lie.", "Page one, and it's already raining."], paper: ["This one writes like a good road drives.", "Graph paper. Finally."], records: ["Side one crackles, then the trumpet comes in.", "The shop goes quiet for the slow one."], art: ["Harbor Town at dusk, two colours, one block.", "The switchbacks, from above. Someone climbed for that."], tech: ["You can hear the drummer breathe.", "Every light on it is blue."], home: ["Forty lamps, one switch.", "The small one is the good one."], pets: ["Biscuit heard the bag from the car park.", "One for Biscuit, one for Pip. Fair's fair."],
      jewels: ["Cut like sea glass.", "It throws little lights on the ceiling."], sport: ["Three bounces and an apology.", "Someone's keeping score."], plants: ["Basil, thyme, and a very confident mint.", "This one wants shade and patience."], arcade: ["New high score. For today.", "The claw let go. It always does."], bakery: ["Too hot to hold, too good to wait.", "The crust sings if you listen."], cats: ["The orange one is in charge.", "Sit still. You've been chosen."], music: ["Three chords and a wrong one.", "The low notes shake the shelf."],
      salon: ["Just the ends, they said.", "It smells of coconut in here."], travel: ["It stopped on open water.", "Wherever that is, it's a long drive."], photo: ["Four frames. One of them good.", "Somebody blinked. Everybody blinked."], camping: ["Dry, warm, and indoors. Perfect camping.", "It sleeps two, or one Biscuit."], pottery: ["It was a bowl. It may still be.", "Lopsided, and kept."] },
    stalls: [{ name: "Knots", label: "Buy a warm pretzel", lines: ["Salt everywhere. Correct.", "Still steaming."] }, { name: "Pressed", label: "Buy a fresh juice", lines: ["Apple, beet, and a dare.", "Cold enough to ache."] }, { name: "Tallow", label: "Smell the candles", lines: ["This one is called Low Tide. It is accurate.", "Fig and woodsmoke."] }, { name: "Snap On", label: "Look at the cases", lines: ["This one has a goat on it.", "Drop-proof, says the man holding it."] }, { name: "Steep", label: "Taste the tea", lines: ["Smoky. Like the pass in November.", "Strong enough to stand up in."] }, { name: "Pairs", label: "Choose silly socks", lines: ["Little lighthouses. Yes.", "Odd ones, sold together."] }, { name: "Glare", label: "Try the sunglasses", lines: ["Very mysterious. Can't see a thing.", "Good for the coast road at five."] }, { name: "Posy", label: "Buy a small bunch", lines: ["For the dashboard.", "Yellow, tied with string."] }],
    counters: [
      { name: "Broth & Co", label: "See the noodles", dishes: { shan: ["Sesame noodles", "5.20"], ramen: ["Shoyu ramen", "7.40"], mala: ["Pepper broth", "6.80"], dumplings: ["Dumplings", "4.60"] } },
      { name: "Hot Stone", label: "See the pizza", dishes: { margherita: ["Margherita", "4.20"], pepperoni: ["Pepperoni", "4.80"], mushroom: ["Mushroom", "4.60"], calzone: ["Calzone", "6.10"] } },
      { name: "Tamarind", label: "See the curries", dishes: { chicken: ["Butter chicken", "7.20"], greencurry: ["Green curry", "6.90"], dal: ["Dal and flatbread", "5.40"], biryani: ["Biryani", "7.60"] } },
      { name: "Tideline", label: "See the sushi", dishes: { salmon: ["Salmon nigiri", "7.80"], makiset: ["Maki plate", "6.40"], ebi: ["Prawn rolls", "7.10"], temaki: ["Hand rolls", "6.60"] } },
      { name: "Snowline", label: "See the ices", dishes: { sundae: ["Cherry sundae", "4.90"], matcha: ["Matcha bowl", "5.30"], split: ["Banana split", "5.80"], taro: ["Taro cup", "4.70"] } }],
    square: { gardenSeat: "Sit in the garden", cafe: "SHORT & TALL", cafeSeat: "Sit on the coffee deck", coffee: "Order two coffees", coffees: ["One short, one tall. As promised.", "The foam has a leaf on it.", "Hot. Give it a minute."],
      stalls: [{ name: "Cut Stems", label: "Buy flowers", lines: ["Still wet from the field.", "Tulips, wrapped in newsprint."] }, { name: "Batter", label: "Buy a crepe", lines: ["Lemon and sugar. The classic.", "Folded twice, eaten once."] }, { name: "Two Scoops", label: "Buy an ice cream", lines: ["Pip is watching the cone.", "Pistachio wins again."] }, { name: "Helium", label: "Buy a balloon", lines: ["It wants to go to Cloud Post.", "Hold the string. No, the string."] }] }
  },
};
