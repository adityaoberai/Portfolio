import { test, expect } from '@playwright/test';
import { HOLIDAYS } from '../../src/lib/world/holidays';
import { DEBUG_KEYWORD } from '../../src/lib/world/debug';
import { CHARACTER_RADIUS, CHRISTMAS_TREE } from '../../src/lib/world/layout';
test.use({ reducedMotion: 'reduce' });

test('every holiday loads within the geometry budget; the window remains reachable at Christmas', async ({
	page
}) => {
	test.setTimeout(180_000);
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	for (const holiday of HOLIDAYS) {
		await page.goto(`/world?diagnostics=1&holiday=${holiday}`);
		const canvas = page.locator('canvas.loaded');
		await expect(canvas).toHaveAttribute('data-holiday', holiday);
		const stats = await page.locator('output').first().innerText();
		expect(Number(stats.match(/(\d+) triangles/)?.[1]), holiday).toBeLessThan(15000);
	}
	await page.evaluate(() =>
		(window as unknown as { __room: { visit(id: string): void } }).__room.visit('window')
	);
	await expect(page.getByRole('heading', { name: 'Right now', exact: true })).toBeVisible();
	const z = Number(await page.locator('canvas.loaded').getAttribute('data-z'));
	expect(z).toBeGreaterThan(CHRISTMAS_TREE.z + CHRISTMAS_TREE.halfZ + CHARACTER_RADIUS - 0.002);
	expect(errors).toEqual([]);
});

test('birthday switches to Christmas at Bengaluru midnight on mobile', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.clock.install({ time: new Date('2027-12-23T18:29:55Z') });
	await page.goto('/world?diagnostics=1');
	const canvas = page.locator('canvas.loaded');
	await expect(canvas).toHaveAttribute('data-holiday', 'birthday');
	await page.clock.fastForward(20000);
	await expect(canvas).toHaveAttribute('data-holiday', 'christmas');
});

test('keyword opens the general debug panel, previews update in place and reset is live', async ({
	page
}) => {
	await page.clock.setFixedTime(new Date('2027-06-01T06:00:00Z'));
	await page.goto('/world');
	const canvas = page.locator('canvas.loaded');
	await expect(canvas).toBeVisible();
	const debug = page.getByRole('region', { name: 'Room debug' });
	await expect(debug).toHaveCount(0);
	await canvas.focus();
	const x = await canvas.getAttribute('data-x'),
		z = await canvas.getAttribute('data-z');
	await page.keyboard.type(DEBUG_KEYWORD);
	await expect(debug).toBeVisible();
	await debug.getByLabel('Holiday', { exact: true }).selectOption('christmas');
	await expect(canvas).toHaveAttribute('data-holiday', 'christmas');
	await debug.getByLabel('Lighting', { exact: true }).selectOption('night');
	await expect(canvas).toHaveAttribute('data-sky', 'night');
	await debug.getByLabel('Weather', { exact: true }).selectOption('rain');
	await expect(canvas).toHaveAttribute('data-rain', 'true');
	await debug.getByLabel('Rendering diagnostics').check();
	await expect(page.locator('output').first()).toContainText('triangles');
	await expect(canvas).toHaveAttribute('data-x', x!);
	await expect(canvas).toHaveAttribute('data-z', z!);
	await debug.getByRole('button', { name: 'Reset all overrides' }).click();
	await expect(canvas).toHaveAttribute('data-holiday', '');
	await expect(canvas).toHaveAttribute('data-sky', 'day');
	await expect(canvas).toHaveAttribute('data-rain', 'false');
	await debug.getByRole('button', { name: 'Close room debug' }).click();
	await expect(debug).toHaveCount(0);
	await expect(canvas).toBeFocused();
});

test('mobile query opens debug without a keyboard and changes are not persisted', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.clock.setFixedTime(new Date('2027-06-01T06:00:00Z'));
	await page.goto('/world?debug=roomdebug');
	const debug = page.getByRole('region', { name: 'Room debug' });
	await expect(debug).toBeVisible();
	await debug.getByLabel('Holiday', { exact: true }).selectOption('diwali');
	await expect(page.locator('canvas.loaded')).toHaveAttribute('data-holiday', 'diwali');
	await page.reload();
	await expect(debug.getByLabel('Holiday', { exact: true })).toHaveValue('auto');
	await expect(page.locator('canvas.loaded')).toHaveAttribute('data-holiday', '');
});

test('automatic New Year starts at Bengaluru midnight, not before', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-31T18:29:55Z') });
	await page.goto('/world?diagnostics=1');
	const canvas = page.locator('canvas.loaded');
	await expect(canvas).toHaveAttribute('data-holiday', '');
	await page.clock.fastForward(20000);
	await expect(canvas).toHaveAttribute('data-holiday', 'new-year');
});
test('Holi, Onam and Diwali remove the rug, then restore it when the holiday changes', async ({
	page
}) => {
	await page.clock.setFixedTime(new Date('2027-06-01T06:00:00Z'));
	await page.goto('/world?debug=roomdebug&diagnostics=1');
	const canvas = page.locator('canvas.loaded');
	const holiday = page
		.getByRole('region', { name: 'Room debug' })
		.getByLabel('Holiday', { exact: true });
	const rugState = () =>
		page.evaluate(() => {
			const room = (
				window as unknown as {
					__room: { rugVisible: boolean; rugShadowVisible: boolean; rugFloorSample: number[] };
				}
			).__room;
			return { rug: room.rugVisible, shadow: room.rugShadowVisible, sample: room.rugFloorSample };
		});
	await expect(canvas).toHaveAttribute('data-holiday', '');
	const normal = await rugState();
	expect(normal).toMatchObject({ rug: true, shadow: true });
	const brightness = (sample: number[]) => sample.reduce((sum, channel) => sum + channel, 0);
	for (const id of ['holi', 'onam', 'diwali']) {
		await holiday.selectOption(id);
		await expect(canvas).toHaveAttribute('data-holiday', id);
		const bare = await rugState();
		expect(bare).toMatchObject({ rug: false, shadow: false });
		expect(brightness(bare.sample)).toBeGreaterThan(brightness(normal.sample) + 60);
	}
	await holiday.selectOption('dussehra');
	await expect(canvas).toHaveAttribute('data-holiday', 'dussehra');
	expect(await rugState()).toEqual(normal);
	await expect(holiday.locator('option[value="navratri"]')).toHaveCount(0);
});

test('Diwali adds fireworks to the window, animates them when allowed, and removes them on reset', async ({
	page
}) => {
	await page.clock.setFixedTime(new Date('2027-06-01T06:00:00Z'));
	await page.goto('/world?debug=roomdebug&diagnostics=1');
	const canvas = page.locator('canvas.loaded');
	const debug = page.getByRole('region', { name: 'Room debug' });
	const fireworkState = () =>
		page.evaluate(() => {
			const room = (
				window as unknown as { __room: { fireworksVisible: boolean; fireworkFrames: number } }
			).__room;
			return { visible: room.fireworksVisible, frames: room.fireworkFrames };
		});
	await expect(canvas).toHaveAttribute('data-holiday', '');
	expect(await fireworkState()).toEqual({ visible: false, frames: 0 });
	await debug.getByLabel('Holiday', { exact: true }).selectOption('diwali');
	await expect(canvas).toHaveAttribute('data-holiday', 'diwali');
	const still = await fireworkState();
	expect(still.visible).toBe(true);
	expect(still.frames).toBeGreaterThan(0);
	await page.waitForTimeout(350);
	expect(await fireworkState()).toEqual(still);
	await debug.getByLabel('Lighting', { exact: true }).selectOption('night');
	await expect(canvas).toHaveAttribute('data-sky', 'night');
	const night = await fireworkState();
	expect(night.frames).toBeGreaterThan(still.frames);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await expect.poll(async () => (await fireworkState()).frames).toBeGreaterThan(night.frames + 1);
	await debug.getByLabel('Holiday', { exact: true }).selectOption('onam');
	await expect(canvas).toHaveAttribute('data-holiday', 'onam');
	const off = await fireworkState();
	expect(off.visible).toBe(false);
	await page.waitForTimeout(350);
	expect(await fireworkState()).toEqual(off);
});
