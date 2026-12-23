import { defineAsyncComponent } from 'vue'

// A part that draws with three.js: fetched once the page's text is on screen, so the 3D never holds it up.
const painted = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
export const later = (load, errorComponent) => defineAsyncComponent({ loader: () => painted().then(load), errorComponent, delay: 0 })
