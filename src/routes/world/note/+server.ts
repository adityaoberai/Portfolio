import type { RequestHandler } from './$types';
import { appwriteEndpoint, appwriteProject } from '#lib/appwrite-config.ts';

export const prerender = false;

// The Portfolio contact table grants visitors create permission only.
// Never forward visitor sessions, database responses or row IDs to the other side.
const rows = `${appwriteEndpoint}/tablesdb/contact/tables/notes/rows`;
function reply(status: number) {
	return new Response(null, { status, headers: { 'cache-control': 'no-store' } });
}

export const POST: RequestHandler = async ({ request, url }) => {
	const origin = request.headers.get('origin');
	if (origin && origin !== url.origin) return reply(403);
	if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json')
		return reply(415);
	if (Number(request.headers.get('content-length')) > 16384) return reply(413);

	const body = await request.json().catch(() => null);
	if (
		!body ||
		typeof body.message !== 'string' ||
		(body.name !== undefined && typeof body.name !== 'string') ||
		(body.email !== undefined && typeof body.email !== 'string')
	)
		return reply(400);
	const message = body.message.trim();
	const name = body.name?.trim();
	const email = body.email?.trim();
	if (
		!message ||
		message.length > 2000 ||
		name?.length > 100 ||
		email?.length > 254 ||
		(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
	)
		return reply(400);

	try {
		const result = await fetch(rows, {
			method: 'POST',
			redirect: 'error',
			signal: AbortSignal.timeout(15000),
			headers: { 'content-type': 'application/json', 'X-Appwrite-Project': appwriteProject },
			body: JSON.stringify({
				rowId: 'unique()',
				permissions: [],
				data: { message, name: name || undefined, email: email || undefined }
			})
		});
		await result.body?.cancel();
		if (result.status === 201) return reply(204);
		if (result.status === 400 || result.status === 429) return reply(result.status);
	} catch {
		// Do not log the note or the upstream response.
	}
	return reply(503);
};
