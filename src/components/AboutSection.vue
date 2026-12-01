<script setup>
import { ref } from 'vue'
import { profile } from '../content/profile.js'
import { useSection } from '../reveal.js'
import AboutSlides from './AboutSlides.vue'

// About: who I am, in my own words, beside my portrait (the page trunk runs between them), then the
// details as a deck of 3D slides below.
const root = ref(null)
const { classes, reveal } = useSection(root)
</script>

<template>
  <section id="about" ref="root" class="section about" :class="classes()" aria-labelledby="about-title" @focusin="reveal">
    <div class="about-grid">
      <!-- Identity, framed by an orbit that branches toward the story. -->
      <div class="identity rv" style="--d: 0">
        <div class="frame">
          <div class="frame-art" aria-hidden="true">
            <!-- Two orbits turning in opposite directions, each its own element so the compositor turns it
                 without repainting. Each ring's colour shifts around its loop (a gradient that turns with it). -->
            <svg class="rings orbit-outer anim" viewBox="0 0 300 300">
              <defs>
                <linearGradient id="about-orbit-a" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" style="stop-color: var(--glow-trunk); stop-opacity: 0.75" />
                  <stop offset="0.55" style="stop-color: var(--glow-branch); stop-opacity: 0.32" />
                  <stop offset="1" style="stop-color: var(--glow-trunk); stop-opacity: 0.55" />
                </linearGradient>
              </defs>
              <circle class="ring" cx="150" cy="150" r="140" />
              <circle class="dot cyan" cx="150" cy="10" r="3.5" />
              <circle class="dot green" cx="18.4" cy="102.1" r="2.6" />
            </svg>
            <svg class="rings orbit-inner anim" viewBox="0 0 300 300">
              <defs>
                <linearGradient id="about-orbit-b" x1="1" y1="0" x2="0" y2="1">
                  <stop offset="0" style="stop-color: var(--glow-spark); stop-opacity: 0.55" />
                  <stop offset="0.5" style="stop-color: var(--glow-pale); stop-opacity: 0.24" />
                  <stop offset="1" style="stop-color: var(--glow-spark); stop-opacity: 0.4" />
                </linearGradient>
              </defs>
              <circle class="ring dashed" cx="150" cy="150" r="114" />
              <circle class="dot spark" cx="237.3" cy="223.3" r="3" />
            </svg>
          </div>
          <span class="tree-port" data-port="about-identity" aria-hidden="true"></span>
          <div class="avatar">
            <img v-if="profile.portrait" :src="profile.portrait" :alt="`Portrait of ${profile.name}`" />
            <span v-else class="monogram" role="img" :aria-label="`Monogram for ${profile.name}`">{{ profile.monogram }}</span>
          </div>
        </div>
        <p class="id-name">{{ profile.name }}</p>
        <p class="id-title">{{ profile.title }}</p>
      </div>

      <!-- The page trunk runs through this lane; branches reach the portrait and the story. -->
      <div class="lane" data-lane="about" aria-hidden="true"></div>

      <div class="story">
        <p class="eyebrow rv" style="--d: 1">About</p>
        <h2 id="about-title" class="rv" style="--d: 1">
          About {{ profile.name }}<span class="tree-port" data-port="about-story" aria-hidden="true"></span>
        </h2>
        <div class="narrative rv" style="--d: 2">
          <p v-for="(para, i) in profile.about" :key="i">{{ para }}</p>
        </div>
      </div>
    </div>

    <!-- The details (milestones, a story, skills, what I'm exploring, beyond the code) as a deck of 3D slides. -->
    <AboutSlides />
  </section>
</template>

<style scoped>
.about-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.8fr) var(--lane-w) minmax(0, 1.5fr);
  align-items: start;
}

/* The trunk lane spans the full row (the grid aligns items to the top). */
.lane {
  align-self: stretch;
}

/* ---------- identity ---------- */
.identity {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.frame {
  position: relative;
  --port-x: 100%; /* the identity port faces the trunk lane */
  width: min(100%, 330px);
  aspect-ratio: 1;
  display: grid;
  place-items: center;
}
.frame-art {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.rings {
  position: absolute;
  inset: 0;
  overflow: visible;
}
.ring {
  fill: none;
  stroke-width: 1.1;
}
.orbit-outer .ring {
  stroke: url(#about-orbit-a);
}
.orbit-inner .ring {
  stroke: url(#about-orbit-b);
}
.dashed {
  stroke-dasharray: 2 7;
}
/* Constant motion: linear, slow, opposite directions so they read as two orbits rather than one spinner. */
.orbit-outer,
.orbit-inner {
  will-change: transform;
}
.orbit-outer {
  animation: spin 80s linear infinite;
}
.orbit-inner {
  animation: spin 56s linear infinite reverse;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.dot.cyan {
  fill: var(--glow-trunk);
}
.dot.green {
  fill: var(--glow-branch);
}
.dot.spark {
  fill: var(--glow-spark);
}
.avatar {
  position: relative;
  width: 64%;
  aspect-ratio: 1;
  padding: 6px;
  border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
  border-radius: 50%;
  background: var(--surface);
  box-shadow: 0 0 32px -16px color-mix(in srgb, var(--glow-trunk) 50%, transparent);
}
.avatar img,
.monogram {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}
.monogram {
  background: var(--surface-2);
  color: var(--accent);
  font: 700 clamp(62px, 7.8vw, 86px) / 1 var(--font-head);
  letter-spacing: -0.04em;
}
.id-name {
  margin: 18px 0 0;
  font: 600 22px/1.2 var(--font-head);
}
.id-title {
  margin: 6px 0 0;
  color: var(--ink-2);
  font-size: 14.5px;
}

/* ---------- story ---------- */
.story h2 {
  position: relative;
  margin-bottom: 26px;
}
/* Branch ports: identity on the frame edge facing the lane, story just left of the heading. */
.frame > .tree-port {
  left: var(--port-x);
  top: 50%;
}
.story h2 > .tree-port {
  left: -22px;
  top: 50%;
}
.narrative {
  max-width: 62ch;
}
.narrative p {
  margin: 0 0 16px;
  color: var(--ink);
  font-size: clamp(17px, 1.4vw, 19px);
  line-height: 1.75;
}
.narrative p + p {
  color: var(--ink-2);
}
@media (max-width: 860px) {
  .about-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .frame {
    width: min(76%, 270px);
  }
  .lane {
    display: none;
  }
  .about-grid {
    row-gap: 40px;
    padding-left: var(--spine-inset);
  }
  .frame {
    --port-x: 0%;
  }
}
</style>
