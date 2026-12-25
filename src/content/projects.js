// Everything about the projects lives in this file: grouping, order, the hero selection and each case study.

// Project groups, in display order. Groups without `section` grow off the trunk in Projects, each at its
// own growth ring; `section` places a group in its own part of the page ('explorations' = In development,
// 'roots' = Where it began, drawn into the footer roots). `lead` gives a group's cards slightly more
// emphasis; `quiet` draws a smaller, calmer branch. `label` is the default kind of project shown on hero
// cards, the centre of the project view and its header (a project's own `kind` overrides it).
// `branch` names the group in the project view's explorer when it differs from `name` (groups that share
// a branch are listed together there).
export const categories = [
  { name: 'Recent projects', label: 'Personal project', lead: true },
  { name: 'Hackathon projects', label: 'Hackathon project' },
  { name: 'Beyond the web', label: 'Beyond web apps' },
  { name: 'Earlier work', label: 'Earlier work', quiet: true },
  { name: 'In development', label: 'ClariFile suite', section: 'explorations' },
  { name: 'Where it began', label: 'Earliest work', section: 'roots', quiet: true, branch: 'Roots' },
]

// Projects (or suites) shown in the hero spiral, in carousel order. Every project is also on the page.
export const featured = ['ignis', 'bloodcare', 'gildeddelve', 'coastline', 'internshipjp', 'clarifile', 'retainiq', 'flavourwave', 'clickwise', 'astrocare']

// Fields (paths are relative to /public):
//   tagline       one sentence for cards; problem / solution: one or two sentences each
//   highlights    a few verified features or implementation details; a ['Lead', 'text'] pair adds a lead phrase
//   contribution  only where documented (omit otherwise; nothing is shown)
//   context       scope, team or time constraints when known, or the project's place in the journey
//   kind          optional: what kind of project it is, when it differs from its group's label
//   short         optional short name for compact links (cards keep the full title)
//   glyph         monoline symbol for cards and the orbit (one of the set in ProjectArt.vue)
//   image         poster / cover screenshot; gallery: screenshots; icon: the project's own logo (optional)
//   paleCover     true when the card's picture (cover.webp) is mostly white: it is dimmed until the card is lit
//   video         walkthrough reel rendered from video/ with Remotion
//   videoNote     optional one-line disclosure beside the media (sample data, presentation copy, screenshots)
//   limitation    optional note shown beside the links (e.g. a live demo with a broken feature)
//   links         only real URLs; leave '' to hide a link
//   status        optional development status, shown on cards and in details (e.g. 'In development')
//   flagship      true on the one lead project: a quiet gold mark on its card and a label in its details
//   demo          optional featured moment in the details: { title, steps: [[lead, text]], image, alt,
//                 technical (shown behind a disclosure), cta, href }
//   suite         id of the suite an app belongs to (see `suites`)
//   ledger        optional honest self-assessment in the details: { skills: [...], gaps: [...] }
//   sim           true on RetainIQ: its campaign simulator runs in the details (RetainSim.vue)
//   deep          optional closer look in the details: { flow: [[part, what it does]], decision: [title, text],
//                 result: [title, text] }, each from the project's own docs or test runs
//   links.demoLabel  optional text for the demo button (default 'Live demo')
const shots = (id, n) => Array.from({ length: n }, (_, i) => `/projects/${id}/${i + 1}.jpg`)

export const projects = [
  {
    id: 'gildeddelve',
    glyph: 'gem',
    kind: 'Strategy card game',
    title: 'The Gilded Delve',
    category: 'Recent projects',
    year: 2026,
    icon: '/projects/gildeddelve/icon.png',
    image: '/projects/gildeddelve/1.jpg',
    gallery: shots('gildeddelve', 5),
    video: '/projects/gildeddelve/reel.mp4',
    tagline: 'A gem-mining strategy game for two to four players, in the browser.',
    problem:
      'A board game for friends has to work when they share one device, when nobody else is around and when the connection drops, and it has to feel like cards and chips on a table.',
    solution:
      'A Next.js game on a rules engine kept apart from the screen. Collect gems, buy mine cards that make every later purchase cheaper and win the favour of the Merchants, with friends on one device or against bots.',
    highlights: [
      ['Two modes', 'Classic, first to 16 points, and Guild Mode, first to 23, with more Merchants, three Guild Titles and the Deep Vein die.'],
      ['Bots that play fair', 'a simple Beginner and a search bot, Advanced. They choose from what a player in their seat could see.'],
      ['A table with weight', 'cards leave their deck face down and turn over on the way to the market, chips fly to the player who takes them, and a Merchant walks from the hall to the player they visit.'],
      ['Phones held sideways', 'their own layout, with every player on a rail. English and Burmese, switchable at any time.'],
      ['Installable and offline', 'once loaded, the game keeps working without a connection.'],
    ],
    context: 'Made to play with friends: private and non-commercial. An independent fan work, inspired by a published tabletop card game; its art and music were made for this project. Online rooms are built, and switched off for now.',
    stack: ['Next.js 16', 'React 19', 'TypeScript', 'Tailwind CSS 4', 'Supabase', 'Vitest', 'Playwright'],
    limitation: 'The live site is private and asks for a password.',
    links: { demo: 'https://the-gilded-delve.vercel.app', github: '' },
  },
  {
    id: 'bloodcare',
    glyph: 'drop',
    title: 'BloodCare',
    category: 'Recent projects',
    year: 2026,
    icon: '/projects/bloodcare/icon.svg',
    image: '/projects/bloodcare/2.jpg',
    paleCover: true,
    gallery: shots('bloodcare', 5),
    video: '/projects/bloodcare/reel.mp4',
    tagline: 'Blood donation cards, stock and hospital requests, traceable end to end by QR.',
    problem:
      'A national blood service needs donors, staff, the laboratory and hospitals in one system, with every unit of blood traceable from donation to transfusion.',
    solution:
      'A Laravel API with a Vue 3 + Vuetify app: a public donor site plus separate staff, laboratory and hospital workspaces. Every card and unit label carries a QR code that opens its live record.',
    highlights: [
      'Session auth with TOTP two-factor sign-in and role-based workspaces',
      'Blood requests allocated first-expiry-first-out, with haemovigilance reporting',
      'Live inventory by blood group, donation cards and CSV reports with a full audit history',
      'English and Myanmar, light and dark themes, Docker for local setup',
    ],
    deep: {
      flow: [
        ['Four Vue workspaces', 'the donor site, staff, laboratory and hospital screens, plus the QR trace pages.'],
        ['One Laravel API', 'one session cookie for every workspace; every rule a screen shows is enforced here.'],
        ['Actions', 'receiving, allocating and dispatching a unit each run in a transaction with row locks.'],
        ['MySQL', 'donors, units, requests and the audit history.'],
      ],
      decision: [
        'Printed QR codes never change address',
        'A donation card lasts five years, so its code has to outlive any change of website host. The code keeps the API’s own address, which redirects to the trace page wherever the site lives by then.',
      ],
      result: ['372 backend and 396 frontend tests', 'The size of the two suites on 29 September 2026. They cover the QR links and the first-expiry-first-out rule, among others.'],
    },
    contribution: 'Own project idea; product design and full-stack build across the Vue front end and the Laravel API.',
    context: null,
    stack: ['Vue 3', 'Vuetify', 'Laravel 13', 'PHP 8.4', 'MySQL 8.4', 'Docker', 'vue-i18n'],
    links: { demo: '', github: 'https://github.com/Harry-Pyae/blood-donation-card-system' },
  },
  {
    id: 'internshipjp',
    glyph: 'cap',
    kind: 'University team project',
    title: 'InternshipJP',
    category: 'Recent projects',
    year: 2026,
    icon: '/projects/internshipjp/icon.svg',
    image: '/projects/internshipjp/1.jpg',
    paleCover: true,
    gallery: shots('internshipjp', 5),
    video: '/projects/internshipjp/reel.mp4',
    tagline: 'Internships matched on verified skills, in English and Myanmar.',
    problem:
      'Matching students to internships only works if employers can trust the skills shown and every score explains itself, for a bilingual audience.',
    solution:
      'Students upload certificates, an administrator verifies them before employers can see them, and match scores use verified skills only. Students, employers and administrators each get their own workspace.',
    highlights: [
      ['Verified visibility', 'certificate verification gates what employers see.'],
      ['Explainable matching', 'scores use verified skills and explain their results.'],
      ['AI and offline assistance', 'Groq or Gemini chat, plus offline skill-gap and matching helpers.'],
      ['Backend and account security', 'Spring Boot REST API, CSRF protection, TOTP or email OTP, and Flyway migrations.'],
    ],
    contribution: 'Project foundation, database, integration, shared components and the bilingual layer.',
    context: 'Four-person team project for CST-6108 at the University of Information Technology.',
    stack: ['React 19', 'Spring Boot 3.5', 'Java 24', 'MariaDB', 'Flyway', 'Bootstrap 5'],
    links: { demo: '', github: 'https://github.com/Harry-Pyae/InternshipJP' },
  },
  {
    id: 'ignis',
    glyph: 'flame',
    title: 'IGNIS',
    category: 'Hackathon projects',
    flagship: true,
    year: 2026,
    icon: '/projects/ignis/icon.png',
    image: '/projects/ignis/1.jpg',
    gallery: shots('ignis', 4),
    video: '/projects/ignis/reel.mp4',
    tagline: 'Matches a spacecraft fire scenario to verified NASA microgravity experiments, and refuses to guess.',
    problem:
      'Fire behaves differently in microgravity, and the evidence is spread across decades of NASA reports. Mission planners need what was actually observed, and an honest line where the evidence stops.',
    solution:
      'Describe a scenario in mission terms and IGNIS retrieves the closest verified NASA runs, explains what they observed in a Brief whose every claim is checked against its source, and marks where the catalog has no matching evidence.',
    highlights: [
      ['Human-verified catalog', '31 runs from 8 NASA campaigns, each with a verbatim source quote and a named reviewer; drafts stay private through row-level security.'],
      ['Checked claims', 'the server validates every AI-written claim against its cited record and withholds any that disagree.'],
      ['Evidence Map and Gap Radar', 'runs plotted by oxygen and airflow, with untested regions marked rather than guessed.'],
      ['Open dataset', 'JSON and CSV export, and tests that compare every published value with its NASA source.'],
    ],
    deep: {
      flow: [
        ['Scenario', 'a mission described in plain words; a language model only turns it into conditions.'],
        ['Matching engine', 'fixed rules, no model: picks eligible runs from the human-verified catalog.'],
        ['Draft Brief', 'the model writes claims, each naming the record, field, value and unit it relies on.'],
        ['Validator', 'the server compares every reference with the cited record and withholds what disagrees.'],
        ['Mission Brief', 'accepted claims with their NASA quotes, and the gaps marked as gaps.'],
      ],
      decision: [
        'What to say when nothing matches',
        'A curated catalog cannot prove that NASA never tested something. So a gap reads “No matching verified evidence in the current IGNIS catalog”, never “what NASA has never tested”.',
      ],
      result: ['332 automated tests passed', 'The full run on 22 December 2026, with 22 skipped. One test compares the catalog’s values with their recorded NASA source values. The checks do not prove a free-form interpretation right, so that text is labelled as interpretation.'],
    },
    contribution:
      'Team lead: the matching engine, API and data contracts, deployment and merges, directing an AI coding assistant and reviewing every change.',
    context:
      'NASA Space Apps Challenge 2026 (Flame in Freefall), with team AstroFlare. Groq and Gemini only parse the scenario and narrate retrieved evidence; they never rank the matches.',
    demo: {
      title: 'A claim the record contradicts is withheld',
      steps: [
        ['The claim:', 'BASS run GMT96-T8 ran at 10 cm/s airflow.'],
        ['The record:', 'its verified card, quoting the NASA report, says 5 cm/s.'],
        ['The result:', 'IGNIS withholds the claim and shows the source row instead of passing it on.'],
      ],
      image: '/projects/ignis/4.jpg',
      alt: 'IGNIS 60-second case: the claim that GMT96-T8 ran at 10 cm/s is marked WITHHELD; the cited card says 5 cm/s, with the source table row highlighted.',
      technical:
        'The check is deterministic: the server compares each value in a claim with the value on the verified card it cites, and withholds any claim that does not match. Every Brief passes the same check before it is shown. No AI decides the result: the language models only turn a typed scenario into fields the user confirms and narrate the retrieved evidence.',
      cta: 'Try it in the 60-second case',
      href: 'https://ignis-nasa-2026.vercel.app/case',
    },
    stack: ['React 18', 'TypeScript', 'Vite', 'Tailwind CSS 4', 'Supabase (PostgreSQL)', 'Zod', 'Vercel Functions', 'Groq', 'Gemini'],
    links: { demo: 'https://ignis-nasa-2026.vercel.app', github: 'https://github.com/Harry-Pyae/IGNIS-NASA-2026' },
  },
  {
    id: 'flavourwave',
    glyph: 'cup',
    title: 'FlavourWave',
    category: 'Hackathon projects',
    year: 2023,
    icon: '/projects/flavourwave/icon.png',
    image: '/projects/flavourwave/1.jpg',
    gallery: ['/projects/flavourwave/1.jpg', '/projects/flavourwave/3.jpg', '/projects/flavourwave/4.jpg'], // 2.jpg (a map pin with coordinates and a blurred teammate avatar) left out
    videoNote: 'Composed from the repository’s own screenshots, not a recording of the running app.',
    video: '/projects/flavourwave/reel.mp4',
    tagline: 'A drinks storefront with Stripe pre-orders and a delivery-tracking back office.',
    problem: 'Connect a consumer storefront to the operations behind it, from pre-order and payment to production, stock and delivery.',
    solution:
      'A Next.js storefront for browsing drinks, pre-ordering and paying with Stripe, joined by a JSON API to a Laravel + Backpack admin for pre-orders, products, recipes, factories, warehouses, logistics and drivers.',
    highlights: [
      'Clerk sign-in and Stripe checkout for pre-orders',
      'Map-based delivery location picker',
      'Department-based admin roles, pre-order acceptance and sales dashboards',
    ],
    contribution: 'Hand-wrote the API routes for the whole project, joining the storefront to the Laravel back office. This was 2023, before AI coding agents.',
    context: 'Built with team Axionix for the JICA hackathon held by the Myanmar-Japan Centre (MJC), December 2023.',
    stack: ['Next.js 14', 'TypeScript', 'Tailwind CSS', 'Clerk', 'Stripe', 'Laravel 10', 'Backpack', 'MySQL'],
    links: { demo: '', github: '' },
  },
  {
    id: 'clickwise',
    glyph: 'scan',
    short: 'ClickWise',
    title: 'ClickWise AI Tools Hub',
    category: 'Hackathon projects',
    year: 2026,
    icon: null,
    image: '/projects/clickwise/2.jpg',
    paleCover: true,
    gallery: shots('clickwise', 5),
    videoNote: 'Detection screenshots show the app’s demo mode with sample results.',
    limitation: 'A hackathon prototype: live text detection is currently unavailable because its Supabase backend is inactive.',
    video: '/projects/clickwise/reel.mp4',
    tagline: 'Detect AI-generated text, images and audio, with scores that explain themselves.',
    problem: 'People need a clear read on whether text, images or audio were AI-generated, not a single opaque percentage.',
    solution:
      'Text scores blend local statistical analysis with a language-model read; images are checked with a vision model and audio is transcribed with Whisper. Charts and highlighted sentences explain each result.',
    highlights: [
      'Gauge, category breakdown, risk radar and score distribution for every check',
      'Masking and humanising tools that run locally with rule-based transforms',
      'Quiz with a leaderboard; Supabase accounts and history',
    ],
    contribution: 'Designed the app and built its features; a teammate built the backend, including the leaderboard and the AI API.',
    context: 'UNESCO Youth Hackathon 2026 project.',
    stack: ['Next.js 16', 'React 19', 'Tailwind CSS 4', 'Supabase', 'Groq (Qwen, Whisper)', 'Recharts'],
    links: { demo: 'https://ai-detection-project-nine.vercel.app', github: '' },
  },
  {
    id: 'astrocare',
    glyph: 'pulse',
    kind: 'Hackathon practice round',
    title: 'AstroCare AI',
    category: 'Hackathon projects',
    year: 2026,
    icon: '/projects/astrocare/icon.png',
    image: '/projects/astrocare/2.jpg',
    gallery: shots('astrocare', 4),
    video: '/projects/astrocare/reel.mp4',
    tagline: 'Astronaut health trends measured against each crew member’s own baseline.',
    problem: 'Surface meaningful health changes for crew without alarming them or pretending to diagnose, even when data is missing or stale.',
    solution:
      'Each astronaut’s last seven days are compared with their own three-week baseline and explained in plain, neutral language: no diagnoses and no risk scores.',
    highlights: [
      'Baseline statuses: within range, worth reviewing at ±15%, insufficient or stale data',
      'Trend charts with the baseline shaded, daily check-ins and a decision log',
      'NASA solar-flare feed with a cached fallback, QR crew badges, English and Myanmar',
    ],
    contribution: 'Made the base design, then kept improving it with new features and consistency fixes alongside my teammates.',
    context: 'NASA hackathon practice round: a five-member student team, working with synthetic data.',
    stack: ['React 18', 'TypeScript', 'Vite', 'Tailwind CSS 4', 'Recharts', 'NASA DONKI API'],
    links: { demo: 'https://astro-care-ai.vercel.app', github: '' },
  },
  {
    id: 'chatledger',
    glyph: 'chat',
    title: 'Chat to Ledger',
    category: 'Hackathon projects',
    year: 2026,
    icon: null,
    image: '/projects/chatledger/2.jpg',
    gallery: shots('chatledger', 2),
    video: '/projects/chatledger/reel.mp4',
    tagline: 'Turns messy Messenger and Viber sales chats into a clean order book.',
    problem: 'Small Myanmar businesses take orders in informal, mixed Burmese and English chats that are hard to turn into a reliable record of sales and unpaid amounts.',
    solution:
      'Paste the chat, Gemini extracts structured orders, and the seller reviews and fixes them before anything is saved to a sales ledger.',
    highlights: [
      'Review table: nothing is saved until the seller confirms',
      'Ledger with revenue, money owed, top product, average order value and repeat customers',
      'Burmese payment reminders and business insights drafted by Gemini through Netlify Functions',
    ],
    contribution: 'Built solo, directing AI coding assistants for the code and the planning.',
    context: 'Cursor Myanmar AI Hackathon 2026 (uab Bank topic: AI for SMEs & Entrepreneurs), built in about three hours.',
    stack: ['React 19', 'Vite', 'Tailwind CSS 4', 'Supabase', 'Google Gemini', 'Netlify Functions'],
    links: { demo: '', github: '' },
  },
  {
    id: 'coastline',
    glyph: 'road',
    kind: '3D game',
    title: 'Coastline',
    category: 'Beyond the web',
    status: 'In development',
    year: 2026,
    icon: null,
    image: '/projects/coastline/1.jpg',
    gallery: shots('coastline', 8),
    videoNote: 'Screenshots of the game running in the browser, with its controls hidden: the bridge over Skerry Sound, Bandstand Green, Cloud Post in winter, and Fairfield: the Glasshouse arcade, the Lantern Market at night and the view from the big wheel, then the river from Lamplight Loft and fireworks over the fair.',
    tagline: 'Drive the Caldera Circuit across Skerry Sound, over a mountain pass and home by the harbour.',
    problem:
      'Build a whole small world that runs in a browser tab without a game engine: terrain, water, roads, traffic and people, smooth on an ordinary laptop.',
    solution:
      'Plain JavaScript modules on WebGL, with no game engine and nothing to compile. The map is data, roads are sampled curves, the scenery is instanced, and a quality tier lowers draw distance, shadows and pixel density when frames run slow.',
    highlights: [
      ['A compact model kit', 'cars, people, dogs, buildings and trees in 2.2 MB, recoloured at load; the driver’s hands close on the wheel and the passenger holds the dog through two-bone IK.'],
      ['The Caldera Circuit', 'a 10.2 km main route climbs to Cloud Post at 184 m. A chart tracks your car, and the Salt Marsh detour leads to a working windsock.'],
      ['Weather and light', 'choose the first forecast and time of day. Mist, showers, driving rain and thunderstorms with lightning and puddles pass through while the island clock runs. In winter the snow settles, takes tyre tracks and footprints, and the orchard pond freezes.'],
      ['Fairfield', 'a district to explore on foot: a three-floor glass arcade with thirty shops to walk into, working escalators and a food court, then a night market of 56 stalls and a fair whose big wheel carries the party round.'],
      ['Room to wander', 'at the open-air stops the pair can step off the path, over kerbs, lawns and roads, up to 90 m from the car. Water, hills, walls and fences stop them, and traffic waits while they cross.'],
      ['Lamplight Loft', 'six rooms over the river, with a kettle to put on, a bath to run and a television with six channels. Their light is worked out in the browser, a few milliseconds a frame while the car is near, so the lamps can dim at no extra cost.'],
      ['A town with people in it', 'walkers keep to 54 stretches of pavement and put umbrellas up in the rain. Home streets are paved in setts under low lanterns, the lanes behind the quay are cobbled, and paths cross the lawns to the front doors.'],
      ['Things to look up at', 'starlings gather over the river at dusk, kites fly when the wind is up, goats climb the headland, and fireworks go up from a barge off the fair every night.'],
      ['Places to stop', '30 parking bays, and 24 activities on foot around the rest of the island: a bandstand and playground on the green, chips at the harbour, a kite at the summit, a market that turns to winter stalls.'],
      ['Your car, your company', 'play as the girl or the guy, choose the paint, seats and trinkets, and whether Biscuit, Pip or both come along. The passenger explores nearby, and each dog responds to its own commands.'],
      ['Traffic and autopilot', 'pure-pursuit steering, give-way at the roundabout, overtaking, signalled junctions on a green wave, parking bays and soft collisions.'],
      ['Shaders and draw calls', 'wind sway, terrain colouring and moving water in custom shaders, all compiled behind the loading cover so nothing stalls at a bend; the town’s life in eight instanced draw calls. Seated and serving people move in the vertex shader, and deep inside the arcade the town outside is not drawn.'],
      ['After dark', 'shop windows light the pavement, and bulbs, lamps and the moon glow softly through a blur pass that is skipped by day and at the lowest quality tier.'],
      ['Driving feel', 'the keys ease the wheel in and out, the stick has a dead zone and an expo curve, full lock shrinks with speed, and the body rolls, pitches and bobs on critically damped springs while the chase camera looks into bends and stops short of walls.'],
      ['Shore life', 'boats bob on their ropes in the harbour, seals lift their heads at a honk (one slides in and climbs back out), a fishing boat circles with its nets out and gulls behind it, and crabs hide under the rocks while a car waits nearby.'],
      ['A harbour that reflects', 'a second camera under the water, clipped by an oblique near plane, mirrors the quay, boats and strings of bulbs into the basin; it renders only when the basin is near and in view, and never at the lowest quality tier.'],
      ['Sound from code', 'optional island sounds, synthesised with no samples: up to eight voices at once, placed left or right and faded by distance, with an echo in the tunnel. The car radio plays its own station.'],
      ['Tested without a browser', 'Node runs the real game against a stub renderer: a layout audit, full autopilot laps both ways, and every parking bay and activity.'],
    ],
    deep: {
      flow: [
        ['Route data', 'the whole map is plain data: roads, streets and terrain outlines.'],
        ['Sampled curves', 'a point every half metre, so everything has a distance along the road and across it.'],
        ['Simulation', 'your car, the autopilot and the traffic all drive in those coordinates.'],
        ['Renderer', 'instanced scenery and custom shaders, at one of three quality tiers.'],
      ],
      decision: [
        'Quality only ever steps down',
        'The game guesses a tier from the device and lowers it when frames run slow. It never raises it again, because switching back and forth would flicker. The cost: a game that has stepped down stays there.',
      ],
      result: ['880 s out, 800 s back, no crashes', 'The autopilot’s laps in game time, from the test run on 24 December 2026. The same run parked in all 30 bays and got back into the car at each one.'],
    },
    ledger: {
      skills: ['3D scene design', 'GLSL shaders', 'Planar reflections', 'Instancing', 'Inverse kinematics', 'Traffic AI', 'Web Audio synthesis', 'Adaptive quality', 'Headless tests'],
      gaps: [
        'No physics engine: vehicles are rectangles and scenery sits on a coarse collision grid, so knocks are soft rather than simulated.',
        'People and dogs are posed in code; only the gulls and the bridge flags use animation clips so far.',
        'Most of the game lives in one file of over 5,000 lines that still needs splitting into systems.',
        'No bundler: the 3D library is vendored whole, with nothing minified or code-split.',
      ],
    },
    context: 'Drive with the keyboard or touch controls, ride on autopilot, or tap a place on the map to park there and explore on foot. Each season brings a different event to the summit.',
    stack: ['JavaScript (ES modules)', 'WebGL', 'GLSL', 'Web Audio API', 'Node test harness'],
    links: { demo: '/play/coastline/index.html', demoLabel: 'Drive it', github: '' },
  },
  {
    id: 'retainiq',
    glyph: 'chart',
    kind: 'Data science',
    title: 'RetainIQ',
    category: 'Beyond the web',
    year: 2026,
    icon: null,
    image: '/projects/retainiq/1.jpg',
    paleCover: true,
    gallery: shots('retainiq', 4),
    videoNote: 'The project’s own interactive site and notebook charts. Financial figures are simulations under stated assumptions.',
    tagline: 'A churn model turned into a budget decision: contact a customer only when saving them pays.',
    problem:
      'A churn model ranks customers by risk, but calling the riskiest first can lose money: many are low-value or unlikely to be saved. Telecom Company A needs to know whom to contact, how, and within what budget.',
    solution:
      'Predict churn with LightGBM, corrected to a real-world base rate; contact a customer only when the expected saved contribution beats the cost of contact; give each one matched action, and measure it in a randomised pilot before scaling.',
    highlights: [
      ['Hypotheses first', 'eight tested on training data only: five supported, one confounded by usage, two contradicted (care calls do not predict churn here).'],
      ['A rule before the test', 'three models compared with 5-fold cross-validation; LightGBM chosen by a rule written before the test run. ROC-AUC 0.687 on held-out customers, 1.6× lift in the top 10%.'],
      ['Fair by design', '24 demographic, credit and location fields left out of the model, at a cost of 0.009 AUC.'],
      ['Profit, not risk', 'on the same 60k budget, calling the riskiest customers first loses 23,886 per 100,000 customers in simulation; ranking by expected profit earns 5,610.'],
    ],
    contribution:
      'Solo final assignment. I set the business question and the decisions (profit over risk, the excluded fields, the model-selection rule, every assumption); AI coding assistants wrote the notebook, slide builder and docs under my direction, logged in the repository.',
    context:
      'Final assignment for GCI World 2026 (University of Tokyo, Matsuo–Iwasawa Lab), on 100,000 customers of Telecom Company A. Model metrics are measured on held-out data; money figures are simulations, and no intervention effect has been causally validated. The company’s data is restricted and not published.',
    sim: true,
    stack: ['Python 3.12', 'pandas', 'scikit-learn', 'LightGBM', 'matplotlib', 'Jupyter', 'python-pptx'],
    links: { demo: '', github: '' },
  },
  {
    id: 'mymedia',
    glyph: 'news',
    title: 'MyMedia',
    category: 'Earlier work',
    year: 2022,
    icon: '/projects/mymedia/icon.png',
    image: '/projects/mymedia/1.jpg',
    paleCover: true,
    gallery: shots('mymedia', 3),
    videoNote: 'Walkthrough uses sample categories and posts.',
    video: '/projects/mymedia/reel.mp4',
    tagline: 'A news and media admin with categories, posts and trending stats.',
    problem: 'Separate content management from reading: a dashboard for editors and a public API for a single-page client.',
    solution:
      'A Laravel dashboard where admins manage categories and posts with images, and a JSON API for a separate Vue client that also records post views for a trending list.',
    highlights: [
      'Jetstream authentication and admin account management',
      'Category and post management with image upload and search',
      'API for sign-in, post lists, search, details and view tracking',
    ],
    contribution: 'My own app from 2022: where I first split the editors’ dashboard from the reader’s side, and where I met my longest-running bug.',
    context: 'Earlier work: a Laravel admin plus a JSON API for a separate Vue client, a step toward the Vue + Laravel API apps that followed. The repository holds a later Laravel 10 upgrade.',
    stack: ['Laravel 10', 'Jetstream', 'Livewire', 'MySQL', 'AdminLTE'],
    links: { demo: '', github: '' },
  },
  {
    id: 'pizza',
    glyph: 'slice',
    title: 'Pizza Order System',
    category: 'Earlier work',
    year: 2022,
    icon: null,
    image: '/projects/pizza/1.jpg',
    paleCover: true,
    gallery: shots('pizza', 5),
    videoNote: 'Walkthrough uses a sample menu with generated pizza images.',
    video: '/projects/pizza/reel.mp4',
    tagline: 'Browse pizzas, fill a cart and order, with an admin to run the shop.',
    problem: 'Serve customers and shop admins from one app, and keep the cart and ordering responsive without full page reloads.',
    solution:
      'Role-based redirects and middleware send each user to the right area; the cart, ordering and order-status updates run over AJAX.',
    highlights: [
      'Menu filtering by category, view counts and order history',
      'Admin management for categories, pizzas, orders, users and contact messages',
    ],
    contribution: 'My own build from 2022: my first app with two kinds of users to serve, the customers ordering and the admins running the shop.',
    context: 'Earlier work: server-rendered Laravel with Blade and jQuery AJAX, the groundwork for the API-driven apps that followed.',
    stack: ['Laravel 9', 'Jetstream', 'Blade', 'jQuery (AJAX)', 'MySQL'],
    links: { demo: '', github: '' },
  },
  {
    id: 'classifile',
    glyph: 'sort',
    title: 'ClassiFile',
    category: 'In development',
    suite: 'clarifile',
    status: 'In development',
    year: 2026,
    icon: '/projects/classifile/icon.svg',
    image: '/projects/classifile/1.jpg',
    gallery: shots('classifile', 4),
    video: '/projects/classifile/reel.mp4',
    tagline: 'Sorts documents by their content: files a copy when sure, asks when not, and learns from the answers.',
    problem:
      'Sorting folders of mixed documents takes time, and an automatic sorter only helps if it knows when to ask and never loses or alters the originals.',
    solution:
      'A Windows desktop app that classifies documents offline and files a verified copy when one category is clearly ahead. Everything else waits in “Needs your decision” with the best categories and the reason.',
    highlights: [
      'Offline classification: word-level TF-IDF built on the Python standard library, with no network calls',
      'Confidence-gated filing (Strict by default), only into categories with at least three confirmed documents',
      'Learns from your decisions and existing folders; matching updates every 10 decisions and keeps the previous version if the new one would make more mistakes',
      'Originals are never changed, moved or deleted: it works on hash-verified copies and never overwrites',
      'A per-user Windows installer with OCR included: no administrator prompt, and the app itself makes no network connection',
    ],
    contribution:
      'My own project, from idea to a pilot build: deciding when it should file and when it should ask, an offline classifier on Python’s standard library, and the copy-only rules that keep originals untouched.',
    context: 'In development: its latest build, 1.0.0-rc.10, followed three outside reviews and is meant for a small pilot on Windows; English only for now. Part of the ClariFile suite.',
    stack: ['Python 3.12', 'PySide6', 'PyMuPDF', 'Tesseract OCR', 'SQLite', 'PyInstaller'],
    links: { demo: '', github: '' },
  },
  {
    id: 'summarease',
    glyph: 'summary',
    title: 'SummarEase',
    category: 'In development',
    suite: 'clarifile',
    status: 'Release candidate',
    year: 2026,
    icon: '/projects/summarease/icon.svg',
    image: '/projects/summarease/1.jpg',
    gallery: shots('summarease', 4),
    video: '/projects/summarease/reel.mp4',
    tagline: 'Summarizes documents, pasted text and photos offline, at the level of detail you choose, with every line linked to its source.',
    problem: 'A long document needs a quick read you can trust, so every line of a summary should lead back to where it came from.',
    solution:
      'An offline Windows app with the original beside its summary. Every summary line is taken word for word from the document and links to its page, slide or section; an optional AI brief from a local model turns those lines into prose without anything leaving the computer.',
    highlights: [
      ['Four nested levels', 'Brief, Key points, Detailed and Comprehensive; each level holds the one below it'],
      ['Offline AI brief', 'a local model writes from the summary’s own lines only, and the brief is marked as AI-written next to the lines it came from'],
      ['Exam notes', 'every point of the document as short revision notes; a note that drops or invents a name, number or “not” is replaced by the document’s own line'],
      'Reads PDF, Word, PowerPoint and ODT files, pasted text, and photos or scans through offline OCR',
      'Following a summary line marks its place on the original page',
      'Copy, or export to searchable PDF or Word; an export is checked and never overwrites a file',
      'A per-user Windows installer with the AI and OCR models included; each model is hash-checked when it loads',
    ],
    contribution:
      'My own project, built around one rule I set for it: every line of a summary must lead back to where it came from.',
    context:
      'Release candidate: reading, summaries, the AI brief, export and a tested Windows installer all work; blind scoring of summary quality has not been run yet. Part of the ClariFile suite.',
    stack: ['Python 3.12', 'PySide6', 'PyMuPDF', 'ONNX Runtime', 'RapidOCR', 'PyInstaller'],
    links: { demo: '', github: 'https://github.com/ClariFile/SummarEase' },
  },
  {
    id: 'fhcp',
    glyph: 'code',
    title: 'FHCP',
    category: 'Where it began',
    year: 2022,
    icon: null,
    image: '/projects/fhcp/1.jpg',
    gallery: shots('fhcp', 4),
    videoNote: 'Presentation copy: the original film and series images are replaced with generated artwork.',
    video: '/projects/fhcp/reel.mp4',
    tagline: 'My first HTML and CSS page: a one-page fan site for the series Supernatural.',
    highlights: [
      'Hand-written HTML and CSS, no JavaScript',
      'Season cards and detail blocks that scale up on hover',
      'Media queries from 320 px up to 3840 px wide',
    ],
    context:
      'Where it began: my first project using only HTML and CSS, built and pushed to GitHub in May 2022. Its buttons, links and sign-up form are layout only.',
    stack: ['HTML5', 'CSS3', 'MDB UI Kit (CSS)', 'Font Awesome', 'Boxicons'],
    links: { demo: '', github: '' },
  },
  {
    id: 'cinemagichub',
    glyph: 'film',
    title: 'CineMagicHub',
    category: 'Where it began',
    year: 2023,
    icon: '/projects/cinemagichub/icon.png',
    image: '/projects/cinemagichub/1.jpg',
    gallery: shots('cinemagichub', 4),
    videoNote: 'Presentation copy: the original film images are replaced with generated artwork.',
    video: '/projects/cinemagichub/reel.mp4',
    tagline: 'An early movie-themed landing page with dropdown menus and hover effects.',
    highlights: [
      'Bootstrap 4 navbar with Movies and Guest dropdowns',
      'Featured film section, a hero grid and a Popular Movies row that lifts on hover',
      'Responsive layout: the hero grid steps aside on small screens',
    ],
    context:
      'Where it began: built in 2023 while learning HTML, CSS and Bootstrap, and uploaded to GitHub later. Search, log-in, watch and download are layout only.',
    stack: ['HTML5', 'CSS3', 'Bootstrap 4', 'Font Awesome'],
    links: { demo: '', github: '' },
  },
]

// A suite groups related applications under one name; it is not a project of its own. Its card opens
// an overview that leads to each app. `integration` describes how the apps relate, as currently planned.
export const suites = [
  {
    id: 'clarifile',
    glyph: 'folder',
    title: 'ClariFile',
    category: 'In development',
    kind: 'Desktop suite',
    status: 'In development',
    icon: '/projects/clarifile/icon.svg',
    tagline: 'Companion desktop tools for organizing documents and creating source-linked summaries.',
    apps: ['classifile', 'summarease'],
    integration: {
      label: 'Planned companion integration',
      text: 'Both applications work on their own and never share a database. Discovering the companion app and handing a document to it, with your permission, is the intended workflow; the integration design is still a draft and not built.',
    },
    links: { demo: '', github: '' },
  },
]

// Engineering story from the author's own account, from building MyMedia in 2022. It is told in About and
// inside that project's details (`project`: the project id; null = About only).
export const story = {
  published: true,
  project: 'mymedia',
  year: 2022,
  label: 'My longest-running bug', // shown beside the year
  title: 'Getting pagination right',
  teaser: 'Two months stuck, one method to fix it.',
  parts: [
    ['The app', 'MyMedia: a Vue front end, a Laravel API via Axios, MySQL underneath. Lists needed pages.'],
    ['The bug', 'For two months paging never worked: my query used get(), which returns every row and no page details.'],
    ['The fix', 'paginate() returns one page plus current page, last page and total. Page 2 finally meant page 2.'],
    ['The lesson', 'Check what a method really returns before blaming the code around it.'],
  ],
  // Illustrative only: written for this page, not the original code.
  code: `// before: every row, no page info
Post::latest()->get();

// after: one page + page details
Post::latest()->paginate(10);`,
}

const byId = (id) => projects.find((p) => p.id === id) ?? suites.find((x) => x.id === id)

// Everything the project view can show, in page order (a suite sits before its apps).
export const inspectable = categories.flatMap((c) => [...suites.filter((x) => x.category === c.name), ...projects.filter((p) => p.category === c.name)])
// The project view's branches, in page order, each with its projects.
const branchName = (c) => c.branch ?? c.name
export const branchOf = (p) => branchName(categories.find((c) => c.name === p.category))
export const branches = [...new Set(categories.map(branchName))]
  .map((name) => ({ name, items: inspectable.filter((p) => branchOf(p) === name) }))
  .filter((b) => b.items.length)
export const featuredProjects = featured.map(byId).filter(Boolean)
export const categoryOf = (p) => categories.find((c) => c.name === p.category)
// What kind of project it is: its own `kind`, else its group's label.
export const kindOf = (p) => p.kind ?? categoryOf(p)?.label ?? ''
// Highlights as { lead, text }: a plain string has no lead phrase.
export const highlightsOf = (p) => (p.highlights ?? []).map((h) => (Array.isArray(h) ? { lead: h[0], text: h[1] } : { lead: '', text: h }))
export const appsOf = (suite) => suite.apps.map(byId)
export const inGroup = (name) => projects.filter((p) => p.category === name)
