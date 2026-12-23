import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { pages } from './scripts/pages.mjs'

// Served from a domain's root: projects have addresses of their own (/project/<id>).
export default defineConfig({ plugins: [vue(), pages()] })
