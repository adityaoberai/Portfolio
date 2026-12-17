import { test, expect, type Page } from '@playwright/test';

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
	await expect(button(page, 'Closer')).toBeVisible();
	await page.keyboard.down('ArrowUp');
	await expect(button(page, 'Overview')).toBeVisible();
	await page.keyboard.up('ArrowUp');
	await button(page, 'Overview').tap();
	await expect(button(page, 'Follow')).toBeVisible();
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await expect(button(page, 'Follow')).toBeHidden();
});
