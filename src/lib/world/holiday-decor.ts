import {
	CanvasTexture,
	DoubleSide,
	Group,
	Mesh,
	MeshBasicMaterial,
	MeshLambertMaterial,
	PlaneGeometry,
	SRGBColorSpace
} from 'three';
import { Batch } from './build';
import { CHRISTMAS_TREE, ROOM, RUG, WINDOW, type Vec3 } from './layout';
import { usesBareFloor, type Holiday, type HolidayTheme } from './holidays';

const palettes: Record<Holiday, string[]> = {
	'new-year': ['#cfaa53', '#fff0b9', '#566576', '#b28bd4'],
	'republic-day': ['#ff9933', '#fff8e9', '#138808'],
	holi: ['#ec3f81', '#fbbf24', '#32b883', '#776bd7', '#ff834a'],
	easter: ['#f5b9ca', '#a7cfa4', '#a0c7de', '#f3d584', '#b6a2d6'],
	'independence-day': ['#ff9933', '#fff8e9', '#138808'],
	onam: ['#fbba2b', '#fff5dd', '#e35837', '#73a45b'],
	'ganesh-chaturthi': ['#e27d37', '#f9c748', '#b84c43', '#5e955f'],
	dussehra: ['#c7504d', '#f0b13d', '#417d72', '#91518d'],
	halloween: ['#f18b36', '#3b304b', '#9d6ab2', '#f0c36a'],
	diwali: ['#f9ba4b', '#e65b58', '#a26bcb', '#54a993'],
	birthday: ['#5b87b9', '#f1c25d', '#d87f91', '#83bcac'],
	christmas: ['#a6383b', '#2e7054', '#d9ac56', '#f5efe2']
};
const greetings: Record<Holiday, string> = {
	'new-year': 'Happy New Year',
	'republic-day': 'Happy Republic Day',
	holi: 'Happy Holi',
	easter: 'Happy Easter',
	'independence-day': 'Happy Independence Day',
	onam: 'Happy Onam',
	'ganesh-chaturthi': 'Ganesh Chaturthi',
	dussehra: 'Happy Dussehra',
	halloween: 'Happy Halloween',
	diwali: 'Happy Diwali',
	birthday: 'Happy Birthday, Aditya!',
	christmas: 'Merry Christmas'
};
function texture(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('Canvas drawing unavailable');
	paint(ctx);
	const map = new CanvasTexture(canvas);
	map.colorSpace = SRGBColorSpace;
	return map;
}
function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
	ctx.fillStyle = color;
	ctx.beginPath();
	ctx.arc(x, y, r, 0, Math.PI * 2);
	ctx.fill();
}
function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
	ctx.fillStyle = color;
	ctx.beginPath();
	for (let i = 0; i < 10; i++) {
		const a = (i * Math.PI) / 5 - Math.PI / 2;
		const radius = i % 2 ? r * 0.43 : r;
		ctx.lineTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
	}
	ctx.closePath();
	ctx.fill();
}
function flower(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
	for (let i = 0; i < 8; i++) {
		const a = (i * Math.PI) / 4;
		dot(ctx, x + Math.cos(a) * r * 0.65, y + Math.sin(a) * r * 0.65, r * 0.4, color);
	}
	dot(ctx, x, y, r * 0.36, '#f6d479');
}
function flag(ctx: CanvasRenderingContext2D, x: number, y: number, w: number) {
	const h = (w * 2) / 3;
	['#ff9933', '#ffffff', '#138808'].forEach((color, i) => {
		ctx.fillStyle = color;
		ctx.fillRect(x, y + (i * h) / 3, w, h / 3);
	});
	const cx = x + w / 2,
		cy = y + h / 2,
		r = h / 7;
	ctx.strokeStyle = '#000080';
	ctx.lineWidth = r * 0.09;
	ctx.beginPath();
	ctx.arc(cx, cy, r, 0, Math.PI * 2);
	for (let i = 0; i < 24; i++) {
		const a = (i * Math.PI) / 12;
		ctx.moveTo(cx, cy);
		ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
	}
	ctx.stroke();
	dot(ctx, cx, cy, r * 0.13, '#000080');
}
const national = (id: Holiday) => id === 'republic-day' || id === 'independence-day';
const floral = (id: Holiday) =>
	id === 'onam' || id === 'ganesh-chaturthi' || id === 'dussehra' || id === 'diwali';
function hanging(ctx: CanvasRenderingContext2D, id: Holiday, x: number, y: number, i: number) {
	const color = palettes[id][i % palettes[id].length];
	ctx.save();
	ctx.translate(x, y);
	if (national(id)) flag(ctx, -22, 0, 44);
	else if (floral(id)) {
		for (let j = 0; j < 3; j++) flower(ctx, 0, 8 + j * 12, 8, color);
	} else if (id === 'christmas' && i % 4 === 0) {
		ctx.fillStyle = '#a6383b';
		ctx.beginPath();
		ctx.roundRect(-8, 2, 15, 25, 4);
		ctx.roundRect(-8, 18, 24, 12, 5);
		ctx.fill();
		ctx.fillStyle = '#f5efe2';
		ctx.fillRect(-10, 0, 19, 6);
	} else if (id === 'christmas') {
		ctx.fillStyle = '#684a36';
		ctx.fillRect(-3, 0, 6, 8);
		dot(ctx, 0, 17, 10, color);
		dot(ctx, -3, 13, 2, '#fff3c7');
	} else if (id === 'new-year' && i % 2 === 0) star(ctx, 0, 16, 15, color);
	else if (id === 'birthday' || id === 'new-year') {
		ctx.fillStyle = color;
		ctx.beginPath();
		ctx.ellipse(0, 17, 13, 17, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.strokeStyle = '#9c8264';
		ctx.lineWidth = 1.5;
		ctx.beginPath();
		ctx.moveTo(0, 34);
		ctx.quadraticCurveTo(-5, 43, 2, 54);
		ctx.stroke();
		dot(ctx, -4, 10, 3, '#f5e5c7');
	} else if (id === 'easter') {
		if (i % 2 === 0) flower(ctx, 0, 17, 15, color);
		else {
			ctx.fillStyle = color;
			ctx.beginPath();
			ctx.ellipse(0, 17, 12, 17, 0, 0, Math.PI * 2);
			ctx.fill();
		}
	} else if (id === 'halloween') {
		ctx.fillStyle = color;
		ctx.beginPath();
		ctx.ellipse(0, 19, 17, 13, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = '#52382b';
		ctx.fillRect(-2, 2, 4, 6);
		for (const side of [-1, 1]) {
			ctx.beginPath();
			ctx.moveTo(side * 4, 12);
			ctx.lineTo(side * 11, 21);
			ctx.lineTo(side * 2, 21);
			ctx.fill();
		}
		ctx.fillRect(-7, 24, 14, 3);
	} else {
		for (let j = 0; j < 5; j++) dot(ctx, (j % 2 ? 1 : -1) * (j + 1) * 3, 12 + j * 5, 8, color);
		dot(ctx, 0, 24, 13, color);
	}
	ctx.restore();
}
// Leave enough room for the entire hanging ornament at both ends of the canvas.
export function garlandHangerPositions(width: number) {
	const margin = 35;
	const count = Math.floor((width - margin * 2) / 80) + 1;
	return Array.from({ length: count }, (_, i) => margin + (i * (width - margin * 2)) / (count - 1));
}
function garland(theme: HolidayTheme, banner: boolean) {
	const { id, year } = theme;
	const w = banner ? 2048 : 1200;
	return texture(w, 128, (ctx) => {
		ctx.strokeStyle = '#7b7053';
		ctx.lineWidth = 4;
		ctx.beginPath();
		ctx.moveTo(0, 16);
		const spans = Math.ceil(w / 160);
		const span = w / spans;
		for (let i = 0; i < spans; i++) ctx.quadraticCurveTo((i + 0.5) * span, 41, (i + 1) * span, 16);
		ctx.stroke();
		for (const [i, x] of garlandHangerPositions(w).entries()) {
			if (banner && x > w * 0.31 && x < w * 0.69) continue;
			ctx.save();
			ctx.translate(x, 24);
			ctx.scale(1.35, 1.35);
			hanging(ctx, id, 0, 0, i);
			ctx.restore();
		}
		if (banner) {
			ctx.fillStyle = palettes[id][0];
			ctx.beginPath();
			ctx.roundRect(w * 0.31, 8, w * 0.38, 58, 10);
			ctx.fill();
			ctx.fillStyle = '#fff7e5';
			ctx.textAlign = 'center';
			ctx.font = 'bold 32px Georgia';
			const label =
				id === 'new-year'
					? `Happy New Year ${year}`
					: id === 'birthday'
						? `Happy ${year - 2000}th Birthday, Aditya!`
						: greetings[id];
			ctx.fillText(label, w / 2, 48, w * 0.36);
		}
	});
}
function windowDressing(theme: HolidayTheme) {
	const { id } = theme,
		colors = palettes[id];
	return texture(512, 512, (ctx) => {
		if (id === 'halloween') {
			for (const side of [-1, 1]) {
				const x = side === -1 ? 10 : 502,
					y = 22;
				ctx.strokeStyle = '#e7dfd6';
				ctx.lineWidth = 3;
				for (let i = 0; i <= 6; i++) {
					const a = (i * Math.PI) / 12;
					ctx.beginPath();
					ctx.moveTo(x, y);
					ctx.lineTo(x - side * Math.cos(a) * 145, y + Math.sin(a) * 145);
					ctx.stroke();
				}
				for (let r = 25; r <= 145; r += 28) {
					ctx.beginPath();
					ctx.arc(x, y, r, side === -1 ? 0 : Math.PI / 2, side === -1 ? Math.PI / 2 : Math.PI);
					ctx.stroke();
				}
				ctx.beginPath();
				ctx.moveTo(x - side * 70, y + 90);
				ctx.lineTo(x - side * 70, y + 195);
				ctx.stroke();
				const sx = x - side * 70,
					sy = y + 203;
				dot(ctx, sx, sy, 9, '#423645');
				ctx.strokeStyle = '#423645';
				for (let k = 0; k < 4; k++)
					for (const sign of [-1, 1]) {
						ctx.beginPath();
						ctx.moveTo(sx, sy);
						ctx.lineTo(sx + sign * 12, sy - 12 + k * 8);
						ctx.lineTo(sx + sign * 20, sy - 7 + k * 8);
						ctx.stroke();
					}
			}
			for (let i = 0; i < 5; i++) {
				const x = 85 + i * 85,
					y = 62 + (i % 2) * 22;
				ctx.fillStyle = '#40324b';
				ctx.beginPath();
				ctx.moveTo(x - 28, y - 16);
				ctx.quadraticCurveTo(x - 10, y - 7, x - 6, y + 6);
				ctx.lineTo(x, y - 3);
				ctx.lineTo(x + 6, y + 6);
				ctx.quadraticCurveTo(x + 10, y - 7, x + 28, y - 16);
				ctx.lineTo(x + 20, y + 16);
				ctx.lineTo(x, y + 8);
				ctx.lineTo(x - 20, y + 16);
				ctx.closePath();
				ctx.fill();
			}
			return;
		}
		ctx.strokeStyle = id === 'christmas' ? '#356747' : '#9c8264';
		ctx.lineWidth = id === 'christmas' ? 13 : 5;
		ctx.beginPath();
		ctx.moveTo(18, 38);
		ctx.quadraticCurveTo(256, 100, 494, 38);
		ctx.stroke();
		for (let i = 0; i < 13; i++) {
			const x = 24 + i * 38.5,
				y = 38 + 50 * Math.sin((i * Math.PI) / 12),
				color = colors[i % colors.length];
			if (id === 'christmas') {
				for (const s of [-1, 1]) {
					ctx.strokeStyle = i % 2 ? '#3a835b' : '#2d6247';
					ctx.lineWidth = 6;
					ctx.beginPath();
					ctx.moveTo(x, y);
					ctx.lineTo(x + s * 18, y - 18);
					ctx.moveTo(x, y);
					ctx.lineTo(x + s * 19, y + 15);
					ctx.stroke();
				}
				dot(ctx, x, y + 10, 7, i % 3 ? '#e6bc64' : '#b34142');
			} else if (floral(id)) flower(ctx, x, y, 17, color);
			else if (national(id)) flag(ctx, x - 14, y, 28);
			else {
				ctx.save();
				ctx.translate(x, y);
				ctx.scale(0.95, 0.95);
				hanging(ctx, id, 0, 0, i);
				ctx.restore();
			}
		}
		for (const side of [-1, 1]) {
			const x = side === -1 ? 28 : 484;
			if (id === 'christmas' || floral(id)) {
				const length = floral(id) ? 360 : 275;
				ctx.strokeStyle = '#43704b';
				ctx.lineWidth = 8;
				ctx.beginPath();
				ctx.moveTo(x, 70);
				ctx.lineTo(x, length);
				ctx.stroke();
				for (let j = 0; j < 10; j++)
					flower(
						ctx,
						x,
						75 + ((length - 75) * j) / 9,
						floral(id) ? 15 : 11,
						colors[j % colors.length]
					);
			} else if (!national(id))
				for (let j = 0; j < 4; j++) {
					const y = 105 + 70 * j;
					ctx.strokeStyle = colors[j % colors.length];
					ctx.lineWidth = 8;
					ctx.beginPath();
					ctx.moveTo(x, y - 42);
					ctx.bezierCurveTo(x + side * 23, y - 8, x - side * 23, y + 4, x, y + 22);
					ctx.stroke();
					if (id === 'easter') flower(ctx, x, y + 25, 17, colors[(j + 1) % colors.length]);
				}
		}
	});
}
function wallFeature(theme: HolidayTheme) {
	const { id } = theme;
	if (id !== 'christmas' && id !== 'halloween' && id !== 'easter' && !floral(id)) return null;
	return texture(384, 384, (ctx) => {
		const c = 192;
		if (id === 'halloween') {
			ctx.fillStyle = '#f6f0e4';
			ctx.beginPath();
			ctx.moveTo(72, 322);
			ctx.quadraticCurveTo(81, 240, 84, 148);
			ctx.bezierCurveTo(84, 28, 300, 28, 300, 148);
			ctx.quadraticCurveTo(301, 240, 320, 322);
			for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(289 - i * 62, 272, 258 - i * 62, 322);
			ctx.fill();
			for (const x of [158, 224]) {
				ctx.fillStyle = '#423645';
				ctx.beginPath();
				ctx.ellipse(x, 152, 15, 25, 0, 0, Math.PI * 2);
				ctx.fill();
			}
			dot(ctx, 192, 201, 12, '#423645');
			return;
		}
		for (let i = 0; i < 36; i++) {
			const a = (i * Math.PI * 2) / 36,
				x = c + Math.cos(a) * 120,
				y = c + Math.sin(a) * 120;
			if (id === 'christmas') {
				ctx.save();
				ctx.translate(x, y);
				ctx.rotate(a + Math.PI / 2);
				ctx.fillStyle = i % 2 ? '#397755' : '#245b40';
				ctx.beginPath();
				ctx.ellipse(0, 0, 21, 48, 0, 0, Math.PI * 2);
				ctx.fill();
				ctx.restore();
				if (i % 3 === 0) dot(ctx, x, y, 10, i % 2 ? '#d24843' : '#e8ba50');
			} else flower(ctx, x, y, 28, palettes[id][i % palettes[id].length]);
		}
		if (id === 'christmas') {
			ctx.fillStyle = '#b93f42';
			ctx.beginPath();
			ctx.moveTo(c, 303);
			ctx.lineTo(c - 53, 270);
			ctx.lineTo(c - 53, 336);
			ctx.lineTo(c, 303);
			ctx.lineTo(c + 53, 270);
			ctx.lineTo(c + 53, 336);
			ctx.closePath();
			ctx.fill();
			dot(ctx, c, 303, 19, '#a12f36');
		}
	});
}
function floorMat(id: Holiday) {
	return texture(512, 512, (ctx) => {
		const colors = palettes[id];
		for (let ring = 1; ring <= 4; ring++) {
			const r = ring * 47;
			for (let i = 0; i < ring * 8; i++) {
				const a = (i * Math.PI * 2) / (ring * 8);
				flower(
					ctx,
					256 + Math.cos(a) * r,
					256 + Math.sin(a) * r,
					27,
					colors[(ring + i) % colors.length]
				);
			}
		}
		flower(ctx, 256, 256, 40, colors[0]);
	});
}
function holiPowder() {
	return texture(768, 576, (ctx) => {
		// Deterministic clusters of gulal: dense, irregular centres and fine dust at their edges.
		let seed = 4132;
		const random = () => {
			seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
			return seed / 4294967296;
		};
		const patches = [
			{ x: 190, y: 170, rx: 67, ry: 36, angle: -0.5, color: 0 },
			{ x: 294, y: 215, rx: 45, ry: 34, angle: 0.6, color: 1 },
			{ x: 520, y: 150, rx: 43, ry: 29, angle: -0.9, color: 3 },
			{ x: 492, y: 295, rx: 73, ry: 39, angle: 0.4, color: 2 },
			{ x: 562, y: 313, rx: 33, ry: 24, angle: -0.4, color: 1 },
			{ x: 240, y: 403, rx: 58, ry: 34, angle: 0.25, color: 4 },
			{ x: 353, y: 438, rx: 38, ry: 25, angle: -0.7, color: 0 },
			{ x: 600, y: 430, rx: 27, ry: 17, angle: 0.9, color: 3 }
		];
		for (const { x, y, rx, ry, angle, color } of patches) {
			const hue = palettes.holi[color];
			ctx.save();
			ctx.translate(x, y);
			ctx.rotate(angle);
			// Layer uneven, diffuse stains beneath the visible individual grains.
			for (let i = 0; i < 7; i++) {
				ctx.save();
				ctx.translate((random() - 0.5) * rx, (random() - 0.5) * ry);
				ctx.scale(rx * (0.35 + random() * 0.4), ry * (0.6 + random() * 0.4));
				const haze = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
				haze.addColorStop(0, hue + '72');
				haze.addColorStop(0.5, hue + '32');
				haze.addColorStop(1, hue + '00');
				ctx.fillStyle = haze;
				ctx.fillRect(-1, -1, 2, 2);
				ctx.restore();
			}
			const phase = random() * Math.PI * 2;
			for (let i = 0; i < rx * ry * 0.65; i++) {
				const a = random() * Math.PI * 2;
				const r = Math.pow(random(), 0.85) * (0.9 + Math.sin(a * 3 + phase) * 0.18);
				const spread = i % 13 === 0 ? 1.55 : 1;
				ctx.globalAlpha = (0.28 + random() * 0.6) * (1 - Math.min(r, 1) * 0.65);
				dot(
					ctx,
					Math.cos(a) * r * rx * spread,
					Math.sin(a) * r * ry * spread,
					0.45 + random() * 1.45,
					i % 9 === 0 ? '#fff5e7' : hue
				);
			}
			ctx.restore();
		}
	});
}
function confetti(id: Holiday) {
	return texture(768, 512, (ctx) => {
		for (let i = 0; i < 110; i++) {
			const x = 22 + ((i * 173 + 37) % 724),
				y = 24 + ((i * 101 + 63) % 464);
			ctx.save();
			ctx.translate(x, y);
			ctx.rotate(i * 2.399963);
			ctx.fillStyle = palettes[id][i % palettes[id].length];
			if (i % 4 === 0) star(ctx, 0, 0, 6, ctx.fillStyle);
			else ctx.fillRect(-3, -5, 6, 11);
			ctx.restore();
		}
	});
}
function gift(b: Batch, x: number, z: number, w: number, h: number, color: string) {
	b.box(color, [x, h / 2, z], [w, h, 0.22]);
	b.box('#f1d17a', [x, h / 2, z], [0.035, h + 0.003, 0.224]);
	b.box('#f1d17a', [x, h + 0.004, z], [w + 0.003, 0.008, 0.04]);
}
export function buildChristmasTree(b: Batch) {
	b.group([CHRISTMAS_TREE.x, 0, CHRISTMAS_TREE.z], 0, () => {
		b.add('cylinder', '#805644', [0, 0.09, 0], [0.19, 0.18, 0.15]);
		b.box('#62422e', [0, 0.27, 0], [0.09, 0.28, 0.09]);
		const tiers = [
			{ y: 0.43, width: CHRISTMAS_TREE.halfX, depth: CHRISTMAS_TREE.halfZ, h: 0.53 },
			{ y: 0.7, width: 0.38, depth: 0.17, h: 0.52 },
			{ y: 0.96, width: 0.3, depth: 0.15, h: 0.5 },
			{ y: 1.2, width: 0.22, depth: 0.12, h: 0.43 },
			{ y: 1.43, width: 0.14, depth: 0.08, h: 0.4 }
		];
		for (const [i, tier] of tiers.entries()) {
			b.add(
				'cone',
				i % 2 ? '#3c7a50' : '#285b40',
				[0, tier.y, 0],
				[tier.width, tier.h, tier.depth]
			);
			for (let j = 0; j < 3; j++) {
				const a = Math.PI * (0.13 + j * 0.37),
					r = tier.width * 0.75;
				b.add(
					'sphere',
					['#c54a3e', '#e8bb51', '#a5d0b6'][(i + j) % 3],
					[Math.cos(a) * r, tier.y - tier.h * 0.24, Math.sin(a) * tier.depth * 0.78],
					[0.033, 0.033, 0.033]
				);
			}
			for (let j = 0; j < 5; j++) {
				const a = (Math.PI * j) / 4;
				b.box(
					'#e6c05e',
					[
						Math.cos(a) * tier.width * 0.66,
						tier.y - tier.h * 0.15,
						Math.sin(a) * tier.depth * 0.75
					],
					[0.045, 0.023, 0.023],
					[0, -a, 0]
				);
			}
		}
		b.box('#f4cc61', [0, 1.69, 0], [0.14, 0.14, 0.04], [0, 0, Math.PI / 4]);
	});
}
function birthdayBalloons(b: Batch, theme: HolidayTheme) {
	const colors = palettes[theme.id];
	for (const side of [-1, 1])
		for (let i = 0; i < 3; i++) {
			const at = WINDOW.x + side * 0.76,
				x = at + side * (i % 2 ? 0.12 : -0.06),
				y = 1.84 + 0.26 * i,
				z = -2.73 + 0.025 * (i % 2);
			b.add(
				'sphere',
				colors[(i + (side > 0 ? 1 : 0)) % colors.length],
				[x, y, z],
				[0.13, 0.17, 0.09]
			);
			b.add('cone', colors[i % colors.length], [x, y - 0.17, z], [0.023, 0.045, 0.023]);
			b.box(
				'#a18562',
				[x + (at - x) * 0.45, y - 0.33, z],
				[0.009, 0.32, 0.009],
				[0, 0, side * (i % 2 ? 0.25 : -0.09)]
			);
		}
}
function buildProps(b: Batch, theme: HolidayTheme) {
	const colors = palettes[theme.id];
	const diya = (x: number) => {
		b.add('cylinder', '#ad6e43', [x, 0.035, 0], [0.12, 0.07, 0.09]);
		b.add('cone', '#ffbd43', [x, 0.12, 0], [0.038, 0.13, 0.038]);
	};
	switch (theme.id) {
		case 'birthday':
			b.add('cylinder', '#dfb990', [0, 0.025, 0], [0.3, 0.05, 0.17]);
			b.add('cylinder', '#e2b98b', [0, 0.13, 0], [0.25, 0.2, 0.16]);
			b.add('cylinder', '#fff0d4', [0, 0.231, 0], [0.255, 0.04, 0.165]);
			b.add('cylinder', '#d8869b', [0, 0.3, 0], [0.17, 0.12, 0.12]);
			b.add('cylinder', '#fff0d4', [0, 0.37, 0], [0.175, 0.032, 0.125]);
			for (let i = 0; i < 7; i++) {
				const a = (i * Math.PI * 2) / 7;
				b.add(
					'sphere',
					'#d8869b',
					[Math.sin(a) * 0.23, 0.225, Math.cos(a) * 0.15],
					[0.05, 0.07, 0.05]
				);
			}
			for (let i = 0; i < 3; i++) {
				b.box(colors[i], [-0.1 + i * 0.1, 0.43, 0.025], [0.026, 0.115, 0.026]);
				b.add('cone', '#ffbc52', [-0.1 + i * 0.1, 0.51, 0.025], [0.038, 0.06, 0.038]);
			}
			gift(b, -0.48, 0, 0.23, 0.23, colors[0]);
			gift(b, 0.48, 0, 0.24, 0.24, colors[2]);
			break;
		case 'new-year':
			for (const x of [-0.43, 0.43]) {
				b.add('cone', colors[x < 0 ? 0 : 2], [x, 0.18, 0], [0.24, 0.36, 0.14]);
				b.box('#e5b65e', [x, 0.345, 0], [0.055, 0.055, 0.055]);
			}
			b.box('#ac804c', [0, 0.032, 0], [0.3, 0.064, 0.14]);
			b.box('#ac804c', [0, 0.13, 0], [0.05, 0.2, 0.065]);
			break;
		case 'republic-day':
		case 'independence-day':
			for (const x of [-0.34, 0.34]) {
				b.cylinder('#8b6748', [x, 0.026, 0], 0.15, 0.05);
				b.box('#775b46', [x, 0.255, 0], [0.018, 0.48, 0.018]);
			}
			break;
		case 'holi':
			for (let i = 0; i < 5; i++) {
				const x = -0.48 + i * 0.24;
				b.cylinder('#b7a28b', [x, 0.025, 0], 0.105, 0.045);
				b.add('cone', colors[i], [x, 0.075, 0], [0.105, 0.085, 0.105]);
			}
			break;
		case 'easter':
			b.add('cylinder', '#b89464', [0, 0.065, 0], [0.4, 0.13, 0.15]);
			for (let i = 0; i < 5; i++) {
				const a = (i * Math.PI * 2) / 5;
				b.add(
					'sphere',
					colors[i],
					[Math.cos(a) * 0.15, 0.16, Math.sin(a) * 0.07],
					[0.1, 0.15, 0.075]
				);
			}
			break;
		case 'onam':
			for (const x of [-0.38, 0.38]) diya(x);
			b.add('cylinder', '#a76b37', [0, 0.04, 0], [0.32, 0.075, 0.14]);
			b.add('cone', '#f5bd3d', [0, 0.125, 0], [0.24, 0.13, 0.12]);
			break;
		case 'ganesh-chaturthi':
			b.add('cylinder', '#b34c44', [0, 0.035, 0], [0.3, 0.07, 0.15]);
			b.add('sphere', '#e6a06e', [0, 0.22, 0], [0.15, 0.24, 0.12]);
			b.add('sphere', '#e6a06e', [0, 0.4, 0.025], [0.13, 0.12, 0.1]);
			for (const s of [-1, 1]) {
				b.add('sphere', '#d78764', [s * 0.115, 0.4, 0.02], [0.09, 0.105, 0.035]);
				b.add('sphere', '#d18d61', [s * 0.12, 0.14, 0.065], [0.1, 0.08, 0.07]);
				b.box('#e6a06e', [s * 0.13, 0.25, 0.045], [0.075, 0.14, 0.07], [0, 0, s * 0.65]);
			}
			b.add('sphere', '#e6a06e', [0, 0.335, 0.12], [0.035, 0.09, 0.035]);
			b.add('sphere', '#e6a06e', [0.035, 0.267, 0.143], [0.06, 0.035, 0.035]);
			for (const side of [-1, 1])
				b.box('#704e43', [side * 0.042, 0.414, 0.116], [0.018, 0.012, 0.008]);
			b.box('#b84a43', [0, 0.46, 0.112], [0.018, 0.035, 0.008]);
			b.add('cone', '#e9ba53', [0, 0.535, 0.025], [0.1, 0.15, 0.09]);
			for (const x of [-0.36, 0.36]) diya(x);
			break;
		case 'dussehra':
			for (const x of [-0.38, 0.38]) diya(x);
			b.add('sphere', '#b7583f', [0, 0.16, 0], [0.19, 0.16, 0.14]);
			b.add('cone', '#e9bd56', [0, 0.34, 0], [0.13, 0.24, 0.12]);
			for (const s of [-1, 1])
				b.box(colors[s < 0 ? 1 : 2], [s * 0.2, 0.24, 0], [0.045, 0.36, 0.045], [0, 0, s * 0.6]);
			break;
		case 'halloween':
			for (const [x, r] of [
				[-0.4, 0.18],
				[0, 0.24],
				[0.43, 0.155]
			]) {
				b.add('sphere', '#d77b2c', [x, r * 0.78, 0], [r, r * 0.76, r * 0.64]);
				b.box('#567542', [x, r * 1.55, 0], [0.04, 0.075, 0.045]);
				for (const s of [-1, 1])
					b.add(
						'cone',
						'#ffdc85',
						[x + s * r * 0.35, r * 0.95, r * 0.62],
						[r * 0.17, r * 0.23, 0.008],
						[0, 0, Math.PI]
					);
				b.box('#ffd26b', [x, r * 0.45, r * 0.61], [r * 0.72, 0.038, 0.012]);
			}
			break;
		case 'diwali':
			for (let i = 0; i < 5; i++) diya(-0.47 + i * 0.235);
			break;
	}
}
export function createHolidayDecor(theme: HolidayTheme) {
	const group = new Group();
	group.name = 'holiday:' + theme.id;
	const disposers: (() => void)[] = [];
	const plane = (map: CanvasTexture, size: [number, number], position: Vec3, rotation: Vec3) => {
		const geometry = new PlaneGeometry(...size),
			material = new MeshBasicMaterial({
				map,
				transparent: true,
				depthWrite: false,
				side: DoubleSide
			});
		const mesh = new Mesh(geometry, material);
		mesh.position.set(...position);
		mesh.rotation.set(...rotation);
		group.add(mesh);
		disposers.push(() => {
			map.dispose();
			geometry.dispose();
			material.dispose();
		});
	};
	plane(garland(theme, true), [6.7, 0.39], [0, 2.85, ROOM.minZ + 0.026], [0, 0, 0]);
	plane(garland(theme, false), [3.9, 0.4], [ROOM.minX + 0.026, 2.84, -0.6], [0, Math.PI / 2, 0]);
	plane(windowDressing(theme), [1.79, 1.66], [WINDOW.x, 1.91, -2.716], [0, 0, 0]);
	const feature = wallFeature(theme);
	if (feature) plane(feature, [0.62, 0.62], [ROOM.minX + 0.035, 2.38, 1.61], [0, Math.PI / 2, 0]);
	const batch = new Batch(),
		ledgeY = 0.65;
	if (theme.id === 'christmas') {
		buildChristmasTree(batch);
		batch.group([WINDOW.x, 0, -2.79], 0, () => {
			gift(batch, -0.59, 0, 0.27, 0.27, '#af383f');
			gift(batch, 0.53, 0, 0.22, 0.34, '#285f47');
			gift(batch, 0.77, 0, 0.22, 0.19, '#ca9c4e');
		});
	} else {
		batch.wood('#a97953', [WINDOW.x, ledgeY - 0.045, -2.79], [1.3, 0.09, 0.36]);
		for (const x of [-0.43, 0.43])
			batch.box('#8b674b', [WINDOW.x + x, ledgeY - 0.25, -2.91], [0.06, 0.34, 0.12]);
		batch.group([WINDOW.x, ledgeY, -2.79], 0, () => buildProps(batch, theme));
	}
	if (theme.id === 'birthday' || theme.id === 'new-year') birthdayBalloons(batch, theme);
	const geometry = batch.build(),
		material = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
	group.add(new Mesh(geometry, material));
	disposers.push(() => {
		geometry.dispose();
		material.dispose();
	});
	if (theme.id === 'holi')
		plane(
			holiPowder(),
			[RUG.width - 0.1, RUG.depth - 0.1],
			[RUG.x, 0.009, RUG.z],
			[-Math.PI / 2, 0, 0]
		);
	else if (usesBareFloor(theme.id))
		plane(floorMat(theme.id), [1.82, 1.82], [RUG.x, 0.009, RUG.z], [-Math.PI / 2, 0, 0]);
	if (theme.id === 'birthday' || theme.id === 'new-year')
		plane(
			confetti(theme.id),
			[RUG.width - 0.1, RUG.depth - 0.1],
			[RUG.x, RUG.top + 0.008, RUG.z],
			[-Math.PI / 2, 0, 0]
		);
	if (national(theme.id))
		for (const x of [-0.34, 0.34])
			plane(
				texture(300, 200, (ctx) => flag(ctx, 0, 0, 300)),
				[0.3, 0.2],
				[WINDOW.x + x + 0.15, ledgeY + 0.37, -2.78],
				[0, 0, 0]
			);
	if (theme.id === 'new-year') {
		const plaque = texture(320, 320, (ctx) => {
			const c = 160;
			dot(ctx, c, c, 154, '#be9954');
			dot(ctx, c, c, 139, '#f6e9c8');
			for (let i = 0; i < 12; i++) {
				const a = (i * Math.PI) / 6;
				dot(ctx, c + 115 * Math.sin(a), c + 115 * Math.cos(a), 5, '#795d3b');
			}
			ctx.strokeStyle = '#4f4350';
			ctx.lineWidth = 12;
			ctx.lineCap = 'round';
			ctx.beginPath();
			ctx.moveTo(c - 12, c - 90);
			ctx.lineTo(c, c);
			ctx.lineTo(c, c - 115);
			ctx.stroke();
		});
		plane(plaque, [0.34, 0.34], [WINDOW.x, ledgeY + 0.23, -2.72], [0, 0, 0]);
	}
	return {
		group,
		dispose() {
			group.removeFromParent();
			disposers.forEach((dispose) => dispose());
		}
	};
}
