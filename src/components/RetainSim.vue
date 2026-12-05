<script setup>
import { ref, computed } from 'vue'
import sim from '../content/retainiq-sim.json'

// RetainIQ's campaign simulator, inside its case study: move the budget and the success rate and the three
// targeting strategies re-run. The numbers were precomputed with the project's own simulator (web/sim.js)
// over a grid of the two assumptions, so only aggregate results are published, never customer data.
const STRATS = [
  ['Random', 'Random'],
  ['Risk-based', 'Riskiest first'],
  ['RetainIQ', 'RetainIQ'],
]
const bi = ref(sim.budgets.indexOf(60000)) // the project's base case: 60k, 10%
const ri = ref(sim.rates.indexOf(0.1))
const k = (n) => (n >= 1000 ? `${Math.round(n / 1000)}k` : `${n}`)
const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('en-US')}`

// bars share one scale per setting: the biggest swing, gain or loss, fills its half of the track
const scale = computed(() => Math.max(1, ...STRATS.map(([s]) => Math.abs(sim.grid[s][ri.value][bi.value][0]))))
const rows = computed(() =>
  STRATS.map(([id, name]) => {
    const [net, spend] = sim.grid[id][ri.value][bi.value]
    return { id, name, net, spend, x: net / scale.value }
  }),
)
const best = computed(() => rows.value.reduce((a, b) => (b.net > a.net ? b : a)))
const ours = computed(() => rows.value[2])
</script>

<template>
  <section class="sim" aria-labelledby="sim-title">
    <p class="sim-eyebrow">Try the decision</p>
    <h3 id="sim-title" class="sim-title">Same budget, three ways to spend it</h3>

    <div class="controls">
      <label>
        <span class="lab">Campaign budget <output>{{ k(sim.budgets[bi]) }}</output></span>
        <input v-model.number="bi" type="range" min="0" :max="sim.budgets.length - 1" step="1" :aria-valuetext="k(sim.budgets[bi])" />
      </label>
      <label>
        <span class="lab">Offer success rate <output>{{ Math.round(sim.rates[ri] * 100) }}%</output></span>
        <input v-model.number="ri" type="range" min="0" :max="sim.rates.length - 1" step="1" :aria-valuetext="`${Math.round(sim.rates[ri] * 100)}%`" />
      </label>
    </div>

    <ul class="bars" aria-live="polite">
      <li v-for="r in rows" :key="r.id" :class="{ ours: r.id === 'RetainIQ' }">
        <span class="name">{{ r.name }}</span>
        <span class="track" aria-hidden="true">
          <span class="bar" :class="r.net < 0 ? 'loss' : 'gain'" :style="{ transform: `scaleX(${r.x.toFixed(4)})` }"></span>
        </span>
        <span class="val" :class="r.net < 0 ? 'loss' : 'gain'">{{ signed(r.net) }}</span>
      </li>
    </ul>
    <p class="axis" aria-hidden="true"><span>loss</span><span>profit</span></p>

    <p class="verdict">
      <template v-if="best.id === 'RetainIQ' && ours.spend < sim.budgets[bi] * 0.99">
        RetainIQ spends {{ ours.spend.toLocaleString('en-US') }} of {{ sim.budgets[bi].toLocaleString('en-US') }}: it stops when another call
        would cost more than it is expected to save.
      </template>
      <template v-else-if="best.id === 'RetainIQ'">RetainIQ spends the whole budget on the customers most worth a call.</template>
      <template v-else>At these settings {{ best.name.toLowerCase() }} comes out ahead.</template>
    </p>
    <p class="note">
      Net benefit per campaign for 100,000 customers, replayed on the held-out test set in groups of 20 customers, so within a few hundred of
      the notebook’s exact figures (+5,610 and −23,886 at 60k and 10%). Other assumptions at the base case: {{ sim.cost }} per contact,
      {{ sim.margin * 100 }}% margin, {{ sim.months }} months kept, {{ sim.pi * 100 }}% real churn. A simulation, not a measured effect.
    </p>
  </section>
</template>

<style scoped>
.sim {
  --gain: var(--glow-trunk);
  --loss: #e07a5f;
  margin: 0 clamp(20px, 4vw, 40px) 26px;
  padding: 18px 20px 20px;
  border: 1px solid color-mix(in srgb, var(--glow-trunk) 35%, var(--line-strong));
  border-radius: var(--r-card);
  background: color-mix(in srgb, var(--glow-trunk) 4%, var(--surface-2));
}
.sim-eyebrow {
  margin: 0 0 4px;
  color: var(--glow-trunk);
  font: 500 12.5px/1.4 var(--font-mono);
}
.sim-title {
  margin: 0 0 14px;
  font-size: 18px;
}
.controls {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 12px 24px;
  margin-bottom: 18px;
}
.lab {
  display: flex;
  justify-content: space-between;
  color: var(--ink-2);
  font-size: 14px;
}
output {
  color: var(--ink);
  font: 600 14px/1.4 var(--font-mono);
}
input[type='range'] {
  width: 100%;
  margin: 6px 0 0;
  accent-color: var(--glow-trunk);
  cursor: pointer;
}
.bars {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.bars li {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr) 76px;
  align-items: center;
  gap: 12px;
  font-size: 14px;
}
.name {
  color: var(--ink-2);
}
.ours .name {
  color: var(--ink);
  font-weight: 600;
}
/* one bar per strategy, diverging from a zero line in the middle: a loss is the same bar mirrored left */
.track {
  position: relative;
  height: 22px;
}
.track::before {
  content: '';
  position: absolute;
  top: -4px;
  bottom: -4px;
  left: 50%;
  width: 1px;
  background: var(--line-strong);
}
.bar {
  position: absolute;
  top: 3px;
  bottom: 3px;
  left: 50%;
  width: 50%;
  border-radius: 0 3px 3px 0;
  transform-origin: left center;
  transition: transform 0.22s var(--ease-out);
}
.bar.gain {
  background: color-mix(in srgb, var(--gain) 75%, transparent);
}
.bar.loss {
  background: color-mix(in srgb, var(--loss) 55%, transparent);
}
.val {
  font: 600 14px/1 var(--font-mono);
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.val.gain {
  color: var(--gain);
}
.val.loss {
  color: var(--loss);
}
.axis {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr) minmax(0, 1fr) 76px;
  gap: 0 12px;
  margin: 6px 0 0;
  color: var(--ink-3);
  font: 500 11.5px/1 var(--font-mono);
}
.axis span:first-child {
  grid-column: 2;
}
.axis span:last-child {
  grid-column: 3;
  text-align: right;
}
.verdict {
  margin: 14px 0 0;
  color: var(--ink);
  font-size: 14.5px;
}
.note {
  margin: 8px 0 0;
  color: var(--ink-3);
  font-size: 13px;
  line-height: 1.5;
}
@media (prefers-reduced-motion: reduce) {
  .bar {
    transition: none;
  }
}
</style>
