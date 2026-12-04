import { test, expect, type BrowserContext } from '@playwright/test';

const modeCookie = async (context: BrowserContext) =>
	(await context.cookies()).find((cookie) => cookie.name === 'mode')?.value;

test('the first visit loads the room behind the welcome, which entering reveals', async ({
	page,
	context
}) => {
	const response = await page.goto('/');
	expect(response?.headers()['vary']).toContain('Cookie');
	const welcome = page.getByRole('dialog', { name: 'Come spend a minute in my world.' });
	const enter = welcome.getByRole('link', { name: 'Enter the room' });
	await expect(page.locator('dialog:modal')).toHaveCount(1);
	await expect(enter).toBeFocused();
	await expect(welcome).toHaveAccessibleDescription(/a room you can walk around\. Use WASD/);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(
		'Come spend a minute in my world.'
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
	await expect(page.locator('canvas')).toHaveClass(/\bloaded\b/);
	await expect(welcome).toHaveCount(0);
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
	const welcome = page.getByRole('dialog', { name: /Come spend a minute/ });
	await welcome.getByRole('link', { name: 'Enter the room' }).click();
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
		await page.goto('/');
		const welcome = page.getByRole('dialog', { name: /Come spend a minute/ });
		await expect(welcome).toHaveAccessibleDescription(
			/walk around\. Tap the floor or drag the stick/
		);
		await expect(welcome.getByText(/WASD/)).toBeHidden();
	} finally {
		await context.close();
	}
});

test('the welcome index link and the room switch set the preferred view', async ({
	page,
	context
}) => {
	const scripts: string[] = [];
	await page.goto('/');
	await page.getByRole('dialog').getByRole('link', { name: 'See it on paper' }).click();
	await expect(page).toHaveURL(/\/index$/);
	expect(await modeCookie(context)).toBe('index');
	// The welcome loaded the room, so check the saved index view in a fresh page.
	await page.close();
	page = await context.newPage();
	page.on('response', async (response) => {
		if (response.request().resourceType() === 'script')
			scripts.push(await response.text().catch(() => '')); // A later navigation can discard a response body.
	});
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
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aditya Oberai’s room');
	await expect(page.getByRole('dialog', { name: /Come spend a minute/ })).toHaveCount(0);
});

test('Escape closes the welcome and saves the room preference', async ({ page, context }) => {
	await page.goto('/');
	await expect(page.locator('dialog:modal')).toHaveCount(1);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog', { name: /Come spend a minute/ })).toHaveCount(0);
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
				mode === 'unset' ? 'Come spend a minute' : 'bring people together'
			);
		}
	});
}
