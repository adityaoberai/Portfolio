// Each roof is [left, top, width, optional vertical lift amplitude] in logical pixels.
type Roof = [number, number, number, number?];
export const MAX_LIVES = 3;
export const FRAME_POINTS = 100;
export const WALK_POINTS = 300;
export const walks: { name: string; photo: string; caption: string; roofs: Roof[] }[] = [
	{
		name: 'Side streets',
		photo: '37269415',
		caption: 'A Maruti 800 in Bengaluru',
		roofs: [
			[0, 178, 145],
			[171, 150, 88],
			[293, 168, 114],
			[445, 136, 80],
			[560, 168, 140]
		]
	},
	{
		name: 'Market roofs',
		photo: '38443330',
		caption: 'A jewellery vendor at the market',
		roofs: [
			[0, 177, 120],
			[156, 144, 66],
			[264, 110, 74],
			[391, 151, 70],
			[502, 119, 68],
			[616, 148, 65],
			[731, 174, 112]
		]
	},
	{
		name: 'Festival lights',
		photo: '37785519',
		caption: 'A man and his cat at a Bengaluru festival',
		roofs: [
			[0, 174, 110],
			[154, 139, 62],
			[260, 109, 52],
			[370, 139, 54],
			[485, 163, 60],
			[589, 127, 55],
			[687, 103, 56],
			[803, 136, 52],
			[911, 165, 110]
		]
	},
	{
		name: 'Pink City',
		photo: '30171014',
		caption: 'Hawa Mahal in Jaipur',
		roofs: [
			[0, 175, 112],
			[158, 146, 60, 13],
			[265, 117, 58],
			[385, 149, 62],
			[497, 133, 53, 17],
			[604, 115, 52],
			[715, 156, 56],
			[831, 137, 58, 12],
			[946, 162, 114]
		]
	},
	{
		name: 'Glass towers',
		photo: '38185278',
		caption: 'Toronto architecture',
		roofs: [
			[0, 168, 103],
			[157, 137, 57],
			[267, 148, 50, 17],
			[372, 119, 52],
			[489, 151, 51, 16],
			[601, 164, 46],
			[700, 135, 53, 14],
			[811, 112, 50],
			[928, 145, 52, 18],
			[1040, 171, 57],
			[1150, 140, 118]
		]
	},
	{
		name: 'Skyline',
		photo: '38499057',
		caption: 'The CN Tower in Toronto',
		roofs: [
			[0, 175, 100],
			[155, 147, 54, 15],
			[261, 122, 50],
			[378, 152, 50, 21],
			[491, 166, 47],
			[588, 134, 52, 16],
			[691, 107, 50],
			[809, 147, 46, 19],
			[918, 160, 51],
			[1019, 127, 54, 15],
			[1134, 145, 52, 20],
			[1248, 165, 47],
			[1350, 135, 120]
		]
	}
];

export function begin(level: number, score = 0, lives = MAX_LIVES) {
	return {
		level,
		score,
		lives,
		time: 0,
		respawn: 0,
		complete: false,
		x: 38,
		y: walks[level].roofs[0][1],
		vy: 0,
		face: 1,
		ground: true,
		checkpoint: 0,
		grace: 0,
		buffer: 0,
		steps: 0,
		shots: new Set<number>(),
		spark: 0
	};
}
type Run = ReturnType<typeof begin>;
// Use the same clock for collision, the player's feet, pickups and drawing.
function roofTop(roof: Roof, time: number) {
	return roof[1] + (roof[3] ? roof[3] * Math.sin(time * 2.4 + roof[0]) : 0);
}
export function step(run: Run, direction: number, dt: number) {
	if (run.complete || !run.lives) return true;
	if (run.respawn > 0) {
		run.respawn = Math.max(0, run.respawn - dt);
		return false;
	}
	const previous = run.time;
	run.time += dt;
	const roofs = walks[run.level].roofs;
	const last = roofs[roofs.length - 1];
	if (direction) run.face = direction;
	if (run.ground) run.grace = 0.095;
	else run.grace -= dt;
	if (run.grace > 0 && run.buffer > 0) {
		run.vy = -312;
		run.ground = false;
		run.buffer = run.grace = 0;
	}
	run.buffer -= dt;
	run.spark = Math.max(0, run.spark - dt);
	run.x = Math.max(9, run.x + direction * 144 * dt);
	if (run.ground) run.steps += Math.abs(direction) * dt;
	const old = run.y;
	if (run.ground) run.y = roofTop(roofs[run.checkpoint], run.time);
	run.vy += 770 * dt;
	run.y += run.vy * dt;
	run.ground = false;
	for (const [i, roof] of roofs.entries()) {
		const [x, , w] = roof;
		if (run.x < x - 4 || run.x > x + w + 4) continue;
		const y = roofTop(roof, run.time);
		if (old <= roofTop(roof, previous) && run.y >= y && run.vy >= 0) {
			run.y = y;
			run.vy = 0;
			run.ground = true;
			run.checkpoint = i;
		}
		if (
			i % 2 === 1 &&
			Math.abs(run.x - x - w / 2) < 16 &&
			Math.abs(run.y - y + 20) < 26 &&
			!run.shots.has(i)
		) {
			run.shots.add(i);
			run.score += FRAME_POINTS;
			run.spark = 0.25;
		}
	}
	if (run.y > 247) {
		run.lives--;
		if (!run.lives) return true;
		const [x, , w] = roofs[run.checkpoint];
		run.x = x + w / 2;
		run.y = roofTop(roofs[run.checkpoint], run.time);
		run.respawn = 0.75;
		run.grace = 0;
		run.vy = 0;
		run.ground = true;
		run.buffer = 0;
	}
	if (run.x >= last[0] + last[2] - 48 && run.ground) {
		run.complete = true;
		run.score += WALK_POINTS;
		if (run.shots.size === Math.floor(roofs.length / 2))
			run.lives = Math.min(MAX_LIVES, run.lives + 1);
	}
	return run.complete;
}

const skies = [
	['#58b6c1', '#ffe4a8', '#fff1bf', '#859d99', '#496f73'],
	['#aa718f', '#ffaf69', '#ffde8f', '#bc7670', '#774f65'],
	['#152450', '#745995', '#ffe6bd', '#4c4879', '#303259'],
	['#f39178', '#ffe8a8', '#fff4b0', '#db8369', '#98435d'],
	['#4579a4', '#dff4ed', '#fffad4', '#789aba', '#35577a'],
	['#392d69', '#ff8479', '#ffdc90', '#956584', '#4c416d']
];
const ink = '#241f37';
export function draw(ctx: CanvasRenderingContext2D, run: Run) {
	const { level, x, y } = run;
	const { roofs } = walks[level];
	const last = roofs[roofs.length - 1];
	const scroll = Math.round(Math.max(0, Math.min(x - 110, last[0] + last[2] - 384)));
	const [sky, horizon, sun, far, near] = skies[level];
	const rect = (color: string, x: number, y: number, w: number, h: number) => {
		ctx.fillStyle = color;
		ctx.fillRect(Math.round(x), Math.round(y), w, h);
	};
	const disk = (color: string, x: number, y: number, r: number) => {
		for (let j = -r; j <= r; j++) {
			const n = Math.round(Math.sqrt(r * r - j * j));
			rect(color, x - n, y + j, n * 2 + 1, 1);
		}
	};
	const grad = ctx.createLinearGradient(0, 0, 0, 155);
	grad.addColorStop(0, sky);
	grad.addColorStop(1, horizon);
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, 384, 216);
	disk(sun, 286 - scroll * 0.07, 56, level === 2 ? 14 : 23);
	if (level === 2)
		for (let i = 1; i < 58; i++) rect('#fff6ca', (i * 71) % 384, (i * i * 13) % 91, 1, 1);
	else
		for (let i = 0; i < 6; i++) {
			const cx = i * 89 - scroll * 0.14 - 25,
				cy = 38 + ((i * 31) % 52);
			rect('#fff5cf88', cx, cy, 58, 3);
			rect('#fff5cf77', cx + 10, cy - 4, 32, 4);
			rect('#fff5cf88', cx + 19, cy - 7, 14, 3);
		}
	// The CN Tower is behind both layers of terraces and the glass facades.
	if (level >= 4) {
		const tower = 246 - scroll * 0.17;
		rect(ink, tower, 26, 2, 135);
		rect(ink, tower - 2, 55, 6, 111);
		rect(ink, tower - 12, 60, 26, 8);
		rect(ink, tower - 8, 68, 18, 3);
		rect('#ffdb92', tower - 10, 63, 22, 2);
		rect('#ff6654', tower, 24, 2, 3);
	}
	// Two layers of terraces, rooftop water tanks, windows and an elevated train.
	for (let layer = 1; layer <= 2; layer++) {
		const color = layer === 1 ? far : near;
		for (let i = 0; i < 19; i++) {
			const bx = i * 39 - scroll * layer * 0.22,
				by = 75 + layer * 20 + ((i * 23 + layer * 15) % 47);
			rect(color, bx, by, 40, 125);
			rect(color, bx + 6, by - 12, 13, 12);
			rect(color, bx + 4, by - 11, 17, 2);
			for (let j = 0; j < 4; j++)
				for (let k = 0; k < 4; k++)
					rect(
						(j + k + i) % 4 === 0 ? '#ffe7a999' : '#23193324',
						bx + 4 + j * 9,
						by + 6 + k * 13,
						5,
						8
					);
		}
	}
	if (level === 3) {
		// Repeated balconies, lattice windows and small domes in Jaipur.
		for (let i = 0; i < 17; i++) {
			const a = 32 * i - scroll * 0.25,
				top = 70 + Math.abs(5 - (i % 10)) * 8;
			disk(near, a + 15, top, 14);
			rect(near, a, top, 32, 200 - top);
			rect('#ffd197', a + 14, top - 19, 3, 8);
			for (let y = top; y < 190; y += 23) {
				rect('#ffd197', a, y, 32, 2);
				for (const offset of [8, 23]) {
					disk('#f9a675', a + offset, y + 10, 6);
					rect('#f9a675', a + offset - 6, y + 10, 13, 10);
					disk('#6d3855', a + offset, y + 11, 4);
					rect('#6d3855', a + offset - 4, y + 11, 9, 8);
				}
			}
		}
	} else if (level >= 4) {
		// Glass facades along the Toronto waterfront.
		for (let i = 0; i < 20; i++) {
			const a = 40 * i - scroll * 0.33,
				top = 68 + ((i * 37) % 73);
			rect(near, a, top, 38, 200 - top);
			for (let j = 3; j < 37; j += 7) {
				rect(far, a + j, top + 3, 5, 197 - top);
				for (let k = 0; k < 7; k++)
					rect((i + j + k) % 7 === 0 ? '#ffe8a0' : near, a + j, top + 8 + k * 10, 5, 3);
			}
		}
		if (level === 5) {
			rect('#473e69', 0, 161, 384, 40);
			for (let i = 0; i < 36; i++)
				rect('#ffba9c', (i * 83) % 384, 164 + ((i * 7) % 34), 3 + (i % 9), 1);
		}
	} else {
		for (let i = 0; i < 8; i++) rect(ink, i * 91 - scroll * 0.38, 136, 8, 80);
		rect(ink, 0, 135, 384, 6);
		for (let i = 0; i < 4; i++) {
			const tx = 36 + i * 47 - scroll * 0.38;
			rect('#e3d6c2', tx, 119, 46, 16);
			rect('#a44470', tx, 131, 46, 3);
			for (let k = 0; k < 5; k++) rect('#353151', tx + 3 + k * 9, 122, 6, 6);
		}
		for (let i = 0; i < 7; i++) {
			const tx = i * 123 - scroll * 0.68 - 12;
			rect(ink, tx, 61, 3, 132);
			rect(ink, tx - 5, 66, 13, 2);
			for (let j = 0; j < 123; j++) {
				const h = 68 + Math.sin((j / 123) * Math.PI) * 15;
				rect(ink, tx + j, h, 1, 1);
				if (level === 2 && j % 10 === 0) disk(j % 20 ? '#ff8391' : '#ffdd78', tx + j, h + 2, 2);
			}
		}
	}
	// Striped shop awnings. Gaps show the street below.
	rect('#23233c', 0, 200, 384, 16);
	for (let i = 0; i < 10; i++) rect('#ffc888', i * 52 - (scroll % 52), 209, 24, 2);
	for (const [i, roof] of roofs.entries()) {
		const [left, , width, lift] = roof;
		const top = Math.round(roofTop(roof, run.time));
		const a = left - scroll;
		if (a > 384 || a + width < 0) continue;
		const color = ['#db674a', '#2d9994', '#e39a37'][i % 3];
		if (lift) {
			rect(ink, a + width / 2 - 5, top + 8, 10, 216 - top);
			rect('#b1cad4', a + width / 2 - 3, top + 8, 3, 216 - top);
			rect(ink, a, top, width, 12);
			for (let dx = 2; dx < width - 5; dx += 9) rect('#ffbf41', a + dx, top + 2, 5, 7);
			rect('#fff5af', a, top, width, 2);
		} else {
			rect(ink, a, top, width, 216 - top);
			rect('#513449', a + 4, top + 7, width - 8, 216 - top);
			for (let j = 9; j < width - 15; j += 19) {
				rect(ink, a + j, top + 17, 13, 25);
				rect('#fcb160', a + j + 2, top + 19, 9, 17);
				rect('#a94343', a + j + 6, top + 19, 1, 19);
			}
			for (let j = 0; j < width - 6; j += 7) {
				const fabric = j % 2 ? color : '#fff3ca';
				rect(fabric, a + j, top, 7, 8);
				disk(fabric, a + j + 3, top + 7, 3);
			}
			rect('#fff4c5', a, top, width, 2);
		}
		if (i % 2 === 1 && !run.shots.has(i)) {
			const px = a + width / 2,
				py = top - 34;
			disk(ink, px, py, 9);
			disk('#ffcc51', px, py, 7);
			rect(ink, px - 4, py - 3, 9, 7);
			rect('#fff5b6', px - 2, py - 2, 5, 5);
			rect('white', px + 6, py - 9, 5, 1);
			rect('white', px + 8, py - 11, 1, 5);
		}
	}
	const finish = last[0] + last[2] - 42 - scroll,
		base = last[1];
	rect(ink, finish, base - 50, 3, 50);
	rect('#fff2cb', finish - 13, base - 52, 30, 24);
	rect(ink, finish - 10, base - 46, 24, 15);
	rect(ink, finish - 6, base - 49, 9, 3);
	disk('#62bfb1', finish + 2, base - 39, 5);
	disk(ink, finish + 2, base - 39, 3);
	// The room's glasses, cream shirt and camera.
	ctx.save();
	ctx.translate(Math.round(x) - scroll, Math.round(y));
	ctx.scale(run.face, 1);
	const kick = run.ground ? Math.round(Math.sin(run.steps * 24) * 3) : 4;
	for (const side of [-1, 1]) {
		rect('#28314c', side * (3 + kick) - 2, -10, 5, 8);
		rect(ink, side * (3 + kick) - 2, -3, 7, 3);
	}
	rect(ink, -9, -23, 17, 16);
	rect('#ffebbd', -7, -21, 13, 13);
	rect('#b64e36', -11, -19, 5, 10);
	rect(ink, -10, -37, 20, 17);
	rect('#cb8051', -7, -33, 16, 12);
	rect(ink, -8, -38, 15, 6);
	rect(ink, -9, -35, 5, 9);
	rect(ink, -3, -30, 14, 6);
	rect('#a1d3c6', -1, -29, 5, 3);
	rect('#a1d3c6', 7, -29, 3, 3);
	rect(ink, 2, -14, 11, 7);
	rect('#afc6bd', 2, -15, 11, 2);
	rect(ink, 11, -13, 4, 5);
	rect('#df945a', -2, -14, 5, 5);
	if (run.spark > 0) {
		rect('#fffbc0', 17, -15, 9, 3);
		rect('#fffbc0', 20, -18, 3, 9);
	}
	ctx.restore();
}
