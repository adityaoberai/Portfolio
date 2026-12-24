import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });

test('the door hints at the blank page, and notes stay off the corkboard', async ({ page }) => {
	await page.goto('/world#door');
	await expect(page.getByRole('dialog')).toContainText('a page blank in the notebook');
	await page.goto('/world#notebook');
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
	const shortcut = page.getByRole('button', { name: 'Leave a note' });
	await expect(shortcut).toBeInViewport();
	await shortcut.tap();
	await expect(section).toBeFocused();
	await expect(input).toBeInViewport({ ratio: 1 });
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
	await expect(page.getByText('Your note is tucked away.', { exact: false })).toBeVisible();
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
