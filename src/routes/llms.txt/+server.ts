import { llmsIndex } from '#lib/server/llms.ts';

export const prerender = true;

export function GET() {
	return new Response(llmsIndex());
}
