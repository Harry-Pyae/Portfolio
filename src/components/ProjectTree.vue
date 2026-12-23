<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { projects, categories } from '../content/projects.js'
import { showProject, motionOn, prefersReduced } from '../state.js'
import { litProject, lightOn, lightOff, focusLight, blurLight, narrow, grown } from '../tree.js'
import ProjectNode from './ProjectNode.vue'

// Projects grow straight off the page trunk, newest first. Each group is a limb: a glowing growth ring on
// the trunk (TreeGL) with its name and years beside it, then its cards hanging left and right of the trunk.
// The first time a limb scrolls into view its branches grow out to the cards (TreeGL) and the cards open
// from their connection points; TreeTrunk measures the rings and each card's port.
const span = (ys) => {
  const lo = Math.min(...ys)
  const hi = Math.max(...ys)
  return lo === hi ? `${hi}` : `${lo}–${String(hi).slice(2)}`
}
const limbs = categories
  .filter((c) => !c.section)
  .map((c) => {
    const items = projects.filter((p) => p.category === c.name)
    return { name: c.name, cls: { lead: c.lead, quiet: c.quiet }, items, years: items.length ? span(items.map((p) => p.year)) : '' }
  })
  .filter((l) => l.items.length)

const root = ref(null)
const armed = ref(false) // cards wait for their limb to grow (only with motion on, and only once scripts run)
let io
onMounted(() => {
  armed.value = motionOn.value && !prefersReduced.value
  io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        const i = +e.target.dataset.limb
        if (!grown.value.includes(i)) grown.value = [...grown.value, i]
        io.unobserve(e.target)
      }
    },
    { rootMargin: '0px 0px -15% 0px' },
  )
  for (const el of root.value.querySelectorAll('.limb')) io.observe(el)
})
onBeforeUnmount(() => io?.disconnect())
// keyboard users can tab into a limb before it has scrolled far enough to grow
const growNow = (i) => grown.value.includes(i) || (grown.value = [...grown.value, i])
</script>

<template>
  <section ref="root" class="section grove" :class="{ armed }" aria-labelledby="projects-title">
    <span class="trunk-anchor" aria-hidden="true"></span>
    <div class="section-head">
      <p class="eyebrow">Work</p>
      <h2 id="projects-title">Projects</h2>
      <p class="section-lede">Newest growth first. Each ring on the trunk starts a branch of work.</p>
    </div>

    <div
      v-for="(l, li) in limbs"
      :key="l.name"
      class="limb"
      :class="[l.cls, { grown: grown.includes(li) }]"
      :data-limb="li"
      @focusin="growNow(li)"
    >
      <h3 :id="`limb-${li}`" class="ring-label" data-ring>
        <span class="years">{{ l.years }}</span>
        <span class="name">{{ l.name }}</span>
      </h3>
      <ol class="leaves" :aria-labelledby="`limb-${li}`">
        <li
          v-for="(p, k) in l.items"
          :key="p.id"
          class="leaf"
          :class="!narrow && k % 2 === 0 ? 'left' : 'right'"
          :style="{ '--k': k, gridRow: narrow ? null : `${k + 1} / span 2` }"
          :data-project="p.id"
          :data-limb="li"
          :data-k="k"
          @pointerenter="lightOn($event, p.id)"
          @pointerleave="lightOff(p.id)"
          @focusin="focusLight($event, p.id)"
          @focusout="blurLight"
        >
          <ProjectNode
            :project="p"
            cover
            id-prefix="tree"
            :port="!narrow && k % 2 === 0 ? 'right' : 'left'"
            :label="p.status ?? ''"
            :lit="litProject === p.id"
            @open="showProject(p)"
          />
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.grove {
  --gap: 200px; /* the trunk runs down the middle of it */
  --leaf-w: 288px;
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  position: relative;
}
.trunk-anchor {
  position: absolute;
  top: 0;
  left: 50%;
}
.section-head {
  max-width: calc(50% - 60px); /* clear of the trunk */
}

.limb + .limb {
  margin-top: clamp(56px, 7vw, 88px);
}
/* The limb's name sits just right of its growth ring (the ring itself is drawn round the trunk in 3D). */
.ring-label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: fit-content;
  margin: 0 0 22px calc(50% + 62px);
  font: 600 18px/1.25 var(--font-head);
  letter-spacing: -0.01em;
}
.years {
  color: var(--accent);
  font: 500 12.5px/1 var(--font-mono);
  letter-spacing: 0.04em;
}
.quiet .ring-label {
  font-size: 16px;
}

/* Cards alternate either side of the trunk, each half a card lower than the last (a zig-zag). */
.leaves {
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--gap) minmax(0, 1fr);
  row-gap: 18px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.leaf {
  width: min(var(--leaf-w), 100%);
}
.leaf.left {
  grid-column: 1;
  justify-self: end;
  transform-origin: right 26px; /* opens from its connection point, so the branch never detaches */
}
.leaf.right {
  grid-column: 3;
  justify-self: start;
  transform-origin: left 26px;
}
.lead :deep(.node) {
  border-color: color-mix(in srgb, var(--accent) 22%, var(--line-strong));
}
.quiet :deep(.desc) {
  font-size: 13.5px;
}

/* Growing in, once: the ring's name, then each card as its branch reaches it. */
.armed .ring-label,
.armed .leaf {
  opacity: 0;
}
.armed .ring-label {
  transform: translateX(-10px);
}
.armed .leaf {
  transform: scale(0.94);
}
.armed .grown .ring-label,
.armed .grown .leaf {
  opacity: 1;
  transform: none;
  transition:
    opacity 0.5s var(--ease-out),
    transform 0.6s var(--ease-out);
}
.armed .grown .leaf {
  transition-delay: calc(0.42s + var(--k) * 110ms);
}

@media (max-width: 860px) {
  .trunk-anchor {
    left: 28px; /* the side spine */
  }
  .section-head {
    max-width: none;
    padding-left: var(--spine-inset);
  }
  .ring-label {
    margin: 0 0 16px 48px;
  }
  .leaves {
    display: flex;
    flex-direction: column;
    gap: 16px;
    margin-left: 72px;
  }
  .leaf,
  .leaf.right {
    width: auto;
    max-width: 320px;
    transform-origin: left 26px;
  }
}
</style>
