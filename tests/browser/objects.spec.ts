import { test, expect, type Page } from '@playwright/test';
import { FINDER_FRAME, MIRROR } from '../../src/lib/world/layout';

test.use({
	viewport: { width: 390, height: 844 },
	hasTouch: true,
	isMobile: true,
	reducedMotion: 'reduce',
	trace: { mode: 'retain-on-failure', screenshots: false }
});

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function station(page: Page, name: string) {
	await button(page, 'Room menu').tap();
	await page
		.getByRole('navigation', { name: 'In the room', exact: true })
		.getByRole('link', { name, exact: true })
		.tap();
	await expect(page.locator('dialog.sheet[open]')).toBeVisible();
}
async function close(page: Page) {
	await button(page, 'Close and return to the room').tap();
	await expect(page.locator('dialog.sheet[open]')).toHaveCount(0);
}

test('compose with both lenses, download and pin a local photo across visits in the same tab', async ({
	page
}) => {
	await page.goto('/world#camera');
	await button(page, 'Take a photo in the room').tap();
	const finder = page.getByRole('dialog', { name: 'Camera viewfinder' });
	const zoom = finder.getByRole('slider');
	await zoom.fill('55');
	await expect(finder).toContainText('55 mm');
	await button(page, 'Pan right').tap();
	await button(page, 'Viltrox 35 mm').tap();
	await expect(zoom).toHaveCount(0);
	await button(page, 'Take photo').tap();
	const photo = finder.getByRole('img');
	await expect(photo).toHaveJSProperty('naturalWidth', 1440);
	const prime = await photo.getAttribute('src');
	await button(page, 'Retake').tap();
	await button(page, 'Fuji 18–55 mm').tap();
	await expect(zoom).toHaveValue('55');
	await button(page, 'Take photo').tap();
	await expect(photo).toHaveJSProperty('naturalHeight', 960);
	const shot = await photo.getAttribute('src');
	expect(shot).not.toEqual(prime);
	expect(shot).toMatch(/^data:image\/jpeg;base64,/);
	const download = page.waitForEvent('download');
	await finder.getByRole('link', { name: 'Download' }).click();
	expect((await download).suggestedFilename()).toBe('adityas-room-55mm.jpg');
	await button(page, 'Pin to corkboard').tap();
	await expect(finder.getByRole('status')).toContainText('Pinned');
	await page.keyboard.press('Escape');
	await expect(finder).toBeHidden();
	await close(page);
	await station(page, 'Community & speaking');
	const pin = page.getByAltText('Your photograph of the room');
	await expect(pin).toHaveJSProperty('naturalWidth', 1440);
	await page.reload();
	await expect(pin).toHaveJSProperty('naturalWidth', 1440);
	expect((await pin.getAttribute('src')) === shot).toBe(true);
	await button(page, 'Unpin').tap();
	await expect(pin).toHaveCount(0);
});

test('photography excludes the character from both the viewfinder and the shutter', async ({
	page
}) => {
	await page.goto('/world?diagnostics=1#camera');
	await expect(page.locator('canvas.loaded')).toBeVisible();
	await page.evaluate(() =>
		Reflect.get(window, '__room').setDebugOverrides({
			holiday: 'none',
			weather: 'clear',
			lighting: 'day'
		})
	);
	const result = await page.evaluate((frameScale) => {
		const room = Reflect.get(window, '__room');
		const saved = room.snapshot();
		const canvas = document.createElement('canvas');
		const composition = { mm: 18, yaw: 0.88, pitch: -0.22 };
		function render(frameScale: number, width: number, height: number) {
			canvas.width = width;
			canvas.height = height;
			room.compose(canvas, { ...composition, frameScale });
			return canvas.toDataURL();
		}
		try {
			// First put the character directly in front of the lens, then behind it.
			room.restore({ x: 0.15, z: 0.25, heading: Math.PI });
			const preview = render(frameScale, 720, 480);
			const photo = render(1, 1440, 960);
			room.restore({ x: 1.5, z: 2.2, heading: 0 });
			return {
				samePreview: preview === render(frameScale, 720, 480),
				samePhoto: photo === render(1, 1440, 960)
			};
		} finally {
			room.restore(saved);
			room.putAway();
		}
	}, FINDER_FRAME);
	expect(result).toEqual({ samePreview: true, samePhoto: true });
});

test('photography can show the character in the mirror but not outside the glass', async ({
	page
}) => {
	await page.goto('/world?diagnostics=1#camera');
	await expect(page.locator('canvas.loaded')).toBeVisible();
	const changes = await page.evaluate(
		async (mirror) => {
			const room = Reflect.get(window, '__room');
			room.setDebugOverrides({ holiday: 'none', weather: 'clear', lighting: 'day' });
			const saved = room.snapshot();
			const canvas = document.createElement('canvas');
			canvas.width = 360;
			canvas.height = 240;
			const ctx = canvas.getContext('2d')!;
			async function render(pose: { x: number; z: number; heading: number }) {
				room.restore(pose);
				// Let the overview update its mirror texture before taking the photo.
				await new Promise<void>((resolve) =>
					requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
				);
				room.compose(canvas, { mm: 45, yaw: -0.025, pitch: -0.14, frameScale: 1 });
				return {
					glass: ctx.getImageData(140, 40, 80, 160).data,
					left: ctx.getImageData(0, 0, 100, 240).data,
					right: ctx.getImageData(250, 0, 110, 240).data
				};
			}
			function difference(a: Uint8ClampedArray, b: Uint8ClampedArray) {
				let total = 0;
				for (let i = 0; i < a.length; i++) total += Math.abs(a[i] - b[i]);
				return total / a.length;
			}
			try {
				const reflected = await render({ x: mirror.x, z: mirror.z + 0.84, heading: Math.PI });
				const empty = await render({ x: -0.6, z: 1.8, heading: 0 });
				return {
					glass: difference(reflected.glass, empty.glass),
					left: difference(reflected.left, empty.left),
					right: difference(reflected.right, empty.right)
				};
			} finally {
				room.restore(saved);
				room.putAway();
			}
		},
		{ x: MIRROR.x, z: MIRROR.z }
	);
	expect(changes.glass).toBeGreaterThan(5);
	expect(changes.left).toBeLessThan(1);
	expect(changes.right).toBeLessThan(1);
});

test('the desk remembers pages and projects and the window only plays audio on request', async ({
	page
}) => {
	await page.goto('/world#notebook');
	await button(page, 'Next essay').tap();
	await expect(page.locator('.turn')).toContainText('2 / 3');
	await button(page, 'Laptop').tap();
	await button(page, 'Projects').tap();
	const projects = page.getByLabel('Project on the laptop');
	await expect(projects).toBeFocused();
	await expect(projects).toBeInViewport({ ratio: 1 });
	await projects.selectOption({ label: 'AI Crystal Ball' });
	await expect(page.locator('.laptop')).toContainText('GitHub profile');
	await button(page, 'Notebook').tap();
	await expect(page.locator('.turn')).toContainText('2 / 3');
	await button(page, 'Laptop').tap();
	await expect(page.locator('.laptop')).toContainText('GitHub profile');
	await close(page);
	await station(page, 'Now');
	await button(page, 'Rain on the glass · Off').tap();
	await expect(button(page, 'Rain sounds · Off')).toHaveAttribute('aria-pressed', 'false');
	await button(page, 'Rain sounds · Off').tap();
	await button(page, 'Rain sounds · On').tap();
	await close(page);
	await station(page, 'Now');
	await expect(button(page, 'Rain on the glass · On')).toHaveAttribute('aria-pressed', 'true');
});

test('inspect a card, turn over a game case and explore the suitcase', async ({ page }) => {
	await page.goto('/world#shelf');
	await button(page, 'Inspect Blastoise').tap();
	await expect(page.getByRole('dialog', { name: 'Blastoise', exact: true })).toBeVisible();
	await button(page, 'Put back ×').tap();
	await button(page, 'Games').tap();
	await button(page, 'Inspect The Saboteur').tap();
	await button(page, 'Show back cover').tap();
	await expect(page.getByText(/Occupied Paris/)).toBeVisible();
	await page.keyboard.press('Escape');
	await close(page);
	await button(page, 'Room menu').tap();
	await page.getByText('Little things in the room', { exact: true }).tap();
	await page.locator('.little-things li').filter({ hasText: 'Suitcase' }).getByRole('button').tap();
	const bag = page.getByRole('dialog', { name: 'Suitcase' });
	await expect(bag.locator('img')).toHaveCount(2);
	await button(page, 'London').tap();
	await expect(bag).toContainText('Overcoming stage fright');
	await button(page, 'Atlanta').tap();
	await expect(bag.getByText('See the slides', { exact: false })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.locator('canvas.loaded')).toBeFocused();
});

test('a portrait walk follows the character until overview is selected', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.goto('/world');
	const name = page.locator('.top .identity');
	await expect(button(page, 'Closer')).toBeVisible();
	await expect(name).toBeVisible();
	const header = await page.locator('.top').boundingBox();
	await page.keyboard.down('ArrowUp');
	await expect(button(page, 'Overview')).toBeVisible();
	await page.keyboard.up('ArrowUp');
	await expect(name).toBeHidden();
	expect(await page.locator('.top').boundingBox()).toEqual(header);
	await button(page, 'Overview').tap();
	await expect(button(page, 'Follow')).toBeVisible();
	await expect(name).toBeVisible();
	await button(page, 'Follow').tap();
	await expect(name).toBeHidden();
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await expect(button(page, 'Follow')).toBeHidden();
	await expect(name).toBeVisible();
});

test('mobile Shoot opens a full-screen camera directly, with one step to the room or gallery', async ({
	page
}) => {
	await page.goto('/world#camera');
	await close(page);
	const shoot = button(page, 'Shoot · Photography');
	await shoot.tap();
	const camera = page.getByRole('dialog', { name: 'Camera viewfinder' });
	await expect(camera).toBeVisible();
	await expect(page.locator('dialog.sheet[open]')).toHaveCount(0);
	await expect(button(page, 'Take photo')).toBeInViewport({ ratio: 1 });
	expect((await camera.boundingBox())?.height).toBe(844);
	await button(page, 'Take photo').tap();
	await expect(camera.getByRole('img')).toHaveJSProperty('naturalWidth', 1440);
	await button(page, 'Close ×').tap();
	await expect(page.locator('dialog[open]')).toHaveCount(0);
	await expect(shoot).toBeVisible();
	await shoot.tap();
	await expect(camera).toBeVisible();
	await page.goBack();
	await expect(shoot).toBeVisible();
	await page.goForward();
	await expect(camera).toBeVisible();
	for (const [width, height] of [
		[320, 568],
		[844, 390]
	]) {
		await page.setViewportSize({ width, height });
		await expect(button(page, 'Take photo')).toBeInViewport({ ratio: 1 });
		await expect(button(page, 'Gallery')).toBeInViewport({ ratio: 1 });
	}
	await button(page, 'Gallery').tap();
	await expect(camera).toBeHidden();
	await expect(page.getByRole('heading', { name: 'Fujifilm X-T30 II' })).toBeVisible();
	await close(page);
	await expect(shoot).toBeVisible();
});

test('a mobile reader can reveal the room or expand without reopening or losing its place', async ({
	page
}) => {
	await page.goto('/world#corkboard');
	const sheet = page.locator('dialog.sheet[open]');
	await expect(sheet).toBeVisible();
	const height = async () => (await sheet.boundingBox())!.height;
	const initial = await height();
	await sheet.evaluate((el) => (el.scrollTop = 180));
	const up = button(page, 'Show more text');
	const down = button(page, 'Show more of the room');
	await down.tap();
	await expect.poll(height).toBeLessThan(320);
	await expect(down).toBeDisabled();
	await up.tap();
	await expect.poll(height).toBeCloseTo(initial, 0);
	await up.tap();
	await expect.poll(height).toBeGreaterThan(800);
	await expect(up).toBeDisabled();
	await expect(sheet).toHaveJSProperty('scrollTop', 180);
	await close(page);
	await station(page, 'Community & speaking');
	await expect.poll(height).toBeCloseTo(initial, 0);
	await expect(sheet).toHaveJSProperty('scrollTop', 180);
});

test('swiping the header moves one step and never activates the button underneath', async ({
	page
}) => {
	await page.goto('/world#corkboard');
	const sheet = page.locator('dialog.sheet[open]');
	await expect(sheet).toBeVisible();
	const input = await page.context().newCDPSession(page);
	const header = sheet.locator('.sheet-top');
	const closeButton = button(page, 'Close and return to the room');
	const height = async () => (await sheet.boundingBox())!.height;
	const initial = await height();
	async function swipe(distance: number, from = header) {
		const box = (await from.boundingBox())!;
		const x = box.x + box.width / 2;
		const y = box.y + box.height / 2;
		await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
		for (const fraction of [0.5, 1]) {
			await input.send('Input.dispatchTouchEvent', {
				type: 'touchMove',
				touchPoints: [{ x, y: y + distance * fraction }]
			});
		}
		await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
		await expect(sheet).toBeVisible();
	}
	await swipe(12);
	expect(await height()).toBeCloseTo(initial, 0);
	await swipe(80, closeButton);
	await expect.poll(height).toBeLessThan(320);
	await swipe(-80);
	await expect.poll(height).toBeCloseTo(initial, 0);
	await swipe(-80, closeButton);
	await expect.poll(height).toBeGreaterThan(800);
	await close(page);
	await input.detach();
});

test('the mobile JPEG matches the outlined area, excluding the dark margin', async ({ page }) => {
	await page.goto('/world#camera');
	await close(page);
	await button(page, 'Shoot · Photography').tap();
	const camera = page.getByRole('dialog', { name: 'Camera viewfinder' });
	for (const [width, height, prime] of [
		[390, 698, false],
		[844, 390, true]
	] as const) {
		await page.setViewportSize({ width, height });
		if (prime) await button(page, 'Viltrox 35 mm').tap();
		else await camera.getByRole('slider').fill('18');
		await button(page, 'Pan right').tap();
		const frame = await camera.locator('.capture-frame').boundingBox();
		expect(frame).toBeTruthy();
		const view = await camera.locator('canvas').boundingBox();
		expect(frame!.width / view!.width).toBeCloseTo(5 / 6, 2);
		await button(page, 'Take photo').tap();
		const photo = camera.getByRole('img');
		await expect(photo).toHaveJSProperty('naturalWidth', 1440);
		// Compare downsampled pixels so JPEG compression and edge antialiasing
		// don't matter. Use the actual CSS outline measured before the shutter.
		const error = await camera.evaluate(
			(el, { view, frame }) => {
				const preview = el.querySelector('canvas')!;
				const image = el.querySelector('img')!;
				const sample = document.createElement('canvas');
				sample.width = 60;
				sample.height = 40;
				const ctx = sample.getContext('2d')!;
				ctx.imageSmoothingQuality = 'high';
				ctx.drawImage(image, 0, 0, 60, 40);
				const jpeg = ctx.getImageData(0, 0, 60, 40).data;
				const x = preview.width / view.width;
				const y = preview.height / view.height;
				ctx.drawImage(
					preview,
					(frame.x - view.x) * x,
					(frame.y - view.y) * y,
					frame.width * x,
					frame.height * y,
					0,
					0,
					60,
					40
				);
				const crop = ctx.getImageData(0, 0, 60, 40).data;
				return jpeg.reduce((sum, p, i) => sum + Math.abs(p - crop[i]), 0) / jpeg.length;
			},
			{ frame: frame!, view: view! }
		);
		expect(error).toBeLessThan(5);
		await button(page, 'Retake').tap();
	}
});

test('the window follows Bengaluru weather, honors manual changes and recovers offline', async ({
	page
}) => {
	await page.clock.install();
	let raining: boolean | null = true;
	await page.route('**/world/weather', (route) =>
		route.fulfill({ json: { raining, refreshIn: 900000 } })
	);
	await page.goto('/world#window');
	const conditions = page.locator('.conditions');
	await expect(conditions).toContainText('Rain in Bengaluru');
	const on = button(page, 'Rain on the glass · On');
	const off = button(page, 'Rain on the glass · Off');
	await expect(on).toBeVisible();
	await expect(button(page, 'Rain sounds · Off')).toBeVisible();
	raining = false;
	await page.clock.fastForward('15:01');
	await expect(conditions).toContainText('No rain in Bengaluru');
	await off.tap();
	await page.reload();
	await expect(on).toBeVisible();
	await button(page, 'Use Bengaluru weather').tap();
	// Off is also visible while the reading is pending. Wait for the next poll to be scheduled.
	await expect(conditions).toContainText('No rain in Bengaluru');
	await expect(off).toBeVisible();
	raining = null;
	await page.clock.fastForward('15:01');
	await expect(conditions).toContainText('weather unavailable');
	raining = true;
	await page.clock.fastForward('15:01');
	await expect(on).toBeVisible();
	await expect(button(page, 'Rain sounds · Off')).toBeVisible();
});

for (const { wall, yaw, asset } of [
	{ wall: 'front', yaw: 2.436, asset: 'wall-note.webp' },
	{ wall: 'right', yaw: -0.99, asset: 'wall-note-curiosity.webp' }
]) {
	test(`the hidden handwritten note on the ${wall} wall appears in the viewfinder and captured photo`, async ({
		page
	}) => {
		// Face each otherwise cutaway wall with the standard zoom lens.
		await page.addInitScript(
			(yaw) => sessionStorage.setItem('room-visit', JSON.stringify({ yaw, pitch: 0.02, zoom: 23 })),
			yaw
		);
		const texture = page.waitForResponse((response) => response.url().endsWith('/room/' + asset));
		await page.goto('/world?diagnostics=1#camera');
		expect((await texture).ok()).toBe(true);
		await page.evaluate(() =>
			Reflect.get(window, '__room').setDebugOverrides({
				holiday: 'none',
				weather: 'clear',
				lighting: 'day'
			})
		);
		await button(page, 'Take a photo in the room').tap();
		const finder = page.getByRole('dialog', { name: 'Camera viewfinder' });
		// This crop is entirely plaster in the camera pose above. The dark ink
		// should occupy a measurable portion of it, regardless of render resolution.
		async function inkFraction(capture: boolean) {
			return finder.locator(capture ? 'img' : 'canvas').evaluate((element) => {
				const canvas = document.createElement('canvas');
				canvas.width = 360;
				canvas.height = 240;
				const context = canvas.getContext('2d')!;
				context.drawImage(element as HTMLImageElement | HTMLCanvasElement, 0, 0, 360, 240);
				const pixels = context.getImageData(104, 67, 115, 96).data;
				const lightness = [];
				for (let i = 0; i < pixels.length; i += 4)
					lightness.push((pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3);
				const sorted = lightness.slice().sort((a, b) => a - b);
				const plaster = sorted[Math.floor(sorted.length * 0.9)];
				return lightness.filter((value) => value < plaster * 0.65).length / lightness.length;
			});
		}
		await expect.poll(() => inkFraction(false)).toBeGreaterThan(0.02);
		await button(page, 'Take photo').tap();
		await expect(finder.getByRole('img')).toHaveJSProperty('naturalWidth', 1440);
		await expect.poll(() => inkFraction(true)).toBeGreaterThan(0.02);
	});
}
