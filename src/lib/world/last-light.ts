// Coordinates are logical pixels. Each roof is [left, top, width].
type Roof = [number, number, number];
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
	}
];
export function begin(level: number) {
	return {
		level,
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
export function step(run: Run, direction: number, dt: number) {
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
	run.vy += 770 * dt;
	run.y += run.vy * dt;
	run.ground = false;
	for (const [i, [x, y, w]] of roofs.entries()) {
		if (run.x < x - 4 || run.x > x + w + 4) continue;
		if (old <= y && run.y >= y && run.vy >= 0) {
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
			run.spark = 0.25;
		}
	}
	if (run.y > 247) {
		const [x, y, w] = roofs[run.checkpoint];
		run.x = x + w / 2;
		run.y = y;
		run.vy = 0;
		run.ground = true;
		run.buffer = 0;
	}
	return run.x >= last[0] + last[2] - 48 && run.ground;
}

const skies = [
	['#58b6c1', '#ffe4a8', '#fff1bf', '#859d99', '#496f73'],
	['#aa718f', '#ffaf69', '#ffde8f', '#bc7670', '#774f65'],
	['#152450', '#745995', '#ffe6bd', '#4c4879', '#303259']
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
	// Striped shop awnings. Gaps show the street below.
	rect('#23233c', 0, 200, 384, 16);
	for (let i = 0; i < 10; i++) rect('#ffc888', i * 52 - (scroll % 52), 209, 24, 2);
	for (const [i, [left, top, width]] of roofs.entries()) {
		const a = left - scroll;
		if (a > 384 || a + width < 0) continue;
		const color = ['#db674a', '#2d9994', '#e39a37'][i % 3];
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
