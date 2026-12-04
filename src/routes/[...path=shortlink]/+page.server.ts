import { error, redirect } from '@sveltejs/kit';
import { findShortLink } from '$lib/data/shortlinks';

export const trailingSlash = 'ignore';
// Runtime redirect: a prerendered one becomes a 200 meta-refresh page.
export const prerender = false;

export function load({ params }) {
	const link = findShortLink(params.path);
	if (!link) error(404, 'Not found');
	redirect(link.permanent ? 301 : 302, link.to);
}
