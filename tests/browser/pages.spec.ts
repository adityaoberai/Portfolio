import { test, expect } from '@playwright/test';

const deepPages: [string, string, string][] = [
	['/work', 'The work, by theme.', 'Work'],
	['/projects', "Things I've built.", 'Projects'],
	['/speaking', 'Talks, stages, and the occasional microphone.', 'Speaking'],
	['/writing', 'Writing things down.', 'Writing'],
	['/community', 'Bringing people together.', 'Community'],
	['/photography', 'Hallways, cities, people mid-laugh.', 'Photography'],
	['/collection', 'Blastoise gets the top shelf.', 'Pokémon'],
	['/about', 'Making complicated things make sense.', 'About'],
	['/contact', 'Say hello.', 'Contact']
];

test('every deep page is readable, marked in the nav, and never loads the scene', async ({
	page
}) => {
	const scripts: string[] = [];
	page.on('response', async (response) => {
		if (response.request().resourceType() === 'script')
			scripts.push(await response.text().catch(() => '')); // A later navigation can discard a response body.
	});
	for (const [path, heading, label] of deepPages) {
		const response = await page.goto(path);
		expect(response?.status(), path).toBe(200);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
		await expect(
			page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: label })
		).toHaveAttribute('aria-current', 'page');
		await expect(page.getByRole('navigation', { name: 'Explore another way' })).toBeVisible();
	}
	await page.waitForLoadState('networkidle');
	expect(scripts.some((script) => script.includes('WebGLRenderer'))).toBe(false);
});

test('deep pages fit a phone without sideways scrolling', async ({ browser }) => {
	const context = await browser.newContext({ viewport: { width: 360, height: 780 } });
	const page = await context.newPage();
	for (const [path] of deepPages) {
		await page.goto(path);
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - window.innerWidth
		);
		expect(overflow, path).toBeLessThanOrEqual(0);
	}
	await context.close();
});

test('artifact anchors exist where the room and Index link to them', async ({ page }) => {
	for (const [path, id] of [
		['/work', 'developer-relations'],
		['/projects', 'relief-atl'],
		['/community', 'writers-room'],
		['/speaking', 'podcasts']
	]) {
		await page.goto(`${path}#${id}`);
		await expect(page.locator(`#${id}`)).toBeVisible();
	}
});

test('"In the room" links open the matching station in World', async ({ browser }) => {
	const context = await browser.newContext({ reducedMotion: 'reduce' });
	const page = await context.newPage();
	await page.goto('/speaking');
	// The lanyards are part of the corkboard now, so Speaking links to the board.
	await page.getByRole('link', { name: /In the room: the corkboard/ }).click();
	await expect(page).toHaveURL(/\/world#corkboard$/);
	await expect(page.getByRole('heading', { name: 'Lanyards from the road' })).toBeVisible();
	await context.close();
});

test('short links redirect with real status codes', async ({ request }) => {
	for (const [path, status, location] of [
		['/pic', 301, '/aditya.jpg'],
		['/resume', 302, '/resume.pdf'],
		['/resume/', 302, '/resume.pdf'],
		['/resume/docx', 302, '/resume.docx'],
		['/cv', 302, '/resume.pdf'],
		['/CV', 302, '/resume.pdf'],
		['/meet', 302, 'https://meet.google.com/'],
		['/email', 302, '/contact'],
		['/linkedin', 302, 'https://www.linkedin.com/in/adityaoberai1/'],
		['/github', 302, 'https://github.com/adityaoberai'],
		['/twitter', 302, 'https://x.com/adityaoberai'],
		['/newsletter', 302, 'https://oberai.blog'],
		['/talks', 302, '/speaking'],
		['/blog', 302, '/writing']
	] as const) {
		const response = await request.get(path, { maxRedirects: 0 });
		expect(response.status(), path).toBe(status);
		expect(response.headers()['location'], path).toContain(location);
	}
	// Unlisted paths are still real 404s, not redirects.
	for (const path of ['/cvs', '/resume/pdf', '/constructor'])
		expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
});
