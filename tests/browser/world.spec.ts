import { test, expect, type Page, type Route } from '@playwright/test';
import { Vector3 } from 'three';
import {
	CAMERA_OFFSET,
	PORTRAIT_CAMERA_OFFSET,
	STATIONS,
	shelfRowHit,
	WALL_PRINTS,
	CURIOSITIES,
	GAME_TABLE,
	type Vec3
} from '../../src/lib/world/layout';
import { stubSoundCloud, soundcloudCalls, soundcloudPlayback } from './helpers/soundcloud';

// Keep the failure screenshot and DOM trace. Recording every WebGL frame
// during walks and record playback can stall input on software renderers.
test.use({ trace: { mode: 'retain-on-failure', screenshots: false } });

type Anchor = { x: number; y: number };
const anchor = (page: Page, id: string) =>
	page.evaluate(
		(key) =>
			(window as unknown as { __room: { anchor: (id: string) => Anchor } }).__room.anchor(key),
		id
	);
const floor = (page: Page, x: number, z: number) =>
	page.evaluate(
		([px, pz]) =>
			(window as unknown as { __room: { project: (p: number[]) => Anchor } }).__room.project([
				px,
				0,
				pz
			]),
		[x, z]
	);

// Waits until the renderer has stopped drawing (movement and camera easing finished).
async function settle(page: Page) {
	const canvas = page.locator('canvas');
	let previous = '';
	for (let i = 0; i < 40; i++) {
		const frames = (await canvas.getAttribute('data-frames')) ?? '';
		if (frames === previous) return;
		previous = frames;
		await page.waitForTimeout(150);
	}
	throw new Error('room never settled');
}

// Every station is listed in the floating "In the room" menu.
async function openMenu(page: Page) {
	await page.getByRole('button', { name: 'Room menu', exact: true }).click();
	await expect(page.getByRole('navigation', { name: 'In the room' })).toBeVisible();
}

async function openRoom(page: Page) {
	await page.goto('/world?diagnostics=1');
	await expect(page.locator('canvas')).toHaveClass(/\bloaded\b/);
}

test('Index is meaningful HTML and does not request the scene bundle', async ({ page }) => {
	const scripts: string[] = [];
	page.on('response', async (response) => {
		if (response.request().resourceType() === 'script')
			scripts.push(await response.text().catch(() => '')); // A later navigation can discard a response body.
	});
	await page.goto('/index');
	await expect(page.getByRole('heading', { level: 1 })).toContainText('bring people together');
	await expect(
		page
			.getByRole('navigation', { name: 'Explore another way' })
			.getByRole('link', { name: /Step into my room/ })
	).toBeVisible();
	await page.waitForLoadState('networkidle');
	expect(scripts.some((script) => script.includes('WebGLRenderer'))).toBe(false);
});

for (const touch of [false, true]) {
	test(`the first ${touch ? 'tap' : 'click'} walks to the floor spot shown beside the welcome`, async ({
		browser
	}) => {
		const page = await browser.newPage({
			viewport: touch ? { width: 390, height: 844 } : { width: 2048, height: 1018 },
			hasTouch: touch,
			isMobile: touch,
			reducedMotion: 'reduce'
		});
		try {
			await page.goto('/?diagnostics=1');
			const canvas = page.locator('canvas.loaded');
			await expect(canvas).toBeVisible();
			const welcome = page.getByRole('dialog', { name: /Welcome to my world/ });
			await expect(welcome).toBeVisible();
			const spot = await floor(page, -0.5, 0.5);
			if (touch) await page.touchscreen.tap(spot.x, spot.y);
			else await page.mouse.click(spot.x, spot.y);
			await expect(welcome).toHaveCount(0);
			await expect(canvas).toBeFocused();
			for (const [axis, expected] of [
				['x', -0.5],
				['z', 0.5]
			] as const) {
				await expect
					.poll(async () => Math.abs(Number(await canvas.getAttribute(`data-${axis}`)) - expected))
					.toBeLessThan(0.08);
			}
			await expect
				.poll(async () => (await page.context().cookies()).find((c) => c.name === 'mode')?.value)
				.toBe('world');
		} finally {
			await page.close();
		}
	});
}

test('a first click on the camera opens it directly from the welcome', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/?diagnostics=1');
	await expect(page.locator('canvas.loaded')).toBeVisible();
	const camera = await anchor(page, 'camera');
	await page.mouse.click(camera.x, camera.y);
	await expect(page.getByRole('dialog', { name: /Welcome to my world/ })).toHaveCount(0);
	await expect(page.getByRole('heading', { name: 'Fujifilm X-T30 II', exact: true })).toBeVisible();
	await expect(page).toHaveURL(/#camera$/);
});

test('keyboard and floor movement stop at rest; the desk opens and focus returns', async ({
	page
}) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await openRoom(page);
	const canvas = page.locator('canvas');
	const initial = await canvas.getAttribute('data-x');
	const spot = await floor(page, 0.5, 2.2);
	await page.mouse.click(spot.x, spot.y);
	await expect(canvas).not.toHaveAttribute('data-x', initial!);
	await canvas.focus();
	const start = await canvas.getAttribute('data-x');
	await page.keyboard.down('d');
	await page.waitForTimeout(400);
	await page.keyboard.up('d');
	await expect(canvas).not.toHaveAttribute('data-x', start!);
	await settle(page);
	const frames = await canvas.getAttribute('data-frames');
	await page.waitForTimeout(300);
	await expect(canvas).toHaveAttribute('data-frames', frames!);
	// Walking draws more frames, but only the first needs the static shadow map.
	expect(Number(frames)).toBeGreaterThan(1);
	const passes = await page.evaluate(
		() => (window as unknown as { __room: { shadowPasses: number } }).__room.shadowPasses
	);
	expect(passes).toBe(1);
	const stats = await page.locator('output').first().innerText();
	const triangles = Number(stats.match(/(\d+) triangles/)?.[1]);
	expect(triangles).toBeGreaterThan(0);
	expect(triangles).toBeLessThan(15000);

	await openMenu(page);
	await page.getByRole('link', { name: 'Work & build', exact: true }).click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await expect(
		page.getByRole('heading', { name: 'Developer Relations Lead at Appwrite' })
	).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).not.toBeVisible();
	// The menu closed when the station opened, so the keyboard goes back to the room.
	await expect(page.locator('canvas')).toBeFocused();
	await page.screenshot({ path: 'test-results/world-desktop.png' });
	expect(errors).toEqual([]);
});

test('walking up to a station and pressing E inspects it', async ({ page }) => {
	await openRoom(page);
	const { approach } = STATIONS.find((s) => s.id === 'shelf')!;
	const target = await floor(page, approach.x, approach.z);
	await page.mouse.click(target.x, target.y);
	const canvas = page.locator('canvas');
	await expect(canvas).toHaveAttribute('data-near', 'shelf');
	// Holding E opens the station once; the key repeat must not close it again.
	await page.keyboard.down('e');
	await expect(page.getByRole('heading', { name: 'Blastoise gets the top shelf.' })).toBeVisible();
	await page.keyboard.down('e');
	await page.keyboard.up('e');
	await expect(page.getByRole('dialog')).toBeVisible();
	// E closes what E opened, returns to the room, and does not reopen it.
	await page.keyboard.press('e');
	await expect(page.getByRole('dialog')).not.toBeVisible();
	await expect(canvas).toBeFocused();
	await page.waitForTimeout(300);
	await expect(page.getByRole('dialog')).not.toBeVisible();
	await page.keyboard.press('e');
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.getByRole('button', { name: 'Back to the room' }).click();
	await expect(canvas).toBeFocused();
});

test('tapping a shelf row opens its collection above the fold on a small phone', async ({
	browser
}) => {
	const context = await browser.newContext({
		viewport: { width: 320, height: 568 },
		isMobile: true,
		hasTouch: true,
		reducedMotion: 'reduce'
	});
	const page = await context.newPage();
	await openRoom(page);
	const project = (row: 'books' | 'games') =>
		page.evaluate(
			(point) =>
				(window as unknown as { __room: { project(p: number[]): Anchor } }).__room.project(point),
			shelfRowHit(row).center
		);
	const sheet = page.locator('dialog.sheet[open]');
	for (const row of ['games', 'books'] as const) {
		await settle(page);
		const target = await project(row);
		await page.touchscreen.tap(target.x, target.y);
		await expect(sheet.locator(`[data-row="${row}"]`)).toBeInViewport({ ratio: 1 });
		await settle(page);
		const lower = await project('games');
		expect(lower.y).toBeGreaterThan(12);
		expect(lower.y).toBeLessThan((await sheet.boundingBox())!.y - 8);
		const shortcuts = sheet.getByRole('navigation', { name: 'On the shelf' });
		const other = row === 'games' ? 'Books' : 'Games';
		await shortcuts.getByRole('button', { name: other }).press('Enter');
		const heading = sheet.locator(`[data-row="${other.toLowerCase()}"]`);
		await expect(heading).toBeFocused();
		await expect(heading).toBeInViewport({ ratio: 1 });
		const bar = (await shortcuts.boundingBox())!;
		expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height);
		await shortcuts.getByRole('button', { name: 'Shelf' }).tap();
		await expect(sheet).toHaveJSProperty('scrollTop', 0);
		await sheet.getByRole('button', { name: 'Close and return to the room' }).tap();
		await expect(sheet).toHaveCount(0);
	}
	await context.close();
});

test('mobile Enter keeps the seated character visible above the sofa reader', async ({
	browser
}) => {
	const context = await browser.newContext({
		viewport: { width: 390, height: 844 },
		isMobile: true,
		hasTouch: true,
		reducedMotion: 'reduce'
	});
	const page = await context.newPage();
	await openRoom(page);
	const board = STATIONS.find((s) => s.id === 'corkboard')!;
	const target = await floor(page, board.approach.x, board.approach.z);
	await page.touchscreen.tap(target.x, target.y);
	const enter = page.getByRole('button', { name: 'Sit · Community & speaking', exact: true });
	await expect(enter).toBeEnabled();
	await enter.tap();
	const sheet = page.locator('dialog.sheet[open]');
	await expect(sheet.getByRole('heading', { name: 'Pinned to the corkboard' })).toBeVisible();
	const { x, lift, z } = board.seat!;
	await expect(page.locator('canvas')).toHaveAttribute('data-x', x.toFixed(3));
	for (const [width, height] of [
		[390, 844],
		[740, 360],
		[320, 568],
		[768, 1024]
	]) {
		await page.setViewportSize({ width, height });
		await settle(page);
		const top = (await sheet.boundingBox())!.y;
		// Project the upper corner of the hair and the lower edge of the nearest shoe.
		const [head, foot] = await page.evaluate(
			(points) => {
				const room = (window as unknown as { __room: { project: (p: number[]) => Anchor } }).__room;
				return points.map((p) => room.project(p));
			},
			[
				[x - 0.23, lift + 1.22, z - 0.23],
				[x + 0.37, lift + 0.2, z + 0.21]
			]
		);
		expect(head.y).toBeGreaterThan(8);
		expect(foot.y).toBeLessThan(top - 8);
		expect(foot.y - head.y).toBeGreaterThan(top / 3);
	}
	await sheet.getByRole('button', { name: 'Close and return to the room' }).tap();
	await expect(enter).toBeEnabled();
	await context.close();
});

test('clicking objects in the room opens them; curiosities leave a note', async ({ page }) => {
	await openRoom(page);
	await settle(page);
	for (const [id, heading] of [
		['camera', 'Fujifilm X-T30 II'],
		['notebook', 'Pages from the notebook']
	]) {
		const point = await anchor(page, id);
		await page.mouse.click(point.x, point.y);
		await expect(page.getByRole('heading', { name: heading })).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(page.getByRole('dialog')).not.toBeVisible();
		await settle(page);
	}
	const plush = await anchor(page, 'plush');
	await page.mouse.click(plush.x, plush.y);
	await expect(page.locator('.note')).toContainText('Squirtle plush');
	await expect(page.getByRole('dialog')).not.toBeVisible();
});

test('each wall frame opens its own photograph and returns to the room in one step', async ({
	browser
}) => {
	const context = await browser.newContext({
		viewport: { width: 390, height: 844 },
		hasTouch: true,
		isMobile: true,
		reducedMotion: 'reduce'
	});
	const page = await context.newPage();
	await page.route('https://images.pexels.com/**', (route) => route.abort());
	await openRoom(page);
	const viewer = page.locator('dialog.photo-viewer');
	for (const { id, center } of WALL_PRINTS) {
		const point = await page.evaluate(
			(p) => (window as unknown as { __room: { project(p: number[]): Anchor } }).__room.project(p),
			center
		);
		await page.touchscreen.tap(point.x, point.y);
		await expect(viewer.locator('img')).toHaveAttribute('src', `/room/prints/${id}.jpg`);
		await expect(viewer.locator('img')).toHaveJSProperty('naturalWidth', 400);
		await expect(page.locator('dialog.sheet[open]')).toHaveCount(0);
		await viewer.getByRole('button', { name: 'Close photo' }).tap();
		await expect(viewer).not.toBeVisible();
		await expect(page.locator('canvas')).toBeFocused();
	}
	await page.goForward();
	await expect(viewer).toBeVisible();
	// Simulate a queued close event from the previous history entry arriving late.
	await viewer.dispatchEvent('close');
	await expect(viewer.getByRole('heading')).toHaveText(/Modern architectural building in Toronto/);
	await viewer.getByRole('button', { name: /Next photo/ }).tap();
	await expect(viewer.getByRole('heading')).toHaveText(/Toronto skyline/);
	await page.goBack();
	await expect(viewer).not.toBeVisible();
	await context.close();
});

test('the cabinet opens the camera kit and the mirror beside it opens About', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.setViewportSize({ width: 390, height: 844 });
	await page.route('https://images.pexels.com/**', (route) => route.abort());
	await openRoom(page);
	const camera = await anchor(page, 'camera');
	await page.mouse.click(camera.x, camera.y);
	const kit = page.getByRole('dialog', { name: 'Fujifilm X-T30 II' });
	await expect(kit).toContainText('XF 18–55 mm f/2.8–4');
	await expect(kit).toContainText('Viltrox 35 mm f/1.7');
	const toronto = kit.getByRole('link', { name: /View photo: Toronto skyline/ });
	await expect(toronto.locator('img')).toHaveJSProperty('naturalWidth', 400);
	await toronto.click();
	const viewer = page.locator('dialog.photo-viewer');
	await expect(viewer).toBeVisible();
	await expect(viewer.locator('img')).toHaveJSProperty('naturalWidth', 400);
	await viewer.getByRole('button', { name: 'Close photo' }).click();
	await expect(kit).toBeVisible();
	await kit.getByRole('button', { name: 'Close and return to the room' }).click();
	await expect(kit).toBeHidden();
	const mirror = await anchor(page, 'mirror');
	await page.mouse.click(mirror.x, mirror.y);
	await expect(
		page.getByRole('heading', { name: 'Making complicated things make sense.' })
	).toBeVisible();
});

test('trying to sleep on the bed turns the character away, and Frost’s poem pops up', async ({
	page
}) => {
	const start = new Date('2026-12-14T06:00:00Z');
	await page.clock.install({ time: start });
	await openRoom(page);
	await settle(page);
	const canvas = page.locator('canvas');
	const poem = page.getByRole('dialog', { name: 'Stopping by Woods on a Snowy Evening' });
	// Walking up beside the bed offers it; E walks round to its side and tries to sleep.
	// A floor spot a step from the bed that neither the bed nor the suitcase covers on
	// screen; from there, a short walk to the right ends against the bed's side.
	const near = await floor(page, 1.25, 1.7);
	await page.mouse.click(near.x, near.y);
	await expect(canvas).toHaveAttribute('data-x', '1.250');
	await expect(page.locator('.room-hint')).not.toContainText('Press E to sleep');
	// Bound the walk independently of how long CI takes to report the hint.
	await page.clock.pauseAt(new Date(start.getTime() + 60000));
	await page.keyboard.down('d');
	await page.clock.runFor(112);
	await page.keyboard.up('d');
	await page.clock.resume();
	await expect(page.locator('.room-hint')).toContainText('Press E to sleep');
	await page.keyboard.press('e');
	// The whole poem, with its last two lines in bold.
	await expect(poem).toBeVisible();
	await expect(poem).toContainText('Whose woods these are I think I know.');
	await expect(poem).toContainText('Robert Frost');
	await expect(poem.locator('strong')).toHaveText([
		'And miles to go before I sleep,',
		'And miles to go before I sleep.'
	]);
	// E closes it, and the room has the keyboard again.
	await page.keyboard.press('e');
	await expect(poem).not.toBeVisible();
	await expect(page.getByRole('button', { name: 'Room menu', exact: true })).toBeVisible();
	await expect(canvas).toBeFocused();
	const x = await canvas.getAttribute('data-x');
	await page.keyboard.down('a');
	await expect(canvas).not.toHaveAttribute('data-x', x!);
	await page.keyboard.up('a');
	// Clicking the bed from across the room walks over to it first.
	await openRoom(page);
	await settle(page);
	// The room remembers the previous position, so explicitly walk away first.
	const across = await floor(page, 0, 0);
	await page.mouse.click(across.x, across.y);
	await expect.poll(async () => Number(await canvas.getAttribute('data-x'))).toBeCloseTo(0, 3);
	await expect.poll(async () => Number(await canvas.getAttribute('data-z'))).toBeCloseTo(0, 3);
	// The blanket near the foot: the plush sits over the middle of the bed on screen.
	const bed = await page.evaluate(() =>
		(window as unknown as { __room: { project: (p: number[]) => Anchor } }).__room.project([
			2.8, 0.7, 1.4
		])
	);
	await page.mouse.click(bed.x, bed.y);
	// The turn and poem are scheduled only after the walk finishes. Check
	// arrival first, so slow WebGL frames do not eat into the dialog wait.
	await expect(canvas).toHaveAttribute('data-x', '1.600');
	await expect(canvas).toHaveAttribute('data-z', '1.850');
	await expect(poem).toBeVisible();
	await page.getByRole('button', { name: 'Back to the room' }).click();
	await expect(canvas).toBeFocused();
});

for (const width of [320, 390, 430]) {
	test(`the mobile bed opens the poem directly at ${width}px`, async ({ browser }) => {
		const context = await browser.newContext({
			viewport: { width, height: 844 },
			isMobile: true,
			hasTouch: true,
			reducedMotion: 'reduce'
		});
		const page = await context.newPage();
		await openRoom(page);
		const bed = await page.evaluate(() =>
			(window as unknown as { __room: { project: (p: number[]) => Anchor } }).__room.project([
				2.8, 0.7, 1.4
			])
		);
		await page.touchscreen.tap(bed.x, bed.y);
		const sheet = page.locator('dialog.poem');
		const menu = page.getByRole('button', { name: 'Room menu', exact: true });
		await expect(
			sheet.getByRole('heading', { name: 'Stopping by Woods on a Snowy Evening' })
		).toBeVisible();
		expect(await sheet.evaluate((element) => element.matches(':modal'))).toBe(true);
		expect((await sheet.boundingBox())!.height).toBeCloseTo(844 * 0.75, 0);
		await expect(sheet).toContainText('Whose woods these are I think I know.');
		await expect(page.getByRole('button', { name: 'Movement joystick' })).toHaveCount(0);
		await expect(menu).toBeHidden();
		await sheet.evaluate((element) => (element.scrollTop = element.scrollHeight));
		await expect(
			sheet.getByRole('button', { name: 'Close and return to the room' })
		).toBeInViewport();
		await page.setViewportSize({ width: 844, height: 390 });
		await expect(sheet.locator('.verse')).toBeVisible();
		await page.setViewportSize({ width, height: 844 });
		await expect(sheet.locator('.verse')).toBeVisible();
		expect(await sheet.evaluate((element) => element.matches(':modal'))).toBe(true);
		await page.keyboard.press('Escape');
		await expect(sheet).not.toBeVisible();
		await expect(page.getByRole('button', { name: 'Movement joystick' })).toBeVisible();
		await expect(menu).toBeVisible();
		await page.locator('.enter-button').tap();
		await expect(sheet.locator('.verse')).toBeVisible();
		await expect(page.locator('dialog[open]')).toHaveCount(1);
		await expect(page).toHaveURL(/\/world\?diagnostics=1$/);
		await sheet.getByRole('button', { name: 'Close and return to the room' }).tap();
		await expect(page.locator('canvas')).toBeFocused();
		expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
		await context.close();
	});
}

for (const stalledStage of ['api', 'player']) {
	test(`a stalled SoundCloud ${stalledStage} shows a fallback and can be retried`, async ({
		page
	}) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(error.message));
		await stubSoundCloud(page, stalledStage === 'player');
		// Only the first attempt stalls. Retrying exercises the normal player above.
		let stalledRequest: Route | undefined;
		if (stalledStage === 'api')
			await page.route(
				'https://w.soundcloud.com/player/api.js',
				(route) => {
					stalledRequest = route;
				},
				{ times: 1 }
			);
		await openRoom(page);
		await page.clock.install();
		await openMenu(page);
		await page.locator('summary').filter({ hasText: 'Little things in the room' }).click();
		await page.getByRole('button', { name: 'Put the record on', exact: true }).click();
		if (stalledStage === 'api') await expect.poll(() => Boolean(stalledRequest)).toBe(true);
		const dock = page.getByRole('region', { name: 'Gramophone' });
		if (stalledStage === 'player') await expect(dock.locator('iframe')).toHaveCount(1);
		await page.clock.fastForward(stalledStage === 'api' ? 10001 : 30001);
		await expect(dock).toContainText('SoundCloud’s player didn’t load here.');
		await expect(dock.getByRole('link', { name: /Listen on SoundCloud/ })).toBeVisible();
		await expect(dock.locator('iframe')).toHaveCount(0);
		if (stalledStage === 'api') {
			await stalledRequest!.abort();
			await dock.getByRole('button', { name: 'Stop', exact: true }).click();
			await openMenu(page);
			await page.getByRole('button', { name: 'Put the record on', exact: true }).click();
		} else {
			await dock.getByRole('button', { name: 'Retry player', exact: true }).click();
		}
		await expect(dock.locator('iframe')).toHaveAttribute('title', 'SoundCloud player');
		await expect
			.poll(() => soundcloudCalls(page))
			.toEqual(stalledStage === 'api' ? ['play'] : ['pause', 'play']);
		expect(errors).toEqual([]);
	});
}

test('an unavailable SoundCloud track keeps the playlist open and can recover', async ({
	page
}) => {
	await stubSoundCloud(page);
	await openRoom(page);
	await openMenu(page);
	await page.getByText('Little things in the room', { exact: true }).click();
	await page.getByRole('button', { name: 'Put the record on', exact: true }).click();
	await expect.poll(() => soundcloudCalls(page)).toEqual(['play']);
	const frame = page.getByRole('region', { name: 'Gramophone' }).locator('iframe');
	await frame.evaluate((element) => element.setAttribute('data-playback-session', 'retained'));
	await page.evaluate(() => Reflect.get(window, '__soundcloudError')());
	await expect(frame).toBeVisible();
	await expect(page.getByRole('button', { name: 'Retry player', exact: true })).toHaveCount(0);
	await soundcloudPlayback(page, false);
	await expect(frame).toHaveAttribute('data-playback-session', 'retained');
	await expect(page.getByRole('button', { name: 'Hide player', exact: true })).toBeVisible();
});

test('the gramophone plays the playlist, with SoundCloud’s player over the hint card', async ({
	page
}) => {
	// This walkthrough keeps WebGL animating through two playback sessions
	// and a station visit. Leave each assertion at its normal five-second limit.
	test.setTimeout(60_000);
	const soundcloudRequests: string[] = [];
	page.on('request', (request) => {
		if (request.url().startsWith('https://w.soundcloud.com/'))
			soundcloudRequests.push(request.url());
	});
	await stubSoundCloud(page);
	await openRoom(page);
	await settle(page);
	const canvas = page.locator('canvas');
	expect(soundcloudRequests).toEqual([]);
	const dock = page.getByRole('region', { name: 'Gramophone' });
	const hint = page.locator('.room-hint');
	await expect(dock).toBeHidden();
	// Clicking it walks over and puts the record on: SoundCloud's player shows over the hint card,
	// and the room keeps the keyboard.
	const gramophone = await anchor(page, 'gramophone');
	await page.mouse.click(gramophone.x, gramophone.y);
	await expect(dock).toBeVisible();
	await expect(canvas).toHaveAttribute('data-x', '-2.400');
	await expect(canvas).toHaveAttribute('data-z', '1.350');
	await expect(dock.locator('iframe')).toHaveAttribute('title', 'SoundCloud player');
	await expect(dock.locator('iframe')).toHaveAttribute('allow', 'autoplay; encrypted-media');
	expect(new URL((await dock.locator('iframe').getAttribute('src'))!).searchParams.get('url')).toBe(
		'https://soundcloud.com/user-298651421/sets/adis-world'
	);
	await expect.poll(() => soundcloudCalls(page)).toEqual(['play']);
	const dockBox = (await dock.boundingBox())!;
	expect(dockBox.y + dockBox.height).toBeLessThanOrEqual((await hint.boundingBox())!.y);
	await expect(canvas).toBeFocused();
	// The record turns while it plays.
	const frames = Number(await canvas.getAttribute('data-frames'));
	await expect
		.poll(async () => Number(await canvas.getAttribute('data-frames')))
		.toBeGreaterThan(frames + 5);
	// SoundCloud supplies the playlist UI at a usable height.
	expect((await dock.locator('iframe').boundingBox())!.height).toBe(300);
	// Hiding and reopening a paused player does not change playback.
	await soundcloudPlayback(page, true);
	await dock.getByRole('button', { name: 'Hide player', exact: true }).focus();
	await page.keyboard.press('Enter');
	await expect(dock.locator('iframe')).toBeHidden();
	await expect(dock.getByRole('button', { name: 'Show player', exact: true })).toHaveAttribute(
		'aria-expanded',
		'false'
	);
	await page.keyboard.press('Enter');
	await expect(dock.locator('iframe')).toBeVisible();
	await expect(dock.getByRole('button', { name: 'Hide player', exact: true })).toHaveAttribute(
		'aria-expanded',
		'true'
	);
	await expect.poll(() => soundcloudCalls(page)).toEqual(['play']);
	await soundcloudPlayback(page, false);
	// A click in the player keeps the keyboard there; moving over the room gives it back.
	await dock.locator('iframe').click();
	await expect(canvas).not.toBeFocused();
	await page.mouse.move(dockBox.x + dockBox.width + 120, dockBox.y - 120);
	await expect(canvas).toBeFocused();
	// Beside it, E lifts the needle: the music stops, and so does the room.
	await expect(hint).toContainText('Press E to stop');
	await page.keyboard.press('e');
	await expect(dock).toBeHidden();
	await expect.poll(() => soundcloudCalls(page)).toEqual(['play', 'pause']);
	await settle(page);
	// E again puts it back on, where it stopped.
	await expect(hint).toContainText('Press E to play');
	await page.keyboard.press('e');
	await expect(dock).toBeVisible();
	await expect.poll(() => soundcloudCalls(page)).toEqual(['play', 'pause', 'play']);
	// Stop takes it off, and the room has the keyboard.
	await dock.getByRole('button', { name: 'Stop' }).click();
	await expect(dock).toBeHidden();
	await expect(canvas).toBeFocused();
	await expect.poll(() => soundcloudCalls(page)).toEqual(['play', 'pause', 'play', 'pause']);
	// Standing on the corkboard's spot still opens the corkboard.
	await page.evaluate(() =>
		(window as unknown as { __room: { visit: (id: string) => void } }).__room.visit('corkboard')
	);
	await expect(page.getByRole('heading', { name: 'Pinned to the corkboard' })).toBeVisible();
});

async function fitsBetweenControls(page: Page) {
	const dock = page.getByRole('region', { name: 'Gramophone' });
	const playerBox = (await dock.boundingBox())!;
	const stickBox = (await page.getByRole('button', { name: 'Movement joystick' }).boundingBox())!;
	const enterBox = (await page.locator('.enter-button').boundingBox())!;
	const menuBox = (await page
		.getByRole('button', { name: 'Room menu', exact: true })
		.boundingBox())!;
	expect(playerBox.x).toBeGreaterThanOrEqual(stickBox.x + stickBox.width + 8);
	expect(playerBox.x + playerBox.width).toBeLessThanOrEqual(enterBox.x - 8);
	expect(playerBox.y).toBeCloseTo(enterBox.y, 0);
	expect(playerBox.y + playerBox.height).toBeCloseTo(menuBox.y + menuBox.height, 0);
}

test('mobile music stays open until hidden, preserves playback, and reopens when switched on', async ({
	browser
}) => {
	const context = await browser.newContext({
		viewport: { width: 320, height: 844 },
		isMobile: true,
		hasTouch: true
	});
	const page = await context.newPage();
	await stubSoundCloud(page);
	await openRoom(page);
	await settle(page);
	const gramophone = await anchor(page, 'gramophone');
	await page.touchscreen.tap(gramophone.x, gramophone.y);
	const dock = page.getByRole('region', { name: 'Gramophone' });
	const hint = page.locator('.room-hint');
	const playerFrame = dock.locator('iframe');
	const musicButton = dock.getByRole('button', { name: 'Show player', exact: true });
	await expect(playerFrame).toBeVisible();
	await expect(dock.getByRole('button', { name: 'Hide player', exact: true })).toHaveText('Hide');
	await expect.poll(() => soundcloudCalls(page)).toEqual(['play']);
	// Real playback changes leave the player's visibility in the visitor's hands.
	await soundcloudPlayback(page, true);
	await soundcloudPlayback(page, false);
	await expect(playerFrame).toBeVisible();
	const expandedBox = (await dock.boundingBox())!;
	expect(expandedBox.x).toBeGreaterThanOrEqual(16);
	expect(expandedBox.x + expandedBox.width).toBeLessThanOrEqual(304);
	expect(expandedBox.width).toBeCloseTo(288, 0);
	expect(expandedBox.y + expandedBox.height).toBeCloseTo(824, 0);
	await expect(page.getByRole('button', { name: 'Movement joystick' })).toHaveCount(0);
	await expect(page.locator('.enter-button')).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Room menu', exact: true })).toBeHidden();
	await expect(hint).toBeHidden();
	await playerFrame.evaluate((element) =>
		element.setAttribute('data-playback-session', 'retained')
	);
	await dock.getByRole('button', { name: 'Hide player', exact: true }).tap();
	await fitsBetweenControls(page);
	await expect(musicButton).toHaveText('Show player');
	await expect(musicButton).toBeFocused();
	await expect(playerFrame).toBeHidden();
	await expect(playerFrame).toHaveAttribute('data-playback-session', 'retained');
	await soundcloudPlayback(page, true);
	await soundcloudPlayback(page, false);
	await expect(musicButton).toBeVisible();
	await expect.poll(() => soundcloudCalls(page)).toEqual(['play']);
	await musicButton.tap();
	await expect(playerFrame).toBeVisible();
	const canvas = page.locator('canvas');
	const position = await canvas.getAttribute('data-x');
	await canvas.focus();
	await page.keyboard.down('ArrowRight');
	await page.waitForTimeout(150);
	await page.keyboard.up('ArrowRight');
	await expect(canvas).toHaveAttribute('data-x', position!);
	await page.keyboard.press('Escape');
	await fitsBetweenControls(page);
	await expect(musicButton).toBeFocused();
	await expect(playerFrame).toHaveAttribute('data-playback-session', 'retained');
	await page.setViewportSize({ width: 844, height: 390 });
	await expect(musicButton).toBeInViewport();
	await musicButton.tap();
	await expect(playerFrame).toBeVisible();
	const landscapeBox = (await dock.boundingBox())!;
	expect(landscapeBox.y).toBeGreaterThanOrEqual(0);
	expect(landscapeBox.y + landscapeBox.height).toBeLessThanOrEqual(390);
	await page.setViewportSize({ width: 320, height: 844 });
	await dock.getByRole('button', { name: 'Stop', exact: true }).tap();
	await expect(hint).toBeVisible();
	await expect(hint).toContainText('Put a record on?');
	await page.locator('.enter-button').tap();
	await expect(playerFrame).toBeVisible();
	await dock.getByRole('button', { name: 'Hide player', exact: true }).tap();
	await page.getByRole('button', { name: 'Room menu', exact: true }).tap();
	await page
		.getByRole('navigation', { name: 'In the room', exact: true })
		.getByRole('link', { name: 'Writing', exact: true })
		.tap();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.getByRole('button', { name: 'Close and return to the room' }).tap();
	await expect(musicButton).toBeInViewport();
	await fitsBetweenControls(page);
	await expect(hint).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
	await musicButton.tap();
	await dock.getByRole('button', { name: 'Stop', exact: true }).tap();
	await expect(dock).not.toBeVisible();
	await context.close();
});

test('starting mobile music cancels a pending camera visit and leaves the controls usable', async ({
	browser
}) => {
	const context = await browser.newContext({
		viewport: { width: 320, height: 844 },
		isMobile: true,
		hasTouch: true
	});
	const page = await context.newPage();
	await stubSoundCloud(page);
	await openRoom(page);
	const dock = page.getByRole('region', { name: 'Gramophone' });
	const playerFrame = dock.locator('iframe');
	const hint = page.locator('.room-hint');
	await openMenu(page);
	await page.getByText('Little things in the room', { exact: true }).click();
	// Starting music cancels a pending station visit, so the player remains usable.
	await page.evaluate(() => {
		(window as unknown as { __room: { visit(id: string): void } }).__room.visit('camera');
		const action = [...document.querySelectorAll<HTMLButtonElement>('.little-things button')].find(
			(button) => button.textContent?.trim() === 'Put the record on'
		);
		action!.click();
	});
	await expect(playerFrame).toBeVisible();
	await expect(page).toHaveURL(/\/world\?diagnostics=1$/);
	await expect(hint).not.toContainText('Heading to');
	await dock.getByRole('button', { name: 'Hide player', exact: true }).tap();
	await fitsBetweenControls(page);
	await context.close();
});

test('closing the menu gives the keyboard back to the room', async ({ page }) => {
	await openRoom(page);
	await settle(page);
	const canvas = page.locator('canvas');
	const menuButton = page.getByRole('button', { name: 'Room menu', exact: true });
	// Right, left, right: never far enough to reach a wall, however fast the frames come.
	for (const [close, key] of [
		[() => page.keyboard.press('Escape'), 'd'],
		[() => page.getByRole('button', { name: 'Close the menu' }).click(), 'a'],
		[() => menuButton.click(), 'd']
	] as const) {
		await openMenu(page);
		await close();
		await expect(page.getByRole('navigation', { name: 'In the room' })).not.toBeVisible();
		await expect(canvas).toBeFocused();
		const x = await canvas.getAttribute('data-x');
		await page.keyboard.down(key);
		await page.waitForTimeout(250);
		await page.keyboard.up(key);
		await expect(canvas).not.toHaveAttribute('data-x', x!);
		await settle(page);
	}
});

test('an open station scrolls with the keys and the wheel, and Space doesn’t close it', async ({
	page
}) => {
	await openRoom(page);
	await page.evaluate(() =>
		(window as unknown as { __room: { visit: (id: string) => void } }).__room.visit('shelf')
	);
	const sheet = page.getByRole('dialog');
	await expect(sheet).toBeVisible();
	await page.keyboard.press('Escape');
	await settle(page);
	await page.keyboard.press('e');
	await expect(sheet).toBeFocused();
	const top = () => sheet.evaluate((element) => element.scrollTop);
	// Back to the top once any smooth scroll has finished (it would carry on otherwise).
	const toTop = async () => {
		let last = -1;
		await expect
			.poll(async () => {
				const now = await top();
				const still = now === last;
				last = now;
				return still;
			})
			.toBe(true);
		await sheet.evaluate((element) => element.scrollTo({ top: 0, behavior: 'instant' }));
		await expect.poll(top).toBe(0);
	};
	// Each key from the top, so one big jump can't reach the bottom before the next key.
	for (const key of ['Space', 's', 'ArrowDown']) {
		await toTop();
		await page.keyboard.press(key);
		await expect.poll(top).toBeGreaterThan(0);
		await expect(sheet).toBeVisible();
	}
	await toTop();
	// The wheel over the room beside the sheet scrolls the sheet too.
	await page.mouse.move(300, 450);
	await page.mouse.wheel(0, 400);
	await expect.poll(top).toBeGreaterThan(0);
});

test('room layout stays consistent across screen sizes and camera angles', async ({ page }) => {
	await openRoom(page);
	await settle(page);
	const ids = ['desk', 'bed', 'shelf', 'mirror', 'gramophone'];
	const corners: Vec3[] = [
		[-3.5, 0, -3],
		[3.5, 0, -3],
		[-3.5, 0, 3.2],
		[3.5, 0, 3.2],
		[-3.5, 3.1, -3]
	];
	const physicalPoints = [
		...corners,
		...ids.map((id) => [...STATIONS, ...CURIOSITIES].find((item) => item.id === id)!.hit.center)
	];
	const landmarks = () =>
		page.evaluate(
			({ corners, ids }) => {
				const room = (
					window as unknown as {
						__room: {
							project(point: number[]): Anchor;
							anchor(id: string): Anchor;
							snapshot(): { x: number; z: number; heading: number };
						};
					}
				).__room;
				return {
					points: [
						...corners.map((point) => room.project(point)),
						...ids.map((id) => room.anchor(id))
					],
					position: room.snapshot()
				};
			},
			{ corners, ids }
		);
	// Allow a portrait camera angle and responsive scaling/translation. Project
	// the same physical landmarks analytically, without stretching their depth.
	const normalize = (points: Anchor[]) => {
		const origin = points[0];
		const scale = Math.hypot(points[1].x - origin.x, points[1].y - origin.y);
		return points.map((point) => ({
			x: (point.x - origin.x) / scale,
			y: (point.y - origin.y) / scale
		}));
	};
	const desktop = await landmarks();
	for (const viewport of [
		{ width: 390, height: 844 },
		{ width: 320, height: 844 },
		{ width: 844, height: 390 },
		{ width: 390, height: 844 },
		{ width: 1440, height: 1000 }
	]) {
		await page.setViewportSize(viewport);
		await settle(page);
		const current = await landmarks();
		const offset =
			viewport.width <= 820 && viewport.height > viewport.width
				? PORTRAIT_CAMERA_OFFSET
				: CAMERA_OFFSET;
		const looking = new Vector3(...offset).normalize();
		const right = new Vector3(0, 1, 0).cross(looking).normalize();
		const up = looking.clone().cross(right);
		const expected = normalize(
			physicalPoints.map((point) => {
				const position = new Vector3(...point);
				return { x: position.dot(right), y: -position.dot(up) };
			})
		);
		normalize(current.points).forEach((point, index) => {
			expect(point.x).toBeCloseTo(expected[index].x, 4);
			expect(point.y).toBeCloseTo(expected[index].y, 4);
		});
		expect(current.position).toEqual(desktop.position);
		for (const point of current.points) {
			expect(point.x).toBeGreaterThanOrEqual(0);
			expect(point.x).toBeLessThanOrEqual(viewport.width);
			expect(point.y).toBeGreaterThanOrEqual(0);
			expect(point.y).toBeLessThanOrEqual(viewport.height);
		}
	}
});

test('portrait touch input, sharp rendering, reduced motion, and low-power DPR', async ({
	browser
}) => {
	const context = await browser.newContext({
		viewport: { width: 390, height: 844 },
		isMobile: true,
		hasTouch: true,
		deviceScaleFactor: 3,
		reducedMotion: 'reduce'
	});
	const page = await context.newPage();
	await openRoom(page);
	const canvas = page.locator('canvas');
	const rendering = () =>
		canvas.evaluate((element) => {
			const canvas = element as HTMLCanvasElement;
			return {
				width: canvas.width,
				height: canvas.height,
				antialias: canvas.getContext('webgl2')?.getContextAttributes()?.antialias
			};
		});
	// A 3× phone gets its real pixel density and smooth edges, even with touch input.
	await expect.poll(rendering).toEqual({ width: 1170, height: 2532, antialias: true });
	// Settings live in the menu; the OS preference is reflected there.
	await page.getByRole('button', { name: 'Room menu', exact: true }).tap();
	await page.getByText('Room settings', { exact: true }).click();
	await expect(page.getByRole('checkbox', { name: 'Less motion' })).toBeChecked();
	await page.keyboard.press('Escape');
	const start = await canvas.getAttribute('data-x');
	const spot = await floor(page, 0.5, 2.2);
	await page.touchscreen.tap(spot.x, spot.y);
	await expect(canvas).not.toHaveAttribute('data-x', start!);
	const desk = await anchor(page, 'desk');
	await page.touchscreen.tap(desk.x, desk.y);
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.getByRole('button', { name: 'Close and return to the room' }).tap();
	await page.getByRole('button', { name: 'Room menu', exact: true }).tap();
	await page.getByRole('checkbox', { name: 'Low power' }).check();
	await expect(page.locator('output')).toContainText('DPR 1 ·');
	await expect.poll(rendering).toEqual({ width: 390, height: 844, antialias: true });
	await page.getByRole('checkbox', { name: 'Low power' }).uncheck();
	await expect.poll(rendering).toEqual({ width: 1170, height: 2532, antialias: true });
	const size = await page.evaluate(() => ({
		scroll: document.documentElement.scrollWidth,
		width: window.innerWidth
	}));
	expect(size.scroll).toBeLessThanOrEqual(size.width);
	// The room is the page: nothing scrolls vertically either.
	expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0);
	await page.getByRole('link', { name: 'Collectibles', exact: true }).tap();
	await expect(page.getByRole('navigation', { name: 'In the room' })).not.toBeVisible();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.getByRole('button', { name: 'Close and return to the room' }).tap();
	await expect(page.getByRole('dialog')).not.toBeVisible();
	await page.screenshot({ path: 'test-results/world-mobile.png', fullPage: true });
	await context.close();
});

test('mobile joystick stops on release, cancellation, blur and menus; Enter opens a nearby object', async ({
	browser
}) => {
	const context = await browser.newContext({
		viewport: { width: 390, height: 844 },
		isMobile: true,
		hasTouch: true,
		reducedMotion: 'reduce'
	});
	const page = await context.newPage();
	await openRoom(page);
	const canvas = page.locator('canvas');
	const stick = page.getByRole('button', { name: 'Movement joystick' });
	const input = await context.newCDPSession(page);
	const snapshot = () =>
		page.evaluate(() =>
			(window as unknown as { __room: { snapshot(): { x: number; z: number } } }).__room.snapshot()
		);
	const drag = async (dx: number, dy: number) => {
		const box = (await stick.boundingBox())!;
		const x = box.x + box.width / 2;
		const y = box.y + box.height / 2;
		await input.send('Input.dispatchTouchEvent', {
			type: 'touchStart',
			touchPoints: [{ x, y, id: 1 }]
		});
		await input.send('Input.dispatchTouchEvent', {
			type: 'touchMove',
			touchPoints: [{ x: x + dx, y: y + dy, id: 1 }]
		});
	};
	const stopped = async () => {
		await expect(stick).not.toHaveClass(/active/);
		await settle(page);
		const at = await snapshot();
		await page.waitForTimeout(150);
		expect(await snapshot()).toEqual(at);
		return at;
	};
	await expect(stick).toBeVisible();
	const start = await snapshot();
	await drag(60, 0);
	await expect.poll(async () => (await snapshot()).x).toBeGreaterThan(start.x + 0.1);
	await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	const released = await stopped();
	await drag(-60, 0);
	await expect.poll(async () => (await snapshot()).x).toBeLessThan(released.x - 0.1);
	await input.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
	await stopped();
	await drag(22, 0);
	await expect(stick).toHaveClass(/active/);
	await page.evaluate(() => window.dispatchEvent(new Event('blur')));
	await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await stopped();
	await drag(22, 0);
	await page.getByRole('button', { name: 'Room menu', exact: true }).click();
	await expect(page.locator('#room-menu')).toBeVisible();
	await expect(stick).toBeDisabled();
	await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await stopped();
	await page.keyboard.press('Escape');
	await expect(stick).toBeEnabled();
	// Touch events can run for different numbers of frames on CI. A drag may
	// already have reached the right wall, so start the keyboard check on clear floor.
	const center = await floor(page, 0, 0);
	await page.touchscreen.tap(center.x, center.y);
	await expect.poll(async () => Math.abs((await snapshot()).x)).toBeLessThan(0.02);
	await stick.focus();
	const beforeKeys = await snapshot();
	await page.keyboard.down('ArrowRight');
	await expect.poll(async () => (await snapshot()).x).toBeGreaterThan(beforeKeys.x + 0.05);
	await page.keyboard.up('ArrowRight');
	await stopped();
	await page.getByRole('button', { name: 'Room menu', exact: true }).tap();
	await page
		.getByRole('navigation', { name: 'In the room', exact: true })
		.getByRole('link', { name: 'Work & build', exact: true })
		.tap();
	await expect(page.getByRole('dialog')).toBeVisible();
	await expect(stick).toHaveCount(0);
	await page.getByRole('button', { name: 'Close and return to the room' }).tap();
	await expect(
		page.getByRole('button', { name: 'Work · Work & build', exact: true })
	).toBeEnabled();
	await page.getByRole('button', { name: 'Work · Work & build', exact: true }).tap();
	await expect(
		page.getByRole('heading', { name: 'Developer Relations Lead at Appwrite' })
	).toBeVisible();
	await expect(page.locator('dialog[open]')).toHaveCount(1);
	await expect(stick).toHaveCount(0);
	await expect(page.locator('.menu-button')).toBeHidden();
	await page.getByRole('button', { name: 'Close and return to the room' }).tap();
	await expect(stick).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
	await expect(canvas).toHaveClass(/loaded/);
	await context.close();
});

test('WebGL failure and disabled JavaScript preserve the content and Index escape', async ({
	browser
}) => {
	const context = await browser.newContext();
	await context.addInitScript(() => {
		const getContext = HTMLCanvasElement.prototype.getContext;
		HTMLCanvasElement.prototype.getContext = function (
			this: HTMLCanvasElement,
			...args: Parameters<typeof getContext>
		) {
			if (String(args[0]).includes('webgl')) return null;
			return getContext.apply(this, args);
		} as typeof getContext;
	});
	const page = await context.newPage();
	await page.goto('/world');
	await expect(page.getByRole('heading', { name: 'The room couldn’t open here.' })).toBeVisible();
	// The room's contents still open without WebGL, from the menu.
	await openMenu(page);
	await page.getByRole('link', { name: 'Photography', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Fujifilm X-T30 II' })).toBeVisible();
	await page.keyboard.press('Escape');
	await page.getByRole('status').getByRole('link', { name: 'See it on paper' }).click();
	await expect(page).toHaveURL(/\/index\/?$/);
	await context.close();

	const noJs = await browser.newContext({ javaScriptEnabled: false });
	const staticPage = await noJs.newPage();
	await staticPage.goto('/index');
	await expect(staticPage.getByRole('heading', { level: 1 })).toContainText(
		'bring people together'
	);
	await staticPage.goto('/world');
	// Playwright excludes <noscript> itself from text matching; assert its rendered paragraph.
	await expect(staticPage.locator('noscript .no-script')).toContainText(
		'The interactive room needs JavaScript.'
	);
	// The menu is a native popover, so it opens without JavaScript too.
	await staticPage.getByRole('button', { name: 'Room menu', exact: true }).click();
	// One link per visible station (the lanyards are part of the corkboard).
	await expect(
		staticPage.getByRole('navigation', { name: 'In the room' }).getByRole('link')
	).toHaveCount(8);
	await staticPage.keyboard.press('Escape');
	await staticPage.getByRole('status').getByRole('link', { name: 'See it on paper' }).click();
	await expect(staticPage.getByRole('heading', { level: 1 })).toContainText(
		'bring people together'
	);
	await noJs.close();
});

test('context loss exposes the fallback without losing the Index switch', async ({ page }) => {
	await page.goto('/world');
	await expect(page.locator('canvas')).toHaveClass(/\bloaded\b/);
	await page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
		canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
	});
	await expect(page.getByRole('heading', { name: 'The room couldn’t open here.' })).toBeVisible();
	await page
		.getByRole('navigation', { name: 'Explore another way' })
		.getByRole('link', { name: 'See it on paper' })
		.click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('bring people together');
});

test('every station in the room opens from the guide', async ({ browser }) => {
	const context = await browser.newContext({ reducedMotion: 'reduce' });
	const page = await context.newPage();
	await openRoom(page);
	for (const [name, heading] of [
		['desk', 'Developer Relations Lead at Appwrite'],
		['notebook', 'Pages from the notebook'],
		['camera', 'Fujifilm X-T30 II'],
		['shelf', 'Blastoise gets the top shelf.'],
		['corkboard', 'Pinned to the corkboard'],
		['mirror', 'Making complicated things make sense.'],
		['window', 'Right now'],
		['door', 'Contact']
	]) {
		await openMenu(page);
		await page
			.getByRole('navigation', { name: 'In the room', exact: true })
			.getByRole('link', {
				name: (
					{
						desk: 'Work & build',
						notebook: 'Writing',
						camera: 'Photography',
						shelf: 'Collectibles',
						corkboard: 'Community & speaking',
						mirror: 'About',
						window: 'Now',
						door: 'Contact'
					} as Record<string, string>
				)[name],
				exact: true
			})
			.click();
		await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(page.getByRole('dialog')).not.toBeVisible();
	}
	await context.close();
});

test('the little things are listed for keyboards and screen readers', async ({ page }) => {
	await openRoom(page);
	await settle(page);
	const cowl = await anchor(page, 'cowl');
	await page.mouse.click(cowl.x, cowl.y);
	await expect(page.locator('.note')).toContainText('Batman');
	await openMenu(page);
	await page.getByText('Little things in the room').click();
	await expect(page.getByText('My Batman cowl.', { exact: false }).last()).toBeVisible();
	await expect(page.getByText('Manchester United, always.', { exact: false }).last()).toBeVisible();
});

test('/now is a readable page that fills in the Bengaluru time', async ({ page }) => {
	await page.goto('/now');
	await expect(page.getByRole('heading', { level: 1, name: 'Right now' })).toBeVisible();
	await expect(page.getByText('Working on')).toBeVisible();
	await expect(page.locator('.lede')).toContainText('here');
});

test('arriving focuses the room, so the keyboard works without a click', async ({ page }) => {
	await openRoom(page);
	const canvas = page.locator('canvas');
	await expect(canvas).toBeFocused();
	const start = await canvas.getAttribute('data-x');
	await page.keyboard.down('d');
	await page.waitForTimeout(300);
	await page.keyboard.up('d');
	await expect(canvas).not.toHaveAttribute('data-x', start!);
	// If focus drifts to the page itself, movement keys still reach the room.
	await page.evaluate(() => (document.activeElement as HTMLElement).blur());
	const next = await canvas.getAttribute('data-x');
	await page.keyboard.down('a');
	await page.waitForTimeout(300);
	await page.keyboard.up('a');
	await expect(canvas).toBeFocused();
	await expect(canvas).not.toHaveAttribute('data-x', next!);
	// Focused controls keep focus; Tab still leaves the room.
	await page.getByRole('link', { name: 'See it on paper', exact: false }).focus();
	await page.keyboard.press('d');
	await expect(page.getByRole('link', { name: 'See it on paper', exact: false })).toBeFocused();
});

test('arrival never steals focus from a deep-linked station or other pages', async ({
	browser
}) => {
	const context = await browser.newContext({ reducedMotion: 'reduce' });
	const page = await context.newPage();
	await page.goto('/world#door');
	await expect(page.getByRole('heading', { name: 'Contact', exact: true })).toBeVisible();
	expect(await page.evaluate(() => Boolean(document.activeElement?.closest('dialog')))).toBe(true);
	await page.goto('/index');
	await page.waitForLoadState('networkidle');
	expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
	await context.close();
});

test('the console opens Last Light, isolates game input and hands focus back', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await openRoom(page);
	const target = await anchor(page, 'switch');
	await page.mouse.click(target.x, target.y);
	const game = page.getByRole('dialog', { name: 'Last Light' });
	await expect(game).toBeVisible();
	const room = page.locator('canvas.loaded');
	const at = await room.getAttribute('data-x');
	await game.getByRole('button', { name: /Start walk/ }).click();
	await page.keyboard.down('ArrowRight');
	await page.keyboard.press('Space');
	await expect(game).toContainText('Side streets');
	await page.keyboard.up('ArrowRight');
	await page.keyboard.press('p');
	await expect(game.getByRole('heading')).toHaveText('Paused');
	await expect(room).toHaveAttribute('data-x', at!);
	await page.keyboard.press('Escape');
	await expect(game).toHaveCount(0);
	await expect(room).toBeFocused();
	await expect(page.locator('.room-hint')).toContainText('Press E to play');
	await page.keyboard.press('e');
	await expect(game).toBeVisible();
});

test('tapping the flat Switch on mobile opens Last Light', async ({ browser }) => {
	const context = await browser.newContext({
		viewport: { width: 390, height: 844 },
		hasTouch: true,
		isMobile: true,
		reducedMotion: 'reduce'
	});
	const page = await context.newPage();
	await openRoom(page);
	const point = await page.evaluate(
		({ x, height, z }) =>
			(window as unknown as { __room: { project(p: number[]): Anchor } }).__room.project([
				x,
				height + 0.06,
				z
			]),
		GAME_TABLE
	);
	await page.touchscreen.tap(point.x, point.y);
	await expect(page.getByRole('dialog', { name: 'Last Light' })).toBeVisible();
	await context.close();
});
