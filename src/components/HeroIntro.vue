<script setup>
import { profile } from '../content/profile.js'
</script>

<template>
  <div class="intro">
    <div class="top">
    <div class="portrait">
      <img v-if="profile.portrait" :src="profile.portrait" :alt="`Portrait of ${profile.name}`" width="148" height="148" />
      <span v-else class="placeholder" role="img" :aria-label="`Portrait placeholder for ${profile.name}`">
        {{ profile.monogram }}
      </span>
    </div>
      <!-- beside the photo: what I am open to, and the film -->
      <div class="aside">
      <a v-if="profile.availability" class="avail" href="#contact">{{ profile.availability }}</a>
      <!-- the film of this portfolio (YouTube): styled like the site's other text links -->
      <a v-if="profile.film" class="film" :href="profile.film.href" target="_blank" rel="noopener">
        <span class="film-label">{{ profile.film.label }}</span><svg class="ext" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M5 11L11 5M6 5h5v5" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" /></svg><span class="sr-only">: a 1-minute video on YouTube (opens in a new tab)</span>
      </a>
      </div>
    </div>
    <h1 id="hero-name" class="name">{{ profile.name }}</h1>
    <p class="title">{{ profile.title }}</p>
    <p class="lede">{{ profile.intro }}</p>
    <ul class="stack" aria-label="Core stack">
      <li v-for="s in profile.focusStack" :key="s">{{ s }}</li>
    </ul>
    <div class="actions">
      <a class="btn btn--primary" href="#projects">
        Explore Projects
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
          <path d="M10 4v12m0 0l-5-5m5 5l5-5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" />
        </svg>
      </a>
      <!-- one tap saves the file: no form, no viewer page -->
      <a v-if="profile.cv" class="btn cv" :href="profile.cv" download>
        Download CV
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
          <path d="M10 3v9.5m0 0l-4-4m4 4l4-4M4 16.5h12" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <span class="sr-only">(PDF)</span>
      </a>
      <a class="btn" href="#contact">Get in Touch</a>
    </div>
  </div>
</template>

<style scoped>
.intro {
  position: relative;
  z-index: 1;
  min-width: 0;
  padding: clamp(24px, 4vh, 48px) 0;
}
.top {
  display: flex;
  align-items: center;
  gap: 22px;
  margin-bottom: 32px;
}
/* beside the photo, wrapping its text there rather than dropping below it */
.aside {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
  padding-left: 18px; /* the mark hangs here, so both lines of text start on one edge */
}
/* availability: a link to Contact, with the site's one small gold mark. No underline: on a phone it takes
   two lines, balanced so no word is left alone */
.avail {
  position: relative;
  padding: 12px 0; /* tap height */
  color: var(--ink);
  font: 500 15px/1.4 var(--font-body);
  text-decoration: none;
  text-wrap: balance;
  transition: color 0.2s ease;
}
.avail::before {
  content: '';
  position: absolute;
  top: calc(12px + 0.7em - 4px); /* the middle of the first line */
  left: -18px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent);
}
@media (hover: hover) and (pointer: fine) {
  .avail:hover {
    color: var(--accent);
  }
}
.portrait {
  width: 160px;
  height: 160px;
  flex: none;
  padding: 4px;
  border: 1px solid var(--line-strong);
  border-radius: 50%;
  background: var(--surface);
  /* Restrained rim light: one thin amber edge, no washes. */
  box-shadow: -3px -3px 0 -1px color-mix(in srgb, var(--accent) 50%, transparent);
}
.portrait img,
.placeholder {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}
.placeholder {
  background: var(--surface-2);
  color: var(--accent);
  font: 700 60px/1 var(--font-head);
}
.name {
  color: var(--ink);
  /* sized so the full three-word name stays on one line in the hero column at every width */
  font: 700 clamp(40px, 4.9vw, 68px) / 1.05 var(--font-head);
  letter-spacing: -0.045em;
}
.title {
  margin: 20px 0 0;
  color: var(--ink);
  font: 500 clamp(17px, 1.5vw, 20px) / 1.4 var(--font-head);
  letter-spacing: -0.005em;
}
.lede {
  max-width: 46ch;
  margin: 20px 0 0;
  color: var(--ink-2);
  font-size: clamp(16px, 1.3vw, 18px);
  line-height: 1.7;
}
.stack {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  margin: 26px 0 0;
  padding: 0;
  list-style: none;
  color: var(--ink-2);
  font: 500 14px/1.2 var(--font-body);
}
.stack li::before {
  content: '';
  display: inline-block;
  width: 5px;
  height: 5px;
  margin-right: 8px;
  border-radius: 1px;
  background: var(--accent);
  vertical-align: 2px;
}
/* No button chrome, the same quiet underline as the site's other text links. */
.film {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px; /* tap height; no side padding, so it fits beside the buttons at 1280 */
  color: var(--ink-2);
  font: 500 15px/1 var(--font-body);
  text-decoration: none;
  transition:
    color 0.2s ease,
    transform 0.16s cubic-bezier(0.23, 1, 0.32, 1);
}
.film svg {
  flex: none;
  color: var(--accent);
}
/* it leaves the site: the same small arrow as the project view's external links, in the hero's gold */
.film .ext {
  margin-left: -2px;
}
.film-label {
  text-decoration: underline;
  text-decoration-color: color-mix(in srgb, var(--ink-3) 45%, transparent);
  text-underline-offset: 5px;
  transition: text-decoration-color 0.2s ease;
}
@media (hover: hover) and (pointer: fine) {
  .film:hover {
    color: var(--ink);
  }
  .film:hover .film-label {
    text-decoration-color: var(--accent);
  }
}
.film:focus-visible {
  color: var(--ink);
}
.film:active {
  transform: scale(0.97);
}
.cv {
  color: var(--ink);
}
.cv svg {
  color: var(--accent);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-top: 36px;
}
@media (max-width: 860px) {
  .portrait {
    width: 124px;
    height: 124px;
  }
  .top {
    margin-bottom: 24px;
  }
  .placeholder {
    font-size: 46px;
  }
}
/* phones: the main action across the top, the other two sharing the row under it */
@media (max-width: 480px) {
  .actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .actions .btn {
    justify-content: center;
    padding-inline: 0;
  }
  .btn--primary {
    grid-column: 1 / -1;
  }
}
/* short desktop windows (a laptop at 150% scaling): the buttons stay on the first screen */
@media (min-width: 861px) and (max-height: 720px) {
  .intro {
    padding: 12px 0;
  }
  .portrait {
    width: 148px;
    height: 148px;
  }
  .placeholder {
    font-size: 54px;
  }
  .top {
    margin-bottom: 14px;
  }
  .name {
    font-size: clamp(40px, 4.4vw, 58px);
  }
  .title {
    margin-top: 10px;
  }
  .lede {
    max-width: 54ch;
    margin-top: 10px;
    font-size: 16px;
    line-height: 1.55;
  }
  .stack {
    margin-top: 14px;
  }
  .actions {
    gap: 8px;
    margin-top: 18px;
  }
  .actions .btn {
    gap: 7px;
    padding-inline: 13px; /* the three stay on one row */
    font-size: 14.5px;
    white-space: nowrap;
  }
}
</style>
