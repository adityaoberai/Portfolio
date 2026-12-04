import { error, redirect } from '@sveltejs/kit';
import { findShortLink } from '#lib/data/shortlinks.ts';

export const trailingSlash = 'ignore';
// Runtime redirect: a prerendered one becomes a 200 meta-refresh page.
export const prerender = false;

export function load({ params }) {
	const link = findShortLink(params.path);
	if (!link) error(404, 'Not found');
	// The table's profile and meeting links are external; SvelteKit 3 needs that stated.
	redirect(link.permanent ? 301 : 302, link.to, { external: true });
}
