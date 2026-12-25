<a href="https://harry-portfolio-tau.vercel.app/"><img src=".github/readme/banner.svg" alt="Pyae Sone Htut, portfolio: one tree of projects" width="100%"></a>

<p align="center"><img src=".github/readme/badges.svg" alt="Live on Vercel. Vue 3, Vite, WebGL, GLSL, static build." height="36"></p>

# Pyae Sone Htut · Portfolio

Live at **[harry-portfolio-tau.vercel.app](https://harry-portfolio-tau.vercel.app/)**. Vercel deploys every push to `main`.

My portfolio is one tree of light, drawn in WebGL from the top of the page to its roots. The hero’s spiral (with the project carousel orbiting it) continues down the page as a twisting trunk, branches out to the projects, the ClariFile suite, About, Skills and Contact, and opens into roots in the footer, where the earliest projects sit.

## Main features

- **The crown.** Each group of projects grows as its own branch, from limb to boughs to twigs, with a gold bud for every project. Drag it, use the turn buttons, or pick a branch by name.
- **Travel through the tree.** Opening a project flies along the trunk to its branch; moving between projects glides along a branch or climbs the trunk.
- **An address for every project.** `/project/<id>` opens straight on its case study, with its own title, description and share image, and reads as plain HTML without JavaScript.
- **Case studies.** One labelled section each for the media, how it is built (for three of them), my contribution, problem and solution, verified highlights, an honest skills-and-gaps list, screenshots and a walkthrough reel for each project.
- **CV in one tap.** A one-page PDF, downloaded from the navbar or the hero with links to the projects on the site.
- **Playable work.** Coastline, a driving game, runs full screen inside its case study; RetainIQ has a campaign simulator.
- **Calm by default.** One dark palette, quiet motion, a motion toggle that follows reduced motion, and a soundtrack with its own on/off button.

<img src=".github/readme/divider.svg" alt="" width="100%">

## Run it

Vue 3 and Vite, frontend only. It builds to static files, served from the root of a domain. `vercel.json` maps `/project/<id>` to its page and sets the cache times; another host needs the same rewrite.

```bash
npm install
npm run dev       # local dev server
npm run build     # static build in dist/
npm run preview   # serve dist/ locally
npm run check     # project view geometry: no overlaps through a full rotation at common screen sizes, paging, pause rules, branch-change interruptions
npm run smoke     # after a build: every file is there, no outside link is gone, and the pages draw without errors at a laptop's and a phone's size
```

GitHub runs `check`, `build` and `smoke` on every push (`.github/workflows/check.yml`).

## Editing content

| What | Where |
| --- | --- |
| Name, title, intro, About paragraphs, milestones, skills (core, general, currently exploring), interests (Beyond the Code), contact lede and links, portrait, `availability` (the line beside the portrait and in Contact; leave `''` to hide) | `src/content/profile.js` |
| Projects, suites, their groups and order, which entries appear in the hero spiral, and the engineering story | `src/content/projects.js` |
| Soundtrack: the two tracks, their volumes, the crossfade, and each project's excerpt (start, end, fades, volume) | `src/content/audioCues.js` (method in `notes/soundtrack.md` on the `notes` branch) |
| Carousel speed, orbit width, depth, trunk shape (radius, turns, strands), halo strength, hover zoom | `src/content/motion.js` |
| Colours and fonts (Inter for headings and body, served from `public/fonts/`, system monospace for small metadata; control and card radii) | semantic tokens at the top of `src/style.css` (`--accent`, `--glow-trunk`, `--glow-branch`, `--glow-spark`, `--glow-pale`) |

- **Portrait:** put a photo in `public/` (e.g. `public/harry.jpg`) and set `portrait: '/harry.jpg'`.
- **CV:** `npm run cv` rebuilds `public/Pyae-Sone-Htut-CV.pdf` (printed by an installed Edge or Chrome). The CV is one page, `cv/index.html`, with its own text and print styles: run the command after editing it, and update it by hand when `profile.js` or `projects.js` change. It fails if the CV grows past one page. Add the class `with-photo` to its `<body>` to show the photo (`cv/photo.jpg`). Set `cv: null` in `profile.js` to hide the download.
- **Contact:** fill `href` (`mailto:` or `https://`) and `text`. Entries without an `href` are hidden. There is deliberately no contact form.
- **Projects** (`src/content/projects.js`):
  - `categories`: the groups in display order (Recent projects, Hackathon projects, Beyond the web, Earlier work, then In development and Where it began). Groups without `section` grow off the trunk in Projects, each from its own growth ring; `section: 'explorations'` and `section: 'roots'` place a group in its own part of the page. `lead: true` gives a group's cards slightly more emphasis and `quiet: true` a smaller, calmer branch; `label` is the default kind of project shown on hero cards and in the project view (a project's own `kind` overrides it).
  - `featured`: the project or suite ids shown in the hero spiral, in order. Every project is also on the page, in the order of the `projects` array within each group.
  - `suites`: a suite (ClariFile) groups related apps; it is not a project itself. `apps` lists its app ids, `status` its development status, `integration` how the apps relate as currently planned. Its card opens an overview that leads to each app; an app names its suite with `suite`.
  - `story`: the "Getting pagination right" engineering story (`year`, `label`, `title`, `teaser`, short `parts`, an illustrative `code` sample). With `project: null` it is a fixed card in About whose full text opens in an overlay; set `project` to an id to show it inside that project instead.
  - Each project: `tagline` (the one sentence on cards), `problem` and `solution` (one or two sentences each), `highlights` (a few verified features), `contribution` (only where documented; leave `null` to hide the section), `context` (team, scope or time constraints when known, or the project's place in your journey), `stack`, `year`, `links` (`demo`, `github`; leave `''` to hide), `image` (video poster and share image), `gallery` (screenshots), `icon` (optional logo), `video` (walkthrough reel) and `status` (optional development status, shown on cards and in details). Optional: `deep` (`{ flow, decision, result }`, the How it is built section: the steps, one hard decision, one measured result), `ledger` (`{ skills, gaps }`, an honest skills-and-gaps list in the details), `sim` (RetainIQ's campaign simulator, `RetainSim.vue`, from `src/content/retainiq-sim.json`) and `links.demoLabel` (the demo button's text).
  - Coastline is playable at `/play/coastline/index.html`: a copy of the game from `../drive-portfolio`. After updating the game, run `npm run sync:coastline` to copy it in again (`scripts/sync-coastline.mjs`): it also strips exporter metadata from the models and names the platform rather than the 3D library on the start screen. The case study's Drive it button plays the game in the same tab, full screen over the case study, as a history entry (`/project/coastline/play`, so Back also leaves it); an X at the top right of the game (or Back) returns to the case study, and the page's own music goes quiet while the game plays. The X and the game's music come from `public/play/coastline/portfolio.js`, which sits beside the copied folders (so a sync never touches it) and which the sync links into the page. The music is three tracks in `public/play/coastline/music/`, one per stretch of road (`morning.mp3` for the mountains, marsh and orchards, `coast.mp3` for Skerry Sound and the coast, and `harbor.mp3` for South Pier, Harbor Town and Fairfield), crossfaded over 4 s as the place name changes. Each resumes where it left off, it starts by itself (or on the first tap or key if the browser holds sound back), stops while the tab is hidden, and has no volume control of its own.
  - Media lives in `public/projects/<id>/` (`1.jpg`…, `cover.webp`, the picture on the project's card: a 640×360 crop close enough to recognise at 270 px, its subject in the middle since laptops trim the top and bottom, `icon.*`, `reel.mp4`). A fact that isn't confirmed is simply left out, never shown as a placeholder on the page.
- The page `<title>` and meta description live in `index.html`, its share image is `public/og.jpg`. The project pages, `sitemap.xml` and the minified copy of the game are written by `scripts/pages.mjs` during the build.

## Structure

```
src/
  content/              editable data (profile, projects, motion)
  state.js              shared UI state: motion on/off, reduced motion, theme, open project, hero visibility
  audio.js              the one soundtrack controller: main track, project excerpts (sample-accurate loops), crossfades
  tree.js               shared tree model: fibres, hero exit (join geometry), flow timing, lit project
  wisps.js              textured nebula behind the carousel, generated once and cached
  later.js              loads the WebGL parts after the text
  reveal.js             one-time section entrances + off-screen pause
  components/
    SkyBackdrop.vue      fixed sky: two star layers with scroll parallax, a few twinkles and dust
    SiteNav.vue          compact floating navbar: identity, section links with an active mark, motion toggle (one row down to phones)
    HeroIntro.vue        portrait, name, intro, actions
    SpiralShowcase.vue   carousel + upper tree (the single requestAnimationFrame loop), side arrows
    TreeTrunk.vue        the continuous trunk below the hero, all branches, footer roots
    ProjectCrown.vue     Projects on large screens (1000×540 and up): the crown seen from above, one branch per group round the trunk; choosing a branch's name (or dragging the crown) turns it to the front, with its cards in one row below. Never pins the scroll
    ProjectTree.vue      Projects on phones and short windows: cards zig-zag either side of the trunk, each group from a growth ring
    ExplorationsSection.vue  In development: the ClariFile suite node, its two apps, a static "Planned integration" connector
    BeganSection.vue     Where it began: the earliest projects, set among the footer roots
    InterestsSection.vue Beyond the Code: interests with small line drawings (not interactive)
    ProjectNode.vue      compact project card: one button with symbol, title, sentence (+ category in the hero), connection point
    ProjectInspect.vue   in-page project inspection: the tree explorer (InspectTree.vue, geometry in src/hang.js) beside the case study (reel, captioned media with a screenshot viewer, problem/solution, contribution, highlights, links); /project/<id> history entries
    MusicPill.vue        music button: turns the theme on and off; floats bottom-right on the page, sits in the project view's header
    ProjectArt.vue       screenshot, or a placeholder / small glyph with an orbit line
    AboutSection.vue     identity in an orbital frame, first-person narrative, milestones branch
    SkillsConstellation.vue  skills as small constellations, plus Currently exploring
    ContactSection.vue   contact with the tree's beacon node: email, GitHub, LinkedIn
```

## How the carousel works

Cards ride a looping track measured in "slots". The visible column is the first `visibleSlots` of the track, and the rest is an off-screen queue. A card's height on the track sets its angle around the light trunk; `cos(angle)` sets depth, which drives scale, dimming and z-order. Opacity is 0 outside the visible window, so a card wraps back to the top only while invisible.

- The offset only advances by elapsed **running** time (delta capped at 50 ms, first frame after any idle period counts as 0), so pausing, hidden tabs and scrolling away never cause a jump.
- Positions are written straight to `style.transform`/`opacity`, outside Vue reactivity, only when they change. Measurements come from a `ResizeObserver`, never from per-frame reads.
- The loop stops completely while paused (hover, keyboard focus, open details, motion toggle), when the tab is hidden, or when the hero is off-screen.
- Previous/next sit on either side of the stage; the orbit width is reduced so the moving and zoomed cards never reach them.

## How the continuous tree works

- The hero draws the upper tree: fibres splay into a canopy at the top, pinch into a waist, and settle to the trunk radius at the bottom of the stage. It publishes its exit (positions, twist phase and rate, radius, flow phase) in `tree.js`.
- `TreeTrunk` continues those exact fibres below the hero, around a centreline through waypoints measured from layout anchors: beside the Projects heading → down the centre (on large screens the Projects crown's stage draws its own stretch of trunk, and the strands give way to it through a gap, as they do behind the About slides; on small screens they run past each growth ring) → through the ClariFile suite node → the About, Skills and Beyond the Code lanes → the Contact beacon → down the centre of Where it began → the roots. Waypoints are joined by cubic curves with vertical tangents, so the curve is continuous in position and direction; the radius eases between waypoints.
- Branches start on the main strand and end on ports (`.port` on project cards, `.tree-port` elsewhere). They are tapered filled shapes, so width carries the hierarchy: About and Contact limbs and each project group's limbs are thickest where they leave the trunk (project branches grow out from beneath their group's label), skill-group branches are thinner, and a few short twigs taper to nothing. Earlier Projects get a thinner, dimmer branch.
- Roots: in Where it began the trunk loosens (its radius widens) and each strand splits off at a staggered depth, on its front side, continuing as a primary root with the strand's own position, direction, colour and width, so there is no seam. Primaries thicken briefly, then taper through parent-to-child forks into fine rootlets; two reach the earliest-project cards, the rest drop from a wide root collar and level out as they spread across the page. Light runs from the trunk outward and down each root once, one root after another, the first time the section comes into view; hovering an earliest-project card lights its root. All positions use layout offsets, which ignore hover and entrance transforms. Geometry is rebuilt only when the page resizes, the hero changes, or fonts load.
- Light dashes flow up the main strands in px units on one shared timeline, so the pattern runs unbroken across the hero/page join. Branch particles, pulses and twinkles pause with the motion toggle, reduced motion, or when their section is off-screen.
- On screens ≤ 860px the trunk becomes a spine beside the content; sections inset their content to keep that lane clear.
- Project inspection: any desktop window shows the explorer beside the case study (which takes at most 56% of the width); a column smaller than its design size (515×620) scales the whole explorer down to fit. Below 1000×520 it becomes two rows above the case study (the branches, then that branch's projects) and the whole scene scrolls as one page.

## Background

- The page background lives on `<html>` only; the fixed sky (`z-index: -1`) paints above it and below all content.
- Stars are painted once per resize into two canvases that drift at different rates while scrolling (parallax; off for reduced motion and paused motion). Nebula clouds appear only behind the hero carousel.

## Project reels (Remotion)

Each project has a 16-second reel (`public/projects/<id>/reel.mp4`) in its inspection scene: a short title card, the recorded app (FlavourWave: its own screenshots) on a gently tilted screen, and an end card. No narration.

The player in the inspection scene loads the reel only when the project is opened (`preload="none"`, screenshot poster). It uses the browser's own controls (play/pause, seeking, fullscreen) and nothing else: no Replay button, chapter list, time readout or caption, so the top of each project is just the video and its screenshots. A muted preview starts on its own only with motion on, no reduced-motion preference and a mouse-style pointer.

```bash
cd video
npm install
npm run studio                      # edit scenes visually in Remotion Studio
npm run render                      # every reel, straight into public/projects/<id>/reel.mp4
npm run render -- bloodcare pizza   # or just some
```

- `video/src/Root.tsx` registers one composition per project (title, meta line, accent colour, logo, and the recording window to use); `video/src/ProjectReel.tsx` holds the scenes, built from named `Interactive` elements with inline `interpolate()` animations so they stay editable in Studio.
- Walkthroughs are sharp frame recordings of the real apps (`video/public/hq/<id>/`: 1920×1080 JPEG frames + `index.json`), played frame-accurately by the composition; FlavourWave uses screenshots (`video/public/shots`). `video/public/` is not committed and the frame folders are deleted after rendering to save space. `video/capture/` holds the scripts that recorded them, so any reel can be re-recorded and re-rendered.
- Reels render at 1920×1080 (H.264, CRF 23), 2–6.5 MB each.

## Project inspection and soundtrack

Selecting a project opens an inspection scene over the page without leaving it: the portfolio stays mounted underneath (scroll position, carousel phase, tree), and each project gets a `/project/<id>` history entry, so Back/Forward and direct links work (older `#/project/<id>` links still open). Getting there is a jump through space (`src/warp.js`, a 2D canvas of streaking stars) that any click or key skips: the page falls away and the chosen card shrinks into the distance, the stars stretch into streaks, the jump dives into the tree's trunk and flies along its glowing fibres past branches forking away (other projects' buds at their tips), then the trunk narrows to one branch that leads to a glowing destination (about 1.4 s), then a tree grows beside the case study (trunk first, each branch as the trunk passes it, each project dropping onto its thread and swinging to rest) as the case study unfolds and its sections rise. Switching project is a shorter jump of one of two kinds. To another branch (1.5 s) it climbs the trunk, its own animation rather than the entrance's dive: the trunk runs up the middle of the screen and the limbs pass by on alternate sides with their projects hanging from them, down the tree to older branches and up to newer ones, until the destination's limb comes level and lights up; the case study is carried off the way the view travels and the next one rises or sinks into place. Along the same branch (1.2 s) it glides sideways: the branch runs across the screen with its projects' buds hanging from it, the view slides past those in between and slows as the destination's bud lights up in the middle, and the case study slides out and in the way it travelled. Another switch mid-flight just changes where the jump is headed. Return to portfolio (or Escape, or Back) pulls back out of the tree (1.2 s): the case study dwindles into the distance, the stars and the wood fall away behind, the portfolio comes back round the view and the card flies home; a click lands at once. The tree is the portfolio in miniature, drawn in the page tree's light: one limb per branch (from `categories`: groups can share a branch through `branch`), newest at the top, every project a bud hanging from its limb, the shown one in gold. Only the shown project's branch names its projects; other buds name themselves on hover or focus. Picking a project swings it briefly; a branch's name opens its last project seen (or its first). The geometry lives in `src/hang.js` (two-sided beside the case study, one-sided on phones), checked by `npm run check`. Previous/Next (buttons or arrow keys) step through every project in page order; Escape or Return goes back, quickly. Below 1000×520 a row of branches and a row of projects sit above the case study, and the Map button opens the tree full screen. In short desktop windows (up to 760px tall) the preview is lower, with the whole image letterboxed, and the project's name stays in the header. The scene's music button sits in that header at every size. With reduced motion or the motion control paused, there is no jump: the entrance and switches are plain fades.

The soundtrack is handled by `src/audio.js`: `Architecture of Stillness` plays while browsing (its position is kept while a project is open), and each project plays its own excerpt of `Across the Glass Horizon`, looped and crossfaded. It starts on every load; if the browser blocks autoplay, it starts on the visitor's first tap or key. The round music button in the bottom-right corner turns it on or off. Audio and visual motion are separate controls. The excerpt boundaries in `audioCues.js` were chosen by signal analysis (see `notes/soundtrack.md` on the `notes` branch) and are worth a listen to fine-tune.
