import type { ParamMatcher } from '@sveltejs/kit';
import { findShortLink } from '$lib/data/shortlinks';

// Only listed short links reach the redirect route; any other path is still a 404.
export const match: ParamMatcher = (path) => findShortLink(path) !== undefined;
