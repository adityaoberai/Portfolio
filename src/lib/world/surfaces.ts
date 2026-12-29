import { CanvasTexture, SRGBColorSpace, type BufferGeometry } from 'three';
import { gameSpines } from '../data/games';
import { BOARD, CABINET, FOOTPRINTS, MIRROR, ROOM, RUG } from './layout';

// One atlas for the static batch. Coordinates are in canvas pixels, top left first.
// Leave gutters between swatches so the smaller mip levels don't pick up a neighbour.
const size = 1024;
const tiles = {
	plain: [992, 992, 0, 0],
	floor: [0, 0, 640, 568],
	back: [0, 584, 640, 208],
	left: [0, 808, 640, 216],
	rug: [656, 0, 368, 280],
	wood: [656, 296, 368, 216],
	linen: [656, 528, 368, 192],
	games: [656, 736, 352, 192],
	plaster: [656, 944, 304, 72]
} as const;
export type Finish = keyof typeof tiles;

export function mapFinish(geometry: BufferGeometry, finish: Finish) {
	const [x, y, w, h] = tiles[finish];
	const uv = geometry.getAttribute('uv');
	const pos = geometry.getAttribute('position');
	for (let i = 0; i < uv.count; i++) {
		let u = uv.getX(i);
		let v = 1 - uv.getY(i);
		// Project across the doorway so all three wall pieces share the same shading.
		if (finish === 'left') {
			u = (ROOM.maxZ - pos.getZ(i)) / (ROOM.maxZ - ROOM.minZ);
			v = 1 - pos.getY(i) / ROOM.wallHeight;
		}
		uv.setXY(i, (x + u * w) / size, 1 - (y + v * h) / size);
	}
}

type Brush = CanvasRenderingContext2D;

function paint(width: number, height: number) {
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const brush = canvas.getContext('2d');
	if (!brush) throw new Error('Cannot paint room surfaces');
	return brush;
}

function texture(brush: Brush) {
	const map = new CanvasTexture(brush.canvas);
	map.colorSpace = SRGBColorSpace;
	return map;
}

// Draw outside the canvas and offset just the blurred shadow back onto it.
// shadowBlur and shadowOffsetX are in screen pixels even when the brush is scaled.
function shade(
	c: Brush,
	x: number,
	y: number,
	w: number,
	h: number,
	blur: number,
	strength: number
) {
	c.save();
	c.fillStyle = '#000';
	c.shadowColor = `rgba(44,24,17,${strength})`;
	const matrix = c.getTransform();
	c.shadowBlur = blur * Math.hypot(matrix.a, matrix.b);
	c.shadowOffsetX = size;
	matrix.e -= size;
	c.setTransform(matrix);
	c.beginPath();
	c.roundRect(x, y, w, h, Math.min(blur / 2, w / 2, h / 2));
	c.fill();
	c.restore();
}

function wall(c: Brush, back: boolean) {
	c.scale(c.canvas.width / (back ? 7.15 : 6.2), c.canvas.height / ROOM.wallHeight);
	const width = back ? 7.15 : 6.2;
	shade(c, back ? -1 : width, 0, 1, 3.1, 1.2, 0.55);
	shade(c, 0, -1, width, 1, 0.32, 0.22);
	shade(c, 0, 2.94, width, 1, 1.3, 0.48);
	if (back) {
		for (const [{ x, halfX, halfZ, angle }, height] of [
			[FOOTPRINTS.shelf, 2.3],
			[FOOTPRINTS.cabinet, CABINET.height],
			[FOOTPRINTS.mirror, MIRROR.glass.height + 0.14]
		] as const) {
			const span = Math.abs(halfX * Math.cos(angle)) + Math.abs(halfZ * Math.sin(angle));
			shade(c, x + 3.65 - span, 3.13 - height, span * 2, height, 0.42, 0.6);
		}
	} else {
		shade(
			c,
			ROOM.maxZ - BOARD.z - BOARD.width / 2,
			3.14 - BOARD.y - BOARD.height / 2,
			BOARD.width,
			BOARD.height,
			0.15,
			0.45
		);
		shade(c, 0.27, 0.9, 0.9, 2.2, 0.18, 0.42);
		shade(c, 2.4, 2.29, 1.5, 0.8, 0.55, 0.42);
	}
}

function carpet(c: Brush) {
	// A rust and indigo flatweave with stepped diamonds and a double selvedge.
	c.fillStyle = '#b8593d';
	c.fillRect(0, 0, 368, 280);
	for (const [inset, color] of [
		[5, '#f1cf99'],
		[9, '#493f3c'],
		[21, '#ebc18a'],
		[25, '#a84e35'],
		[30, '#d4855d']
	] as const) {
		c.fillStyle = color;
		c.fillRect(inset, inset, 368 - 2 * inset, 280 - 2 * inset);
	}
	function diamond(x: number, y: number, r: number, color: string) {
		c.fillStyle = color;
		c.beginPath();
		c.moveTo(x - r, y);
		c.lineTo(x, y - r);
		c.lineTo(x + r, y);
		c.lineTo(x, y + r);
		c.fill();
	}
	for (let i = 0; i < 22; i++) {
		for (const y of [15, 265]) diamond(16 + i * 16, y, 4, '#edc48d');
	}
	for (let i = 0; i < 14; i++) {
		for (const x of [15, 353]) diamond(x, 36 + i * 16, 4, '#edc48d');
	}
	for (const x of [88, 184, 280]) {
		for (const y of [47, 233]) diamond(x, y, 9, '#f5c99a');
		for (const [r, color] of [
			[49, '#f1c28c'],
			[44, '#a94e36'],
			[34, '#f1c28c'],
			[29, '#425453'],
			[15, '#f1c28c'],
			[9, '#be5f43']
		] as const)
			diamond(x, 140, r, color);
	}
	for (const x of [40, 136, 232, 328])
		for (const y of [87, 193]) {
			diamond(x, y, 18, '#ae523b');
			diamond(x, y, 11, '#efc591');
			diamond(x, y, 6, '#425453');
		}
}

export function roomSurfaces() {
	// Deterministic grain, independent of the animation loop and the visitor's device.
	let seed = 817;
	const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
	const atlas = paint(size, size);
	// Keep the same planks and furniture shading in both versions of the floor.
	// Only the rug's baked contact shadow changes.
	let bareFloor!: ImageData;
	let shadedFloor!: ImageData;
	let rugShadow = true;
	atlas.fillStyle = 'white';
	atlas.fillRect(0, 0, size, size);
	function tile(key: Finish, draw: (c: Brush) => void) {
		const [x, y, w, h] = tiles[key];
		const c = paint(w, h);
		c.fillStyle = '#fff';
		c.fillRect(0, 0, w, h);
		draw(c);
		atlas.drawImage(c.canvas, x, y);
		// Extrude the edges to keep the filtering seamless at a distance.
		for (const dx of [-1, 1]) {
			atlas.drawImage(c.canvas, dx < 0 ? 0 : w - 1, 0, 1, h, dx < 0 ? x - 8 : x + w, y, 8, h);
			atlas.drawImage(c.canvas, 0, dx < 0 ? 0 : h - 1, w, 1, x, dx < 0 ? y - 8 : y + h, w, 8);
		}
	}
	function grain(c: Brush, w: number, h: number) {
		for (let i = 0; i < w * 1.6; i++) {
			const x = random() * w;
			const y = random() * h;
			const bend = random() * 5 - 2.5;
			c.strokeStyle = `rgba(79,40,18,${random() * 0.095})`;
			c.beginPath();
			c.moveTo(x, y - h * 0.55);
			c.bezierCurveTo(x + bend, y - h * 0.2, x - bend, y + h * 0.16, x, y + h * 0.55);
			c.stroke();
		}
	}
	tile('floor', (c) => {
		const w = 640 / 19;
		c.fillStyle = '#88654b';
		c.fillRect(0, 0, 640, 568);
		const boards = ['#d8b28a', '#e4c49b', '#d6ae83', '#e2bb90', '#e4c39f', '#d7b48c'];
		for (let i = 0; i < 19; i++) {
			for (let y = -((i * 73) % 198); y < 568; y += 198) {
				c.fillStyle = boards[Math.floor(random() * boards.length)];
				c.fillRect(i * w + 0.5, y + 0.5, w - 0.8, 197);
				c.fillStyle = '#ffffff55';
				c.fillRect(i * w + 0.6, y + 1, 1, 196);
			}
		}
		grain(c, 640, 568);
		c.scale(640 / 7, 568 / 6.2);
		c.translate(3.5, 3);
		shade(c, -4, -3, 0.5, 6.2, 0.75, 0.8);
		shade(c, -3.5, -4, 7, 1, 0.75, 0.8);
		for (const item of Object.values(FOOTPRINTS)) {
			const { x, z, angle } = item;
			const halfX = item === FOOTPRINTS.sideTable ? 0.16 : item.halfX;
			const halfZ = item === FOOTPRINTS.sideTable ? 0.16 : item.halfZ;
			c.save();
			c.translate(x, z);
			c.rotate(-angle);
			shade(c, -halfX, -halfZ, 2 * halfX, 2 * halfZ, 0.36, 0.57);
			shade(c, -halfX, -halfZ, 2 * halfX, 2 * halfZ, 0.1, 0.44);
			c.restore();
		}
		bareFloor = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
		shade(c, RUG.x - RUG.width / 2, RUG.z - RUG.depth / 2, RUG.width, RUG.depth, 0.08, 0.68);
		shadedFloor = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
	});
	tile('back', (c) => wall(c, true));
	tile('left', (c) => wall(c, false));
	// Gentle light falloff at the corners without the furniture shadows
	// painted into the other walls.
	tile('plaster', (c) => {
		const { width: w, height: h } = c.canvas;
		for (const x of [-8, w]) shade(c, x, 0, 8, h, 22, 0.52);
		shade(c, 0, -8, w, 8, 12, 0.34);
		shade(c, 0, h, w, 12, 26, 0.46);
	});
	tile('wood', (c) => {
		c.rotate(-Math.PI / 2);
		c.translate(-216, 0);
		grain(c, 216, 368);
	});
	tile('rug', carpet);
	tile('linen', (c) => {
		for (let y = 0; y < 192; y += 2) {
			c.fillStyle = `rgba(70,55,45,${random() * 0.16})`;
			c.fillRect(0, y, 368, 1);
		}
		for (let x = 0; x < 368; x += 3) {
			c.fillStyle = '#523c3015';
			c.fillRect(x, 0, 1, 192);
		}
	});
	tile('games', (c) => {
		const w = c.canvas.width / gameSpines.length;
		c.fillStyle = '#201f20';
		c.fillRect(0, 0, c.canvas.width, c.canvas.height);
		c.textAlign = 'center';
		for (const game of gameSpines) {
			c.fillStyle = game.spine;
			c.fillRect(1, 0, w - 2, 192);
			c.fillStyle = '#f7efdf';
			c.fillRect(1, 6, w - 2, 18);
			c.fillRect(5, 174, w - 10, 5);
			c.fillStyle = '#1c2126';
			c.font = 'bold 13px sans-serif';
			c.fillText('PC', w / 2, 20, w - 4);
			c.save();
			c.translate(w / 2, 98);
			c.rotate(Math.PI / 2);
			c.fillStyle = '#fff9e9';
			c.font = 'bold 18px sans-serif';
			c.fillText(game.title, 0, 6, 134);
			c.restore();
			c.translate(w, 0);
		}
	});
	const map = texture(atlas);
	return {
		map,
		get rugShadowVisible() {
			return rugShadow;
		},
		// Diagnostics: sample the actual painted floor, not just the visibility flag.
		get rugFloorSample() {
			const x = Math.floor(((RUG.x + 3.5) * 640) / 7);
			const y = Math.floor(((RUG.z + 3) * 568) / 6.2);
			return Array.from(atlas.getImageData(x, y, 1, 1).data.slice(0, 3));
		},
		setRugShadow(visible: boolean) {
			if (rugShadow === visible) return;
			rugShadow = visible;
			// The rug is well inside the floor tile, so the atlas gutters are unchanged.
			atlas.putImageData(visible ? shadedFloor : bareFloor, tiles.floor[0], tiles.floor[1]);
			map.needsUpdate = true;
		}
	};
}

export function lampGlow() {
	const c = paint(64, 64);
	const fade = c.createRadialGradient(32, 32, 0, 32, 32, 32);
	fade.addColorStop(0, '#ffe9bb');
	fade.addColorStop(0.35, '#ffbd6240');
	fade.addColorStop(1, '#ffad4700');
	c.fillStyle = fade;
	c.fillRect(0, 0, 64, 64);
	return texture(c);
}

export function softShadow() {
	const c = paint(128, 128);
	const fade = c.createRadialGradient(64, 64, 0, 64, 64, 64);
	fade.addColorStop(0, '#321f18db');
	fade.addColorStop(0.5, '#321f1855');
	fade.addColorStop(1, '#321f1800');
	c.fillStyle = fade;
	c.fillRect(0, 0, 128, 128);
	return texture(c);
}

// Project the four window panes across the boards and carpet with soft edges.
export function windowPattern() {
	const c = paint(256, 256);
	c.translate(128, 128);
	c.transform(1, 0, 0.5, 1, 0, 0);
	for (const x of [-79, 4])
		for (const y of [-90, 4]) {
			shade(c, x, y, 73, 84, 10, 1);
		}
	c.globalCompositeOperation = 'source-in';
	c.fillStyle = '#fff';
	c.fillRect(-240, -240, 480, 480);
	return texture(c);
}
