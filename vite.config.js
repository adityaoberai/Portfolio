import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			// Node runtime: `/` is rendered per request from the mode cookie (see docs/room.md).
			adapter: adapter(),
			paths: {
				// Absolute asset URLs so the prerendered 404.html works from any URL depth
				relative: false
			}
		})
	],
	build: {
		// The room's Three.js chunk (~545 KB raw, ~137 KB gzip) is lazy-loaded by World only;
		// its budget is tracked in docs/room.md, so Vite's generic 500 KB warning is noise.
		chunkSizeWarningLimit: 600
	}
});
