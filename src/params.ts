import { defineParams } from '@sveltejs/kit/params';
// SvelteKit imports this file with Node during the build, so imports need file extensions.
import { findShortLink } from '#lib/data/shortlinks.ts';

export const params = defineParams({
	// Only listed short links reach the redirect route; any other path is still a 404.
	shortlink: (path) => (findShortLink(path) ? path : undefined)
});
