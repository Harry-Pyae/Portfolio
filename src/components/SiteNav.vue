<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { profile } from '../content/profile.js'
import { motionOn, toggleMotion } from '../state.js'

const links = [
  { id: 'projects', label: 'Projects' },
  { id: 'about', label: 'About' },
  { id: 'contact', label: 'Contact' },
]

// Active section: whichever section crosses a thin band just above the middle of the viewport.
// Subsections count toward their parent link (no nav item each): In development and the Roots hold
// projects, so they count as Projects; the footer counts as Contact. The band tracks the sections
// themselves, so one leaving never clears another that shares its link.
const parentOf = { explorations: 'projects', beginnings: 'projects', footer: 'contact' }
const active = ref(null)
const inBand = new Set()
let io
onMounted(() => {
  const ids = [...links.map((l) => l.id), ...Object.keys(parentOf)]
  const targets = [...ids.map((id) => document.getElementById(id)), document.querySelector('.footer')]
  io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const key = e.target.id || 'footer'
        e.isIntersecting ? inBand.add(key) : inBand.delete(key)
      }
      const linked = new Set([...inBand].map((k) => parentOf[k] ?? k))
      active.value = links.map((l) => l.id).filter((id) => linked.has(id)).pop() ?? null
    },
    { rootMargin: '-40% 0px -55% 0px' },
  )
  targets.forEach((t) => t && io.observe(t))
})
onBeforeUnmount(() => io?.disconnect())
</script>

<template>
  <header class="nav-wrap">
    <!-- One compact floating bar: the identity on the left; the sections and, set apart, the motion
         control on the right. Everything fits on one row down to phone width (the motion control
         becomes an icon there), so there is no menu to open. -->
    <nav class="nav" aria-label="Primary">
      <a class="brand" href="#main">
        <span class="mono" aria-hidden="true">{{ profile.monogram }}</span>
        <span class="brand-name">{{ profile.name }}</span>
        <span class="sr-only">, back to top</span>
      </a>
      <ul class="links">
        <li v-for="l in links" :key="l.id">
          <a :href="`#${l.id}`" :class="{ active: active === l.id }" :aria-current="active === l.id ? 'location' : null">
            {{ l.label }}
          </a>
        </li>
        <!-- always on screen: the CV in one tap. The arrow sets a download apart from the section links -->
        <li v-if="profile.cv">
          <a class="cv" :href="profile.cv" download aria-label="Download CV (PDF)" title="Download CV (PDF)">
            CV
            <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M10 3v9.5m0 0l-4-4m4 4l4-4M4 16.5h12" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </a>
        </li>
      </ul>
      <!-- A switch for the page's animation (not the music: that has its own control). An orbit as the icon,
           the site's own motif; a slash through it when motion is off. -->
      <button
        class="motion"
        type="button"
        role="switch"
        :aria-checked="motionOn"
        aria-label="Animations"
        :title="motionOn ? 'Animations on: click to stop the moving background' : 'Animations off: click to bring them back'"
        @click="toggleMotion"
      >
        <svg class="orbit" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
          <ellipse cx="10" cy="10" rx="7.5" ry="3.6" transform="rotate(-28 10 10)" fill="none" stroke="currentColor" stroke-width="1.4" />
          <circle cx="10" cy="10" r="2" fill="currentColor" />
          <circle class="moon" cx="16.4" cy="6.6" r="1.6" fill="currentColor" />
          <path class="slash" d="M3.5 16.5L16.5 3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
        </svg>
        <span class="motion-text" aria-hidden="true">Motion</span>
        <span class="track" aria-hidden="true"><span class="thumb"></span></span>
      </button>
    </nav>
  </header>
</template>

<style scoped>
/* A slim floating bar, narrower than the page so it reads as one compact object: the card surface and
   border, slightly translucent with a light blur so the stars and tree pass softly beneath. */
.nav-wrap {
  position: sticky;
  top: 12px;
  z-index: 50;
  margin-top: 12px;
  padding: 0 var(--gutter);
}
.nav {
  display: flex;
  align-items: center;
  gap: 4px;
  max-width: 780px;
  height: 52px;
  margin: 0 auto;
  padding: 0 8px 0 9px;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-card);
  background: color-mix(in srgb, var(--surface) 88%, transparent);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  box-shadow: 0 10px 30px -18px rgba(0, 0, 0, 0.9);
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-right: auto;
  padding: 6px 8px 6px 2px;
  border-radius: var(--r-ctl);
  color: var(--ink);
  text-decoration: none;
}
.mono {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid color-mix(in srgb, var(--accent) 60%, transparent);
  border-radius: 50%;
  color: var(--accent);
  font: 700 15px/1 var(--font-head);
}
.brand-name {
  font: 600 15.5px/1 var(--font-head);
  letter-spacing: -0.015em;
}
.links {
  display: flex;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}
/* plain text links with a comfortable hit area; the active section gets a short gold mark beneath */
.links a {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 40px;
  padding: 0 11px;
  border-radius: var(--r-ctl);
  color: var(--ink-2);
  font: 500 14px/1 var(--font-body);
  text-decoration: none;
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    transform 0.14s var(--ease-out);
}
@media (hover: hover) and (pointer: fine) {
  .links a:hover {
    color: var(--ink);
    background: color-mix(in srgb, var(--ink) 5%, transparent);
  }
}
.links a::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 5px;
  width: 14px;
  height: 2px;
  margin-left: -7px;
  border-radius: 1px;
  background: var(--accent);
  opacity: 0;
  transform: scaleX(0.3);
  transition:
    opacity 0.25s var(--ease),
    transform 0.25s var(--ease);
}
.links a.active {
  color: var(--ink);
}
.links a.active::after {
  opacity: 1;
  transform: none;
}
/* the CV is a file, not a section: a gold arrow, and never the active mark */
.links .cv {
  grid-auto-flow: column;
  gap: 5px;
}
.links .cv::after {
  content: none;
}
.links .cv svg {
  color: var(--accent);
}
.links a:active {
  transform: scale(0.97);
}
/* the motion control, set apart by a fine divider: shows the action it will take */
.motion {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  margin-left: 13px;
  padding: 0 11px;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-ctl);
  background: transparent;
  color: var(--ink-2);
  font: 500 13px/1 var(--font-body);
  cursor: pointer;
  transition:
    color 0.2s ease,
    border-color 0.2s ease,
    transform 0.16s var(--ease);
}
.motion::before {
  content: '';
  position: absolute;
  left: -9px;
  top: 7px;
  bottom: 7px;
  width: 1px;
  background: var(--line-strong);
}
@media (hover: hover) and (pointer: fine) {
  .motion:hover {
    color: var(--ink);
    border-color: color-mix(in srgb, var(--accent) 50%, transparent);
  }
}
.motion:active {
  transform: scale(0.97);
}
/* a small switch: gold and to the right while the page moves */
.track {
  position: relative;
  width: 24px;
  height: 14px;
  border-radius: 7px;
  background: color-mix(in srgb, var(--ink) 16%, transparent);
  transition: background-color 0.2s ease;
}
.thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--ink-2);
  transition:
    transform 0.2s var(--ease-out),
    background-color 0.2s ease;
}
.motion[aria-checked='true'] .track {
  background: color-mix(in srgb, var(--accent) 35%, transparent);
}
.motion[aria-checked='true'] .thumb {
  background: var(--accent);
  transform: translateX(10px);
}
.slash {
  opacity: 0;
  transition: opacity 0.2s ease;
}
.moon {
  transition: opacity 0.2s ease;
}
.motion[aria-checked='false'] .slash {
  opacity: 1;
}
.motion[aria-checked='false'] .moon {
  opacity: 0;
}
.motion[aria-checked='false'] .orbit {
  opacity: 0.75;
}
/* on: the icon in gold, so the state reads at a glance even where the switch is hidden */
.motion[aria-checked='true'] .orbit {
  color: var(--accent);
}
@media (prefers-reduced-motion: reduce) {
  .thumb,
  .track,
  .slash,
  .moon {
    transition: none;
  }
}
@media (max-width: 600px) {
  .nav-wrap {
    top: 8px;
    margin-top: 8px;
    padding: 0 10px;
  }
  .nav {
    height: 50px;
    padding: 0 6px;
    gap: 0;
  }
  .brand-name {
    display: none;
  }
  .links a {
    padding: 0 8px;
  }
  /* phones: the orbit icon alone (gold and moving = on; slashed = off); the label stays for screen readers */
  .motion {
    flex: none;
    width: 40px;
    height: 40px;
    margin-left: 9px;
    padding: 0;
    justify-content: center;
  }
  .motion::before {
    left: -6px;
  }
  .motion-text,
  .track {
    display: none;
  }
}
/* narrow phones: tighter links, so the CV fits; the smallest have no room for it (the hero's Download CV
   is right below) */
@media (max-width: 389px) {
  .links a {
    padding: 0 4px;
  }
}
@media (max-width: 359px) {
  .links li:has(.cv) {
    display: none;
  }
}
</style>
