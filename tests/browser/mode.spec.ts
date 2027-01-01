import { test, expect, type BrowserContext } from '@playwright/test';

const modeCookie = async (context: BrowserContext) =>
	(await context.cookies()).find((cookie) => cookie.name === 'mode')?.value;

test('the first visit loads the room behind the welcome, which entering reveals', async ({
	page,
	context
}) => {
	const response = await page.goto('/');
	expect(response?.headers()['vary']).toContain('Cookie');
	const welcome = page.getByRole('dialog', { name: "Hi, I'm Aditya. Welcome to my world :)" });
	const enter = welcome.getByRole('link', { name: 'Explore the 3D room' });
	await expect(page.locator('dialog[open][aria-labelledby="welcome-title"]')).toHaveCount(1);
	await expect(enter).toBeFocused();
	expect(await welcome.evaluate((element) => element.matches(':modal'))).toBe(false);
	await expect(welcome).toHaveAccessibleDescription(
		/somewhere in this room\. Click the room to start, or use WASD or the arrow keys/
	);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(
		"Hi, I'm Aditya. Welcome to my world :)"
	);
	// The room loads behind the welcome without a loading card or a saved preference.
	await expect(page.locator('canvas')).toHaveClass(/\bloaded\b/);
	await expect(welcome).toBeVisible();
	await expect(page.getByText('Opening the room…')).toHaveCount(0);
	expect(await modeCookie(context)).toBeUndefined();

	await enter.click();
	await expect(welcome).toHaveCount(0);
	await expect(page).toHaveURL(/\/$/);
	await expect(page.locator('canvas')).toBeFocused();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aditya Oberai’s room');
	await expect(page.getByRole('button', { name: 'Room menu', exact: true })).toBeVisible();
	await expect.poll(() => modeCookie(context)).toBe('world');
	await page.goto('/');
	const returning = page.getByRole('dialog', { name: 'Welcome back to my world :)' });
	await expect(page.locator('canvas')).toHaveClass(/\bloaded\b/);
	await expect(returning).toBeVisible();
	await expect(returning.getByRole('link', { name: 'Explore the 3D room' })).toBeVisible();
	await expect(returning.getByRole('link', { name: 'View portfolio' })).toBeVisible();
});

test('entering before the room is ready keeps the welcome up as its loading state', async ({
	page
}) => {
	// Hold the scene's script until the visitor has asked to enter.
	let release!: () => void;
	const held = new Promise<void>((resolve) => (release = resolve));
	await page.route(/\/_app\/immutable\/.*\.js$/, async (route) => {
		const response = await route.fetch();
		if ((await response.text()).includes('WebGLRenderer')) await held;
		await route.fulfill({ response });
	});
	await page.goto('/');
	const welcome = page.getByRole('dialog', { name: /Welcome to my world/ });
	// Wait for hydration to attach the Enter handler while the scene is still held.
	const enter = welcome.getByRole('link', { name: 'Explore the 3D room' });
	await expect(enter).toBeFocused();
	await enter.click();
	await expect(welcome.getByRole('link', { name: 'Opening the room…' })).toBeVisible();
	await expect(welcome.getByRole('status')).toHaveText('Opening the room…');
	release();
	await expect(welcome).toHaveCount(0);
	await expect(page.locator('canvas')).toBeFocused();
});

test('the welcome explains touch controls where the joystick appears', async ({ browser }) => {
	const context = await browser.newContext({
		viewport: { width: 390, height: 844 },
		hasTouch: true,
		isMobile: true
	});
	try {
		const page = await context.newPage();
		await page.goto('/?diagnostics=1');
		const welcome = page.getByRole('dialog', { name: /Welcome to my world/ });
		await expect(welcome).toHaveAccessibleDescription(
			/somewhere in this room\. Tap the floor to walk around/
		);
		await expect(welcome.getByText(/WASD/)).toBeHidden();
		const canvas = page.locator('canvas');
		await expect(canvas).toHaveClass(/\bloaded\b/);
		const point = await page.evaluate(() =>
			Reflect.get(window, '__room').project([-0.65, 0, 1.65])
		);
		await page.touchscreen.tap(point.x, point.y);
		await expect(welcome).toHaveCount(0);
		await expect(page.getByRole('link', { name: 'View portfolio' })).toBeVisible();
	} finally {
		await context.close();
	}
});

test('a place in the welcome walks into the room and opens it there', async ({ page, context }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/');
	const welcome = page.getByRole('dialog', { name: /Welcome to my world/ });
	const places = welcome.getByRole('navigation', { name: 'Or go straight to' });
	await expect(places.getByRole('link')).toHaveText([
		'Work & build',
		'Writing',
		'Community & speaking',
		'Photography',
		'About',
		'Contact'
	]);
	const photography = places.getByRole('link', { name: 'Photography' });
	await expect(photography).toHaveAttribute('href', '/world#camera');
	await expect(page.locator('canvas')).toHaveClass(/\bloaded\b/);
	await photography.click();
	await expect(welcome).toHaveCount(0);
	await expect(page.getByRole('heading', { name: 'Fujifilm X-T30 II', exact: true })).toBeVisible();
	await expect(page).toHaveURL(/\/#camera$/);
	await expect.poll(() => modeCookie(context)).toBe('world');
});

test('the welcome links to the index, which becomes the preferred view', async ({
	page,
	context
}) => {
	await page.goto('/');
	await page
		.getByRole('dialog', { name: /Welcome to my world/ })
		.getByRole('link', { name: 'View portfolio' })
		.click();
	await expect(page).toHaveURL(/\/index$/);
	expect(await modeCookie(context)).toBe('index');
});

test('the index and the room switch set the preferred view', async ({ page, context }) => {
	const scripts: string[] = [];
	page.on('response', async (response) => {
		if (response.request().resourceType() === 'script')
			scripts.push(await response.text().catch(() => '')); // A later navigation can discard a response body.
	});
	await page.goto('/index');
	expect(await modeCookie(context)).toBe('index');
	await page.goto('/');
	await expect(page.getByRole('heading', { level: 1 })).toContainText('bring people together');
	await expect(
		page
			.getByRole('navigation', { name: 'Explore another way' })
			.getByRole('link', { name: 'Step into my room' })
	).toBeVisible();
	await page.waitForLoadState('networkidle');
	expect(scripts.some((script) => script.includes('WebGLRenderer'))).toBe(false);

	// Client-side navigation through the switch also updates the preference.
	await page
		.getByRole('navigation', { name: 'Explore another way' })
		.getByRole('link', { name: 'Step into my room' })
		.click();
	await expect(page).toHaveURL(/\/world$/);
	await expect.poll(() => modeCookie(context)).toBe('world');
	await page.goto('/');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome back to my world :)');
});

test('Escape closes the welcome and saves the room preference', async ({ page, context }) => {
	await page.goto('/');
	await expect(page.getByRole('link', { name: 'Explore the 3D room' })).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog', { name: /Welcome to my world/ })).toHaveCount(0);
	await expect(page).toHaveURL(/\/$/);
	await expect.poll(() => modeCookie(context)).toBe('world');
});

for (const mode of ['unset', 'index', 'world'] as const) {
	test(`a legacy station link opens the camera and preserves the ${mode} preference`, async ({
		page,
		context
	}) => {
		if (mode !== 'unset') await page.goto(`/${mode}`);
		await page.goto('/#camera');
		await expect(page).toHaveURL(mode === 'world' ? /\/#camera$/ : /\/world\?keep-mode=1#camera$/);
		await expect(
			page.getByRole('heading', { name: 'Fujifilm X-T30 II', exact: true })
		).toBeVisible();
		expect(await modeCookie(context)).toBe(mode === 'unset' ? undefined : mode);

		if (mode !== 'world') {
			await page.goto('/');
			await expect(page.getByRole('heading', { level: 1 })).toContainText(
				mode === 'unset' ? 'Welcome to my world' : 'bring people together'
			);
		}
	});
}

test('clicking the visible room dismisses the welcome and starts walking on that click', async ({
	page,
	context
}) => {
	await page.goto('/?diagnostics=1');
	const canvas = page.locator('canvas');
	await expect(canvas).toHaveClass(/\bloaded\b/);
	const welcome = page.getByRole('dialog', { name: /Welcome to my world/ });
	const start = Number(await canvas.getAttribute('data-x'));
	const point = await page.evaluate(() => Reflect.get(window, '__room').project([-0.65, 0, 1.65]));
	await page.mouse.click(point.x, point.y);
	await expect(welcome).toHaveCount(0);
	await expect
		.poll(async () => Number(await canvas.getAttribute('data-x')))
		.toBeLessThan(start - 0.2);
	await expect.poll(() => modeCookie(context)).toBe('world');
	await page.reload();
	await expect(page.getByRole('dialog', { name: 'Welcome back to my world :)' })).toBeVisible();
	await expect(canvas).toHaveClass(/\bloaded\b/);
	await page.keyboard.press('ArrowLeft');
	await expect(page.getByRole('dialog', { name: 'Welcome back to my world :)' })).toHaveCount(0);
	await expect(page.getByRole('navigation', { name: 'Explore another way' })).toBeVisible();
	await page.getByRole('link', { name: 'View portfolio' }).click();
	await expect(page).toHaveURL(/\/index$/);
	await expect.poll(() => modeCookie(context)).toBe('index');
});
