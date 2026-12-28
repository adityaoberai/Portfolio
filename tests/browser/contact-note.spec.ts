import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });

test('the sticky on the door opens a private note that stays off the corkboard', async ({
	page
}) => {
	await page.goto('/world?diagnostics=1');
	await expect(page.locator('canvas')).toHaveClass(/loaded/);
	const sticky = await page.evaluate(() =>
		(
			window as unknown as { __room: { project(p: number[]): { x: number; y: number } } }
		).__room.project([-3.433, 1.5, 2.5])
	);
	await page.touchscreen.tap(sticky.x, sticky.y);
	await expect(page.getByRole('heading', { name: 'Contact', exact: true })).toBeVisible();
	const requests: unknown[] = [];
	await page.route('**/world/note', async (route) => {
		requests.push(route.request().postDataJSON());
		await route.fulfill({ status: requests.length === 1 ? 503 : 204 });
	});
	const input = page.getByRole('textbox', { name: 'Leave me a private note' });
	const send = page.getByRole('button', { name: 'Send private note' });
	const section = page.getByRole('region', { name: 'Leave me a private note' });
	await expect(section).toBeVisible();
	await expect(input).toBeVisible();
	await expect(input).toBeInViewport();
	await input.fill('   ');
	await send.tap();
	await expect(page.getByRole('alert')).toContainText('few words');
	await input.fill('');
	await input.pressSequentially('We were here');
	await send.tap();
	await expect(page.getByRole('alert')).toContainText('try again');
	await expect(input).toHaveValue('We were here');
	await page.getByLabel('Name (optional)').fill('Sam');
	await page.getByLabel('Email (optional)').fill('sam@example.org');
	await send.tap();
	await expect(page.getByText('Thanks for writing!', { exact: false })).toBeVisible();
	expect(requests).toEqual([
		{ message: 'We were here' },
		{ message: 'We were here', name: 'Sam', email: 'sam@example.org' }
	]);
	await expect(input).toHaveCount(0);
	await page.goto('/world#corkboard');
	await expect(page.getByRole('dialog')).toBeVisible();
	await expect(page.locator('body')).not.toContainText('We were here');
	expect(await page.evaluate(() => JSON.stringify([sessionStorage, localStorage]))).not.toMatch(
		/We were here|sam@example/
	);
});

test('Writing has no note form, and the Index contact page accepts an anonymous note', async ({
	page
}) => {
	await page.goto('/world#notebook');
	await expect(page.getByRole('heading', { name: 'Pages from the notebook' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Leave a note' })).toHaveCount(0);
	await expect(page.locator('textarea')).toHaveCount(0);
	await page.goto('/index');
	await page.locator('.intro-links').getByRole('link', { name: 'Get in touch' }).click();
	await expect(page).toHaveURL(/\/contact$/);
	const submissions: unknown[] = [];
	await page.route('**/world/note', async (route) => {
		submissions.push(route.request().postDataJSON());
		await route.fulfill({ status: 204 });
	});
	await page
		.getByRole('textbox', { name: 'Leave me a private note' })
		.fill('  Hello from the Index!  ');
	await page.getByRole('button', { name: 'Send private note' }).click();
	await expect(page.getByText('Thanks for writing!', { exact: false })).toBeVisible();
	expect(submissions).toEqual([{ message: 'Hello from the Index!' }]);
});

test('the note endpoint has no reader and rejects invalid requests before storage', async ({
	request
}) => {
	const path = '/world/note';
	expect((await request.get(path)).status()).toBe(405);
	for (const data of [
		{ message: '  ' },
		{ message: 'a'.repeat(2001) },
		{ message: 'x', email: 'invalid' },
		{ message: 'x', name: 42 }
	]) {
		const result = await request.post(path, { data });
		expect(result.status()).toBe(400);
		expect(await result.text()).toBe('');
	}
	expect(
		(
			await request.post(path, {
				headers: { origin: 'https://example.org' },
				data: { message: 'x' }
			})
		).status()
	).toBe(403);
});
