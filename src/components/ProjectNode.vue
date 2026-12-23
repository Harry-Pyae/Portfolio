<script setup>
import ProjectArt from './ProjectArt.vue'

defineProps({
  project: { type: Object, required: true },
  idPrefix: { type: String, required: true }, // keeps description ids unique when a project appears twice
  port: { type: String, default: 'none' }, // side of the branch connection point: 'left' | 'right' | 'none'
  lit: { type: Boolean, default: false }, // highlighted from outside (carousel hover / keyboard focus)
  cover: { type: Boolean, default: false }, // the project's screenshot across the top (public/projects/<id>/cover.webp)
  label: { type: String, default: '' }, // optional short category line (hero cards)
})
defineEmits(['open'])
</script>

<!-- Compact project card: the whole card is one button. Details live in the project view. -->
<template>
  <button
    type="button"
    class="node"
    :class="[`port-${port}`, { lit, flagship: project.flagship, covered: cover && project.image }]"
    :aria-label="`Open ${project.title} project`"
    :aria-describedby="`${idPrefix}-${project.id}-desc`"
    @click="$emit('open')"
  >
    <img v-if="cover && project.image" class="cover" :src="`/projects/${project.id}/cover.webp`" alt="" width="640" height="400" loading="lazy" decoding="async" />
    <!-- the symbol stands in for a picture; beside one it would only narrow the text -->
    <ProjectArt v-else :project="project" glyph class="sym" />
    <span class="body">
      <span class="title">{{ project.title }}<span v-if="project.flagship" class="flag">Flagship</span></span>
      <span :id="`${idPrefix}-${project.id}-desc`" class="desc">{{ project.tagline }}</span>
      <span v-if="label" class="label">{{ label }}</span>
    </span>
    <svg class="arrow" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M6.5 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
    <span class="port" :data-side="port" aria-hidden="true"></span>
    <slot />
  </button>
</template>

<style scoped>
.node {
  --port-y: 26px;
  position: relative;
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr);
  column-gap: 12px;
  align-items: start;
  width: 100%;
  padding: var(--py, 13px) var(--px, 14px) 14px;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-card);
  background: color-mix(in srgb, var(--surface) 97%, transparent); /* strands behind never show through text */
  box-shadow: 0 10px 24px -18px rgba(0, 0, 0, 0.9);
  color: var(--ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    transform 0.3s var(--ease),
    border-color 0.3s var(--ease);
}
/* a press settles the card slightly: the click was heard (quick in, eased back out on release) */
.node:active {
  transform: scale(calc(var(--node-zoom, 1) * 0.985));
  transition-duration: 0.12s;
}
/* Lift shadow is pre-rendered; only opacity changes. No glow: the border and the branch carry the state. */
.node::before {
  content: '';
  position: absolute;
  inset: -1px;
  border-radius: inherit;
  box-shadow: 0 18px 36px -18px rgba(0, 0, 0, 0.95);
  opacity: 0;
  transition: opacity 0.3s var(--ease);
  pointer-events: none;
}
/* Lit (hover, keyboard focus, or its project lit elsewhere): the border brightens with its branch.
   Text stays still; only the hero carousel zooms its cards (it sets --node-zoom). */
.node.lit,
.node:focus-visible {
  transform: scale(var(--node-zoom, 1));
  border-color: color-mix(in srgb, var(--accent) 60%, transparent);
}
.node.lit::before,
.node:focus-visible::before {
  opacity: 1;
}
@media (hover: hover) {
  .node:hover {
    transform: scale(var(--node-zoom, 1));
    border-color: color-mix(in srgb, var(--accent) 60%, transparent);
  }
  .node:hover::before {
    opacity: 1;
  }
}
/* Zoom from the connection point, so a lit card never pulls away from its branch. */
.port-left {
  transform-origin: 0 var(--port-y);
}
.port-right {
  transform-origin: 100% var(--port-y);
}
.node:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 4px;
}

/* the screenshot fills the card's top edge to edge; the text keeps its place below it */
.cover {
  grid-column: 1 / -1;
  display: block;
  width: calc(100% + 2 * var(--px, 14px));
  height: var(--cover-h, auto);
  margin: calc(-1 * var(--py, 13px)) calc(-1 * var(--px, 14px)) 12px;
  aspect-ratio: 16 / 9;
  border-bottom: 1px solid var(--line-strong);
  border-radius: calc(var(--r-card) - 1px) calc(var(--r-card) - 1px) 0 0;
  background: var(--surface-2);
  object-fit: cover;
  object-position: top;
  filter: brightness(0.84); /* white screens don't glare out of the night; the lit card's shows in full */
  transition: filter 0.25s ease;
}
.flagship .cover {
  object-position: 0 26%; /* past its toolbar, to its headline */
}
.node.lit .cover,
.node:focus-visible .cover {
  filter: none;
}
@media (hover: hover) {
  .node:hover .cover {
    filter: none;
  }
}
.covered {
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
}
.covered .arrow {
  top: auto;
  grid-area: 2 / 1;
  position: relative;
  right: -2px;
  margin-top: 2px;
  justify-self: end;
}
.covered .body {
  grid-area: 2 / 1;
}
.sym {
  width: 32px;
  height: 32px;
  margin-top: 1px;
}
.node.lit .sym,
.node:focus-visible .sym {
  color: var(--ink);
}
@media (hover: hover) {
  .node:hover .sym {
    color: var(--ink);
  }
}
.body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.title {
  padding-right: 22px; /* room for the corner arrow */
  font: 600 16.5px/1.25 var(--font-head);
  letter-spacing: -0.01em;
}
.desc {
  color: var(--ink-2);
  font-size: 14px;
  line-height: 1.5;
}
/* category / status: a small telemetry readout with a status mark */
.label {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 4px;
  color: var(--ink-3);
  font: 500 12px/1.3 var(--font-mono);
}
.label::before {
  content: '';
  flex: none;
  width: 5px;
  height: 5px;
  border-radius: 1px;
  background: var(--accent-muted);
}
.arrow {
  position: absolute;
  top: 15px;
  right: 12px;
  color: var(--ink-3);
  transition:
    color 0.3s var(--ease),
    transform 0.3s var(--ease);
}
.node.lit .arrow,
.node:focus-visible .arrow {
  color: var(--accent);
  transform: translateX(2px);
}
@media (hover: hover) {
  .node:hover .arrow {
    color: var(--accent);
    transform: translateX(2px);
  }
}
/* The flagship: a slightly warmer edge at rest and a small label on its title line (no extra height,
   so the branches measured to the card stay where they are). */
.node.flagship {
  border-color: color-mix(in srgb, var(--accent) 34%, var(--line-strong));
}
.flag {
  display: inline-block;
  margin-left: 8px;
  padding: 2px 6px;
  border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent);
  border-radius: 4px;
  color: var(--accent);
  font: 500 10.5px/1.2 var(--font-mono);
  letter-spacing: 0.02em;
  vertical-align: 2px;
}

/* Branch connection point. Centred on the card edge via translate, so offsetLeft/Top is its centre. */
.port {
  position: absolute;
  top: var(--port-y);
  width: 9px;
  height: 9px;
  border: 1.5px solid color-mix(in srgb, var(--accent-muted) 80%, transparent);
  border-radius: 50%;
  background: var(--surface);
  transform: translate(-50%, -50%);
  transition:
    background-color 0.3s var(--ease),
    border-color 0.3s var(--ease),
    box-shadow 0.3s var(--ease);
  pointer-events: none;
}
.port[data-side='none'] {
  left: 0;
  visibility: hidden; /* keeps its layout box, so its position can still be measured */
}
.port[data-side='left'] {
  left: 0;
}
.port[data-side='right'] {
  left: 100%;
}
.node.lit .port,
.node:focus-visible .port {
  border-color: var(--glow-pale);
  background: var(--glow-spark); /* lit connection point: an amber knot */
  box-shadow: 0 0 8px 1px color-mix(in srgb, var(--glow-spark) 50%, transparent);
}
@media (hover: hover) {
  .node:hover .port {
    border-color: var(--glow-pale);
    background: var(--glow-spark);
    box-shadow: 0 0 8px 1px color-mix(in srgb, var(--glow-spark) 50%, transparent);
  }
}
</style>
