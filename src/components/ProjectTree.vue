<script setup>
import { projects, categories } from '../content/projects.js'
import { showProject } from '../state.js'
import { litProject, pulseIn, lightOn, lightOff, focusLight, blurLight } from '../tree.js'
import Tree3D from './Tree3D.vue'
import ProjectNode from './ProjectNode.vue'

// Projects as a 3D tree (see Tree3D): each project group is a branch, its cards fanned round the trunk.
const groups = categories
  .filter((c) => !c.section)
  .map((c) => ({
    name: c.name,
    cls: { lead: c.lead, quiet: c.quiet },
    items: projects.filter((p) => p.category === c.name).map((p) => ({ id: p.id, w: 264, p })),
    short: c.name.replace(' projects', ''), // tab text; the full name stays the accessible label
  }))
  .filter((g) => g.items.length)
</script>

<template>
  <section id="projects" class="tree3d" aria-labelledby="projects-title">
    <Tree3D :groups="groups" :lit="[litProject, pulseIn]">
      <template #head>
        <div class="section-head hud-head">
          <p class="eyebrow">Work</p>
          <h2 id="projects-title">Projects</h2>
        </div>
      </template>
      <template #card="{ item, group, port }">
        <div
          class="pcard"
          :class="group.cls"
          @pointerenter="lightOn($event, item.id)"
          @pointerleave="lightOff(item.id)"
          @focusin="focusLight($event, item.id)"
          @focusout="blurLight"
        >
          <ProjectNode :project="item.p" id-prefix="tree" :port="port" :lit="litProject === item.id" @open="showProject(item.p)" />
        </div>
      </template>
    </Tree3D>
  </section>
</template>

<style scoped>
.tree3d {
  position: relative;
  /* room for the page trunk to swing from the hero's tree onto the scene's axis before it crossfades */
  margin-top: clamp(170px, 22vw, 320px);
}
.lead :deep(.node) {
  border-color: color-mix(in srgb, var(--accent) 22%, var(--line-strong));
}
.lead :deep(.title) {
  font-size: 17px;
}
.quiet :deep(.desc) {
  font-size: 13.5px;
}
</style>
