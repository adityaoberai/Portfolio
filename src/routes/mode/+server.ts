import { error } from '@sveltejs/kit';
import { rememberMode } from '#lib/server/mode.ts';

// The welcome saves the visitor's view here so the room it loaded stays on screen.
export const prerender = false;

export async function POST({ cookies, request, url }) {
	const mode = await request.json().catch(() => null);
	if (mode !== 'world' && mode !== 'index') error(400, 'Expected "world" or "index"');
	rememberMode(cookies, url, mode);
	return new Response(null, { status: 204 });
}
