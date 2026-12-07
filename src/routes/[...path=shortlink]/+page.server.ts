import { error, redirect } from '@sveltejs/kit';
import { findShortLink } from '#lib/data/shortlinks.ts';

export const trailingSlash = 'ignore';
// Runtime redirect: a prerendered one becomes a 200 meta-refresh page.
export const prerender = false;

export function load({ params }) {
	const link = findShortLink(params.path);
	if (!link) error(404, 'Not found');
	// SvelteKit 3 refuses a redirect to another site unless the entry is marked external.
	redirect(link.permanent ? 301 : 302, link.to, { external: link.external ?? false });
}
