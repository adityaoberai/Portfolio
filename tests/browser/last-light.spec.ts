import { test, expect } from '@playwright/test';
import { begin, step, walks } from '../../src/lib/world/last-light';
import { GAME_TABLE } from '../../src/lib/world/layout';

test.use({ trace: { mode: 'retain-on-failure', screenshots: false } });

type Input = { direction: 0 | 1; jump: boolean };

// Plan the same single jumps as the physics test, using a fixed 16 ms
// animation frame. The browser receives only keyboard events and RAF ticks.
function planWalk(level: number, score: number, lives: number) {
	const run = begin(level, score, lives);
	const input: Input[] = [];
	function frame(direction: 0 | 1, jump = false) {
		input.push({ direction, jump });
		if (jump) run.buffer = 0.14;
		let elapsed = 0.016;
		while (elapsed > 0) {
			const dt = Math.min(elapsed, 1 / 120);
			elapsed -= dt;
			if (step(run, direction, dt)) break;
		}
	}
	const { roofs } = walks[level];
	for (const [i, [left, , width]] of roofs.entries()) {
		if (i === roofs.length - 1) break;
		for (let tick = 0; tick < 100 && run.x < left + width - 24; tick++) frame(1);
		const [next, , nextWidth] = roofs[i + 1];
		for (let tick = 0; tick < 80; tick++) {
			frame(run.x < next + nextWidth / 2 ? 1 : 0, tick === 0);
			if (run.ground) break;
		}
		expect(run.checkpoint).toBe(i + 1);
	}
	for (let tick = 0; tick < 80 && !run.complete; tick++) frame(1);
	expect(run.complete).toBe(true);
	return { input, score: run.score, lives: run.lives };
}

test('the last photo leads to a thank-you screen, then exits the Switch and restores room focus', async ({
	page
}, testInfo) => {
	test.setTimeout(60000);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/world?diagnostics=1');
	const room = page.locator('canvas.loaded');
	await expect(room).toBeVisible();
	const point = await page.evaluate(
		({ x, height, z }) =>
			Reflect.get(window, '__room').project([x, height + 0.06, z]) as {
				x: number;
				y: number;
			},
		GAME_TABLE
	);
	await page.mouse.click(point.x, point.y);
	const game = page.getByRole('dialog', { name: 'Last Light' });
	await expect(game).toBeVisible();

	// Freeze the animation clock after the room has handed input to the game.
	// This runs the real gameplay loop without a full-speed, minute-long wait.
	await page.evaluate(() => {
		let now = 0;
		let id = 1000000;
		const queue = new Map<number, FrameRequestCallback>();
		const originalRequest = window.requestAnimationFrame;
		const originalCancel = window.cancelAnimationFrame;
		const originalNow = performance.now;
		Object.defineProperty(performance, 'now', { configurable: true, value: () => now });
		window.requestAnimationFrame = (callback) => {
			queue.set(++id, callback);
			return id;
		};
		window.cancelAnimationFrame = (key) => {
			queue.delete(key);
		};
		Reflect.set(window, '__lastLightTestClock', {
			frame() {
				now += 16;
				const callbacks = [...queue.entries()];
				for (const [key, callback] of callbacks) {
					if (queue.delete(key)) callback(now);
				}
			},
			restore() {
				window.requestAnimationFrame = originalRequest;
				window.cancelAnimationFrame = originalCancel;
				Object.defineProperty(performance, 'now', { configurable: true, value: originalNow });
				for (const callback of queue.values()) originalRequest(callback);
				queue.clear();
			}
		});
	});

	const exit = game.getByRole('button', { name: 'Back to room' });
	try {
		await game
			.getByRole('button', { name: 'Start walk →' })
			.evaluate((button) => (button as HTMLButtonElement).click());
		let score = 0;
		let lives = 3;
		for (const [level, walk] of walks.entries()) {
			const plan = planWalk(level, score, lives);
			score = plan.score;
			lives = plan.lives;
			await game.evaluate((dialog, input) => {
				const clock = Reflect.get(window, '__lastLightTestClock');
				const key = (type: 'keydown' | 'keyup', code: string) =>
					dialog.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
				// Physics doesn't depend on canvas pixels. Skip the thousands of
				// intermediate paint operations, then draw the final real frame.
				const context = dialog.querySelector('canvas')!.getContext('2d')!;
				const fillRect = context.fillRect;
				context.fillRect = () => undefined;
				Object.defineProperty(context, 'fillStyle', {
					configurable: true,
					writable: true,
					value: context.fillStyle
				});
				let moving = false;
				for (const [i, { direction, jump }] of input.entries()) {
					if (i === input.length - 1) {
						context.fillRect = fillRect;
						Reflect.deleteProperty(context, 'fillStyle');
					}
					if (Boolean(direction) !== moving) {
						moving = Boolean(direction);
						key(moving ? 'keydown' : 'keyup', 'ArrowRight');
					}
					if (jump) {
						key('keydown', 'Space');
						key('keyup', 'Space');
					}
					clock.frame();
				}
				key('keyup', 'ArrowRight');
			}, plan.input);
			await expect(game.getByRole('heading')).toHaveText(walk.caption);
			await expect(game.getByRole('img', { name: walk.caption })).toBeVisible();
			if (level !== walks.length - 1)
				await game
					.getByRole('button', { name: 'Next walk →' })
					.evaluate((button) => (button as HTMLButtonElement).click());
		}

		await expect(game.getByRole('heading', { name: 'Thank you for playing!' })).toHaveCount(0);
		await game
			.getByRole('button', { name: 'Finish →' })
			.evaluate((button) => (button as HTMLButtonElement).click());
		await expect(game.getByRole('heading', { name: 'Thank you for playing!' })).toBeVisible();
		await expect(game).toContainText('Final score: ' + score + ' pts');
		await expect(exit).toBeFocused();
		await expect(game.getByRole('button', { name: 'Play again' })).toBeVisible();
		await expect(game.getByRole('button', { name: 'Jump' })).toHaveCount(0);
	} finally {
		await page.evaluate(() => Reflect.get(window, '__lastLightTestClock').restore());
	}
	await game.screenshot({ path: testInfo.outputPath('last-light-complete-desktop.png') });
	// Both actions stay within the console screen on small phones in either orientation.
	for (const viewport of [
		{ width: 320, height: 568 },
		{ width: 844, height: 390 },
		{ width: 390, height: 844 }
	]) {
		await page.setViewportSize(viewport);
		await expect(exit).toBeInViewport({ ratio: 1 });
		await expect(game.getByRole('button', { name: 'Play again' })).toBeInViewport({ ratio: 1 });
	}
	await game.screenshot({ path: testInfo.outputPath('last-light-complete-mobile.png') });
	await exit.click();
	await expect(game).toHaveCount(0);
	await expect(room).toBeFocused();
	await page.keyboard.press('e');
	await expect(game.getByRole('button', { name: 'Start walk →' })).toBeVisible();
});
