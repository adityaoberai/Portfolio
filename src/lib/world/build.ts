import {
	BoxGeometry,
	CircleGeometry,
	Color,
	ConeGeometry,
	CylinderGeometry,
	Euler,
	Float32BufferAttribute,
	Matrix4,
	PlaneGeometry,
	Quaternion,
	SphereGeometry,
	Vector3,
	type BufferGeometry
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mapFinish, type Finish } from './surfaces';
import { books } from '../data/books';
import { games, gameCover, gameSpines, switchCases } from '../data/games';
import {
	BED,
	GAME_TABLE,
	CABINET,
	WALL_PRINTS,
	WINDOW,
	WINDOW_SILL,
	DESK,
	DOORWAY,
	FLAG,
	BOARD,
	FOOTPRINTS,
	GRAMOPHONE,
	LANYARDS,
	LAPTOP,
	MIRROR,
	ROOM,
	RUG,
	SHELF,
	SIDE_TABLE,
	type Vec3
} from './layout';

type Shape = 'box' | 'cylinder' | 'sphere' | 'disc' | 'spot' | 'stick' | 'cone' | 'plane';

type BaseShape = Shape | 'smallSphere' | 'tinySphere' | 'smallCylinder';

function createBases(): Record<BaseShape, BufferGeometry> {
	return {
		box: new BoxGeometry(1, 1, 1),
		cylinder: new CylinderGeometry(1, 1, 1, 10),
		sphere: new SphereGeometry(1, 10, 6),
		smallSphere: new SphereGeometry(1, 8, 4),
		tinySphere: new SphereGeometry(1, 6, 3),
		smallCylinder: new CylinderGeometry(1, 1, 1, 6),
		// Thirty-two segments keep the small stacked vinyl grooves smooth at room scale.
		disc: new CircleGeometry(1, 32),
		stick: new CylinderGeometry(1, 0.8, 1, 6),
		spot: new CircleGeometry(1, 10),
		cone: new ConeGeometry(1, 1, 8),
		plane: new PlaneGeometry(1, 1)
	};
}

// Collects primitive parts with per-vertex colour, then merges them into a single
// geometry: the whole static room costs one draw call per material.
export class Batch {
	private parts: BufferGeometry[] = [];
	private stack: Matrix4[] = [new Matrix4()];
	private readonly bases = createBases();
	private readonly textured: boolean;
	constructor(atlas?: 'surfaces') {
		this.textured = atlas === 'surfaces';
	}

	private get top() {
		return this.stack[this.stack.length - 1];
	}
	group(position: Vec3, rotation: Vec3 | number, draw: () => void, scale = 1) {
		const euler = typeof rotation === 'number' ? new Euler(0, rotation, 0) : new Euler(...rotation);
		const local = new Matrix4().compose(
			new Vector3(...position),
			new Quaternion().setFromEuler(euler),
			new Vector3(scale, scale, scale)
		);
		this.stack.push(this.top.clone().multiply(local));
		draw();
		this.stack.pop();
	}

	add(
		shape: Shape,
		color: string,
		position: Vec3,
		scale: Vec3,
		rotation: Vec3 = [0, 0, 0],
		finish: Finish = 'plain',
		radius = 0
	) {
		// Keep tiny ornaments within the geometry budget without changing their layout.
		const base: BaseShape =
			shape === 'sphere' && Math.max(...scale) <= 0.035
				? 'tinySphere'
				: shape === 'sphere' && Math.max(...scale) <= 0.085
					? 'smallSphere'
					: shape === 'cylinder' && Math.max(scale[0], scale[2]) <= 0.035
						? 'smallCylinder'
						: shape;
		const geometry = radius
			? new RoundedBoxGeometry(...scale, 1, radius)
			: this.bases[base].clone();
		if (radius) {
			// RoundedBoxGeometry emits independent triangles. Keep the batch indexed.
			geometry.setIndex(
				Array.from({ length: geometry.getAttribute('position').count }, (_, i) => i)
			);
		}
		const local = new Matrix4().compose(
			new Vector3(...position),
			new Quaternion().setFromEuler(new Euler(...rotation)),
			radius ? new Vector3(1, 1, 1) : new Vector3(...scale)
		);
		geometry.applyMatrix4(this.top.clone().multiply(local));
		if (this.textured) mapFinish(geometry, finish);
		const { r, g, b } = new Color(color);
		const count = geometry.getAttribute('position').count;
		const colors = new Float32Array(count * 3);
		for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
		geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
		this.parts.push(geometry);
	}

	box(color: string, position: Vec3, scale: Vec3, rotation?: Vec3) {
		this.add('box', color, position, scale, rotation);
	}

	wood(color: string, position: Vec3, scale: Vec3) {
		this.add('box', color, position, scale, undefined, 'wood');
	}

	cushion(color: string, position: Vec3, scale: Vec3, rotation?: Vec3) {
		this.add('box', color, position, scale, rotation, 'linen', 0.05);
	}

	cylinder(color: string, position: Vec3, radius: number, height: number, rotation?: Vec3) {
		this.add('cylinder', color, position, [radius, height, radius], rotation);
	}

	// A flat picture facing local +z that shows one cell of a texture atlas:
	// `cell` is [left, bottom, right, top] in texture coordinates (0 to 1).
	picture(position: Vec3, width: number, height: number, rotation: Vec3, cell: number[]) {
		this.add('plane', '#ffffff', position, [width, height, 1], rotation);
		const uv = this.parts[this.parts.length - 1].getAttribute('uv');
		const [left, bottom, right, top] = cell;
		for (let i = 0; i < uv.count; i++)
			uv.setXY(i, left + uv.getX(i) * (right - left), bottom + uv.getY(i) * (top - bottom));
	}

	build(): BufferGeometry {
		const merged = mergeGeometries(this.parts, false);
		this.parts.forEach((part) => part.dispose());
		Object.values(this.bases).forEach((base) => base.dispose());
		this.parts = [];
		if (!merged) throw new Error('Room geometry could not be merged');
		return merged;
	}
}

// Blastoise, local +z facing forward: the figure on top of the shelf, after
// Aditya's plush. Sky-blue and stocky: a big cream belly with a stitched seam, a
// black collar, a wide head with an open red-and-pink mouth, angled eyes and black
// ears; a brown shell with a pale rim; grey cannons over the shoulders; white claws.
export function blastoise(b: Batch) {
	const blue = '#56afdc';
	const claw = '#f6f5ef';
	// Legs and feet.
	for (const side of [-1, 1]) {
		const x = side * 0.1;
		b.add('sphere', blue, [x, 0.13, 0.03], [0.09, 0.095, 0.1]);
		b.add('sphere', blue, [x, 0.045, 0.07], [0.085, 0.05, 0.1]);
		for (const dx of [-0.035, 0.035])
			b.add('cone', claw, [x + dx, 0.03, 0.165], [0.018, 0.04, 0.018], [Math.PI / 2, 0, 0]);
	}
	// Shell, its pale rim, the body, and the belly.
	b.add('sphere', '#5b4030', [0, 0.31, -0.1], [0.2, 0.2, 0.12]);
	b.add('sphere', '#e3e2da', [0, 0.3, -0.03], [0.2, 0.215, 0.11]);
	b.add('sphere', blue, [0, 0.27, 0], [0.165, 0.18, 0.13]);
	b.add('sphere', '#f2ecb0', [0, 0.26, 0.07], [0.135, 0.165, 0.08]);
	b.box('#d6cb7a', [0, 0.32, 0.146], [0.1, 0.006, 0.006]);
	b.box('#d6cb7a', [0, 0.17, 0.142], [0.006, 0.08, 0.006]);
	// Arms with white claws.
	for (const side of [-1, 1]) {
		b.add('sphere', blue, [side * 0.175, 0.32, 0.03], [0.065, 0.095, 0.065], [0, 0, side * 0.35]);
		b.add('sphere', blue, [side * 0.2, 0.22, 0.08], [0.055, 0.06, 0.065]);
		for (const dx of [-0.02, 0.02])
			b.add(
				'cone',
				claw,
				[side * 0.2 + dx, 0.2, 0.145],
				[0.014, 0.035, 0.014],
				[Math.PI / 2 + 0.4, 0, 0]
			);
	}
	// Collar, head, snout, and the open mouth.
	b.add('cylinder', '#1f1f1f', [0, 0.44, 0.02], [0.11, 0.04, 0.095]);
	b.add('sphere', blue, [0, 0.545, 0.03], [0.115, 0.1, 0.11]);
	b.add('sphere', '#f2ecb0', [0, 0.445, 0.1], [0.09, 0.035, 0.075]);
	b.box('#b3262c', [0, 0.49, 0.165], [0.11, 0.035, 0.03]);
	b.box('#ef8c9b', [0, 0.468, 0.17], [0.085, 0.03, 0.03]);
	b.add('sphere', blue, [0, 0.535, 0.13], [0.09, 0.035, 0.07]);
	// Eyes slanting down towards the snout, and black ears.
	for (const side of [-1, 1]) {
		b.group([side * 0.068, 0.575, 0.117], [0, side * 0.6, side * 0.35], () => {
			b.box('#f4f4f0', [0, 0, 0], [0.045, 0.022, 0.01]);
			b.box('#1f1f1f', [side * -0.01, -0.002, 0.003], [0.018, 0.018, 0.01]);
		});
		b.add('cone', '#1f1f1f', [side * 0.08, 0.63, -0.01], [0.03, 0.055, 0.02], [0, 0, side * -0.4]);
	}
	// Cannons over the shoulders, splayed a little, with dark muzzles.
	for (const side of [-1, 1]) {
		const splay = side * -0.25;
		const axis = [-Math.sin(splay), 0, Math.cos(splay)];
		const base: Vec3 = [side * 0.15, 0.44, 0];
		b.add('cylinder', '#b9bab4', base, [0.042, 0.26, 0.042], [Math.PI / 2, 0, splay]);
		b.add(
			'cylinder',
			'#1f1f1f',
			[base[0] + axis[0] * 0.131, base[1], base[2] + axis[2] * 0.131],
			[0.028, 0.006, 0.028],
			[Math.PI / 2, 0, splay]
		);
	}
}

// Squirtle plush, local +z facing forward, after Aditya's own: sky-blue and
// round, a big head with red eyes, a cream belly plate with stitched seams, and a
// brown shell with a cream rim.
export function squirtle(b: Batch) {
	const blue = '#7cc5e3';
	for (const x of [-0.085, 0.085]) {
		b.add('sphere', blue, [x, 0.045, 0.05], [0.07, 0.05, 0.085]);
		b.add('sphere', blue, [x * 0.95, 0.1, 0.02], [0.075, 0.08, 0.075]);
	}
	b.add('sphere', '#b07a4f', [0, 0.22, -0.05], [0.165, 0.175, 0.12]);
	b.cylinder('#ead7a6', [0, 0.22, -0.005], 0.168, 0.035, [Math.PI / 2, 0, 0]);
	b.add('sphere', blue, [0, 0.21, 0], [0.15, 0.16, 0.13]);
	b.add('sphere', blue, [0.07, 0.08, -0.15], [0.05, 0.05, 0.06]);
	// Belly plate and its seams.
	b.box('#efdcaa', [0, 0.205, 0.12], [0.19, 0.23, 0.03]);
	b.box('#6b5440', [0, 0.205, 0.137], [0.006, 0.21, 0.004]);
	for (const y of [0.16, 0.25]) b.box('#6b5440', [0, y, 0.137], [0.17, 0.006, 0.004]);
	for (const side of [-1, 1])
		b.add('sphere', blue, [side * 0.165, 0.245, 0.04], [0.07, 0.05, 0.055], [0, 0, side * 0.6]);
	// Head, eyes, smile.
	b.add('sphere', blue, [0, 0.47, 0.02], [0.175, 0.16, 0.155]);
	for (const side of [-1, 1])
		b.group([side * 0.068, 0.49, 0.156], [0, side * 0.42, 0], () => {
			b.box('#3a2420', [0, 0, 0], [0.062, 0.076, 0.01]);
			b.box('#c7362f', [0, 0, 0.003], [0.05, 0.064, 0.01]);
			b.box('#1f1a18', [0, -0.004, 0.006], [0.022, 0.032, 0.01]);
			b.box('#fbf6ee', [side * -0.01, 0.016, 0.009], [0.014, 0.014, 0.01]);
		});
	b.box('#4a2e28', [0, 0.428, 0.168], [0.05, 0.008, 0.008]);
	for (const side of [-1, 1])
		b.box('#4a2e28', [side * 0.03, 0.434, 0.164], [0.018, 0.008, 0.008], [0, 0, side * 0.5]);
}

// Aditya's Batman cowl (gunmetal black, tall ears, white eye slits) on a foam
// display head, local +z facing forward. The lower face is open, as on his.
// 0.28 tall at scale 1; on the shelf it is scaled to the size of a real head.
export function batmanCowl(b: Batch) {
	const cowl = '#2c2e31';
	const lift = -0.06;
	b.cylinder('#3a3a38', [0, 0.008, 0], 0.06, 0.015);
	b.cylinder('#cfc8bb', [0, 0.095 + lift, 0], 0.035, 0.05);
	b.add('sphere', '#cfc8bb', [0, 0.165 + lift, 0.008], [0.062, 0.08, 0.072]);
	b.add('sphere', cowl, [0, 0.2 + lift, -0.008], [0.073, 0.075, 0.08]);
	b.box(cowl, [0, 0.198 + lift, 0.07], [0.1, 0.05, 0.03]);
	b.box('#45484c', [0, 0.222 + lift, 0.083], [0.1, 0.008, 0.008]);
	for (const side of [-1, 1]) {
		b.box(
			'#e9e6df',
			[side * 0.024, 0.205 + lift, 0.086],
			[0.03, 0.009, 0.004],
			[0, 0, side * 0.25]
		);
		b.box(cowl, [side * 0.062, 0.15 + lift, 0.025], [0.018, 0.075, 0.055]);
		b.add(
			'cone',
			cowl,
			[side * 0.036, 0.3 + lift, -0.012],
			[0.017, 0.085, 0.017],
			[0, 0, side * -0.12]
		);
	}
}

// LEGO Speed Champions DeLorean time machine (77256), local +x forward, after the
// set: a low light-grey wedge with the black side stripe and wheel arches, dark
// windows and mirrors, studs on the hood, the louvred nose with its headlights,
// trans-blue time-circuit coils arching over the rear wheels and glowing along the
// sills, the reactor and Mr. Fusion on the engine deck, the roof lights, rear
// vents and exhausts, and the tall antenna at the back.
export function legoDelorean(b: Batch) {
	const grey = '#a0a5a9';
	const dark = '#55595c';
	const black = '#232323';
	const glass = '#33434b';
	const glow = '#5fcde2';
	// Body: sills, the hood sloping down to the nose, a short cabin and roof.
	b.box(grey, [0, 0.04, 0], [0.34, 0.035, 0.15]);
	b.box(grey, [0.095, 0.062, 0], [0.15, 0.012, 0.14], [0, 0, -0.1]);
	b.box(grey, [-0.04, 0.074, 0], [0.11, 0.032, 0.118]);
	b.box(grey, [-0.045, 0.094, 0], [0.08, 0.008, 0.11]);
	for (const z of [-0.03, 0.03]) b.cylinder('#c4c8cb', [0.1, 0.07, z], 0.008, 0.006);
	// Windscreen, side windows, gull-wing door seams, mirrors.
	b.box(glass, [0.035, 0.076, 0], [0.05, 0.004, 0.11], [0, 0, -0.55]);
	for (const side of [-1, 1]) {
		const z = side * 0.06;
		b.box(glass, [-0.045, 0.078, z], [0.085, 0.02, 0.004]);
		b.box(black, [0.012, 0.062, side * 0.0605], [0.003, 0.032, 0.004]);
		b.box(black, [0.024, 0.08, side * 0.068], [0.012, 0.01, 0.014]);
	}
	// The black stripe along the sides, black wheel arches, black skirts.
	b.box(black, [0, 0.053, 0], [0.335, 0.006, 0.152]);
	b.box(black, [0, 0.03, 0], [0.13, 0.012, 0.152]);
	for (const x of [-0.11, 0.11]) b.box(black, [x, 0.059, 0], [0.075, 0.012, 0.154]);
	// Nose: louvred grille, headlights, a black splitter, a trans-blue bar.
	b.box(black, [0.171, 0.045, 0], [0.006, 0.02, 0.09]);
	for (const y of [0.04, 0.046, 0.052]) b.box(dark, [0.175, y, 0], [0.003, 0.002, 0.07]);
	b.box(black, [0.165, 0.022, 0], [0.03, 0.006, 0.15]);
	b.box(glow, [0.172, 0.03, 0], [0.006, 0.008, 0.14]);
	for (const side of [-1, 1]) b.box('#e8eef0', [0.171, 0.048, side * 0.058], [0.006, 0.014, 0.026]);
	// Engine deck: louvres, the black reactor with its glowing top, Mr. Fusion.
	b.box(dark, [-0.125, 0.07, 0], [0.09, 0.025, 0.14]);
	for (const z of [-0.04, 0, 0.04]) b.box('#2f3133', [-0.125, 0.084, z], [0.07, 0.004, 0.02]);
	b.box(black, [-0.12, 0.093, 0.035], [0.05, 0.022, 0.06]);
	b.box(glow, [-0.12, 0.105, 0.035], [0.045, 0.004, 0.05]);
	b.cylinder('#e6e7e8', [-0.15, 0.097, -0.035], 0.014, 0.03);
	b.cylinder(dark, [-0.15, 0.114, -0.035], 0.01, 0.006);
	// Roof lights, rear vents and twin exhausts.
	for (const z of [-0.02, 0.02])
		b.cylinder('#7d8285', [-0.075, 0.102, z], 0.008, 0.025, [0, 0, Math.PI / 2]);
	b.box(black, [-0.171, 0.062, 0], [0.006, 0.03, 0.12]);
	for (const y of [0.055, 0.065]) b.box(dark, [-0.175, y, 0], [0.003, 0.003, 0.1]);
	for (const z of [-0.04, 0.04])
		b.cylinder(black, [-0.176, 0.042, z], 0.01, 0.012, [0, 0, Math.PI / 2]);
	// Time circuits: a coil arching over each rear wheel, and the sills glowing.
	const arc: [number, number, number][] = [
		[-0.155, 0.066, 0.7],
		[-0.135, 0.079, 0.35],
		[-0.11, 0.084, 0],
		[-0.085, 0.079, -0.35],
		[-0.065, 0.066, -0.7]
	];
	for (const side of [-1, 1]) {
		for (const [x, y, tilt] of arc)
			b.box(glow, [x, y, side * 0.077], [0.024, 0.01, 0.006], [0, 0, tilt]);
		b.box(glow, [0, 0.02, side * 0.076], [0.3, 0.006, 0.004]);
	}
	// Wheels with grey hubs.
	for (const x of [-0.11, 0.11])
		for (const side of [-1, 1]) {
			b.cylinder(black, [x, 0.03, side * 0.07], 0.03, 0.026, [Math.PI / 2, 0, 0]);
			b.cylinder('#8d9295', [x, 0.03, side * 0.0835], 0.02, 0.002, [Math.PI / 2, 0, 0]);
		}
	// A short antenna, leaning back, with a ball at its tip.
	b.cylinder(black, [-0.178, 0.12, 0.05], 0.003, 0.08, [0, 0, 0.45]);
	b.add('sphere', black, [-0.196, 0.156, 0.05], [0.006, 0.006, 0.006]);
}

// The Manchester United flag pinned to the wall (FLAG in layout.ts), in a frame
// whose +z points out of the wall: a red backing (all that shows until the
// texture arrives), the picture with the crest, and two pins.
export function manUtdFlag(lit: Batch, picture: Batch) {
	const { width, height } = FLAG;
	const place: [Vec3, number] = [[FLAG.x, FLAG.y, FLAG.z], FLAG.angle];
	lit.group(...place, () => {
		lit.box('#c8102e', [0, 0, 0.007], [width, height, 0.008]);
		for (const dx of [-0.48, 0.48]) lit.box('#d9d4c7', [dx, 0.29, 0.016], [0.02, 0.02, 0.006]);
	});
	picture.group(...place, () =>
		picture.picture([0, 0, 0.012], width, height, [0, 0, 0], [0, 0, 1, 1])
	);
}

// The camera's view direction and screen axes, for placing details on the side of
// a round object that faces the camera.
const toCamera = new Vector3(9, 10, 12).normalize();
const screenRight = new Vector3(0, 1, 0).cross(toCamera).normalize();
const screenUp = toCamera.clone().cross(screenRight).normalize();

// White ball with its graphic as small pixel blocks: two bands either side of the
// face the camera sees, a navy panel on top, and a navy swoosh in the middle.
export function premierLeagueBall(b: Batch, [x, y, z]: Vec3, radius: number) {
	b.add('sphere', '#f4f4f1', [x, y, z], [radius, radius, radius]);
	const block = (color: string, angle: number, around: number, size = 0.032) => {
		const a = (angle * Math.PI) / 180;
		const t = (around * Math.PI) / 180;
		const d = toCamera
			.clone()
			.multiplyScalar(Math.cos(a))
			.add(screenRight.clone().multiplyScalar(Math.sin(a) * Math.cos(t)))
			.add(screenUp.clone().multiplyScalar(Math.sin(a) * Math.sin(t)))
			.multiplyScalar(radius * 0.9);
		b.box(color, [x + d.x, y + d.y, z + d.z], [size, size, size]);
	};
	const band = ['#1d2a5c', '#2f7fd1', '#f07a28', '#5ab8e8', '#1d2a5c', '#2f7fd1'];
	band.forEach((color, i) => {
		block(color, 66, -40 + i * 16);
		block(band[(i + 3) % band.length], 66, 140 + i * 16);
	});
	for (const [around, color] of [
		[75, '#1d2a5c'],
		[95, '#1d2a5c'],
		[115, '#1d2a5c'],
		[95, '#f07a28']
	] as const)
		block(color, color === '#f07a28' ? 30 : 44, around, 0.03);
	// The swoosh: a navy stroke across the middle, thicker at its start.
	const centre = toCamera.clone().multiplyScalar(radius * 0.97);
	b.group(
		[x + centre.x, y + centre.y - 0.012, z + centre.z],
		Math.atan2(toCamera.x, toCamera.z),
		() => {
			b.box('#1d2a5c', [0.012, 0, 0], [0.075, 0.009, 0.01], [0, 0, 0.18]);
			b.box('#1d2a5c', [-0.03, -0.004, 0], [0.025, 0.014, 0.01], [0, 0, -0.5]);
		}
	);
}

// A two-seat sofa, local +z facing out and its back to the wall: a terracotta
// frame, cream seat cushions, tilted back cushions, and a green throw cushion.
export function twoSeatSofa(b: Batch) {
	b.cushion('#b8644a', [0, 0.2, 0], [1.5, 0.24, 0.8]);
	b.cushion('#a85a42', [0, 0.55, -0.32], [1.5, 0.6, 0.16]);
	for (const side of [-1, 1]) {
		b.cushion('#a85a42', [side * 0.69, 0.42, 0.02], [0.12, 0.3, 0.76]);
		b.cushion('#e2c9a4', [side * 0.31, 0.37, 0.07], [0.6, 0.1, 0.58]);
		b.cushion('#c67a5a', [side * 0.31, 0.6, -0.2], [0.58, 0.32, 0.1], [-0.12, 0, 0]);
	}
	for (const x of [-0.66, 0.66])
		for (const z of [-0.32, 0.32]) b.box('#5d4a3a', [x, 0.04, z], [0.06, 0.08, 0.06]);
	b.group([-0.44, 0.53, -0.1], [-0.18, 0.15, 0], () => {
		b.cushion('#5f8f73', [0, 0, 0], [0.24, 0.22, 0.07]);
		b.box('#b5c09a', [0, 0, 0.035], [0.08, 0.08, 0.006], [0, 0, Math.PI / 4]);
	});
}

// The rotation that turns `from` to point along `to`: for a cone, a cylinder, or a
// disc laid along a slanted axis.
function turn(from: Vector3, to: Vector3): Vec3 {
	const q = new Quaternion().setFromUnitVectors(from, to.clone().normalize());
	const e = new Euler().setFromQuaternion(q);
	return [e.x, e.y, e.z];
}

// The side table by the sofa and the gramophone on it (SIDE_TABLE and GRAMOPHONE
// in layout.ts): a round walnut table on a pedestal, a cream doily, then the
// player in its own frame (+z to its front). A walnut case on a darker plinth,
// with a brass plate and a crank; a green felt platter; the arm's rest; and the
// brass horn, rising from the foot of the arm at the back and flaring towards the
// room. The record and the arm are drawn on their own (buildRecord,
// buildTonearm), since they move.
export function buildGramophone(lit: Batch) {
	const { x, z, radius, y } = SIDE_TABLE;
	lit.group([x, 0, z], 0, () => {
		lit.cylinder('#7c5a3e', [0, 0.015, 0], 0.17, 0.03);
		lit.cylinder('#8f6a4c', [0, y / 2, 0], 0.035, y - 0.04);
		lit.cylinder('#a9805c', [0, y - 0.02, 0], radius, 0.04);
		lit.add('disc', '#efe4c8', [0, y + 0.002, 0], [0.22, 0.22, 1], [-Math.PI / 2, 0, 0]);
	});
	const { record, arm } = GRAMOPHONE;
	const brass = '#c9a24a';
	lit.group([x, y, z], GRAMOPHONE.angle, () => {
		lit.box('#5e3b27', [0, 0.0125, 0], [0.35, 0.025, 0.35]);
		lit.box('#7a4e33', [0, 0.07, 0], [0.32, 0.1, 0.32]);
		lit.box('#5e3b27', [0, 0.1225, 0], [0.33, 0.005, 0.33]);
		lit.box(brass, [0, 0.07, 0.161], [0.09, 0.035, 0.004]);
		// The crank on the left-hand side, the one the camera sees.
		lit.cylinder(brass, [-0.185, 0.075, 0.04], 0.008, 0.05, [0, 0, Math.PI / 2]);
		lit.box(brass, [-0.21, 0.045, 0.04], [0.008, 0.07, 0.012]);
		lit.cylinder('#3a2a1e', [-0.225, 0.015, 0.04], 0.012, 0.035, [0, 0, Math.PI / 2]);
		lit.cylinder('#3f5b4a', [record.x, record.y - 0.004, record.z], record.radius + 0.012, 0.008);
		// The rest, under the soundbox while the record is off.
		const rest = {
			x: arm.x + Math.sin(arm.rest) * arm.length,
			z: arm.z + Math.cos(arm.rest) * arm.length
		};
		lit.cylinder('#3a2a1e', [rest.x, arm.y + 0.006, rest.z], 0.012, 0.012);
		// The horn: a foot around the arm's pivot, a neck up to an elbow, then a
		// petalled cone that flares into a wider bell, dark inside its mouth.
		lit.cylinder(brass, [arm.x, arm.y + 0.015, arm.z], 0.03, 0.03);
		const elbow = new Vector3(arm.x, 0.34, arm.z - 0.02);
		lit.cylinder(brass, [arm.x, (arm.y + elbow.y) / 2, arm.z - 0.01], 0.02, elbow.y - arm.y);
		lit.add('sphere', brass, elbow.toArray(), [0.03, 0.03, 0.03]);
		const out = new Vector3(-0.15, 0.62, 0.77).normalize();
		const back = turn(new Vector3(0, 1, 0), out.clone().negate());
		const length = 0.38;
		const bell = 0.15;
		const mouth = 0.18;
		const at = (distance: number) => elbow.clone().addScaledVector(out, distance).toArray();
		lit.add('cone', brass, at(length / 2), [0.12, length, 0.12], back);
		lit.add('cone', '#d4ad55', at(length - bell / 2), [mouth, bell, mouth], back);
		lit.add(
			'disc',
			'#5a4220',
			at(length + 0.002),
			[mouth - 0.025, mouth - 0.025, 1],
			turn(new Vector3(0, 0, 1), out)
		);
	});
}

// The record, centred on the spindle with its underside at 0: black vinyl with a
// few lighter grooves, a red label with a cream band (so the turning shows), and
// the spindle.
export function buildRecord(b: Batch) {
	const { radius } = GRAMOPHONE.record;
	const flat = [-Math.PI / 2, 0, 0] as Vec3;
	b.cylinder('#1c1c1e', [0, 0.004, 0], radius, 0.008);
	[0.118, 0.112, 0.095, 0.089, 0.072, 0.066].forEach((r, i) =>
		b.add('disc', i % 2 ? '#1c1c1e' : '#3a3a3e', [0, 0.0085 + i * 0.0003, 0], [r, r, 1], flat)
	);
	b.add('disc', '#c23b3b', [0, 0.0104, 0], [0.045, 0.045, 1], flat);
	b.box('#f1e6c8', [0, 0.0106, 0.02], [0.05, 0.0004, 0.012]);
	b.cylinder('#d9d4c7', [0, 0.014, 0], 0.005, 0.012);
}

// The tonearm, from its pivot (the origin) out along +z: a brass post and arm,
// then the soundbox, a silver disc across the arm's end, with its needle reaching
// down to the record.
export function buildTonearm(b: Batch) {
	const { arm, record } = GRAMOPHONE;
	const brass = '#c9a24a';
	// The record's top face, above the pivot; the soundbox sits just over it.
	const groove = record.y + 0.008 - arm.y;
	const soundbox = groove + 0.04;
	const height = soundbox + 0.005;
	b.cylinder(brass, [0, height / 2, 0], 0.014, height);
	b.cylinder(brass, [0, height, arm.length / 2], 0.008, arm.length, [Math.PI / 2, 0, 0]);
	b.cylinder('#cfd2d0', [0, soundbox, arm.length], 0.03, 0.014, [Math.PI / 2, 0, 0]);
	b.cylinder('#8d8b84', [0, soundbox, arm.length + 0.008], 0.02, 0.004, [Math.PI / 2, 0, 0]);
	b.box('#2f3133', [0, groove + 0.005, arm.length], [0.005, 0.01, 0.005]);
}

export function buildShell(lit: Batch) {
	lit.wood('#85593f', [-0.075, -0.2, 0.025], [7.15, 0.32, 6.35]);
	lit.wood('#b68055', [-0.075, -0.055, 0.025], [7.16, 0.04, 6.36]);
	lit.add('box', '#ffffff', [0, -0.025, 0.1], [7, 0.06, 6.2], undefined, 'floor');
	lit.add('box', '#f4ead6', [-0.075, 1.52, -3.075], [7.15, 3.1, 0.15], undefined, 'back');
	// The wall opening, frame, moving slab and hallway stencil share the same edges.
	const { z: centre, width, height } = DOORWAY;
	const above = 3.07 - height;
	lit.add(
		'box',
		'#a9bdb0',
		[-3.575, height + above / 2, centre],
		[0.15, above, width],
		undefined,
		'left'
	);
	lit.wood('#966747', [0, 0.13, -2.98], [7, 0.22, 0.05]);
	lit.wood('#c99b72', [0, 0.24, -2.97], [7, 0.035, 0.065]);
	for (const [start, end] of [
		[ROOM.minZ, centre - width / 2],
		[centre + width / 2, ROOM.maxZ]
	]) {
		const z = (start + end) / 2;
		const length = end - start;
		lit.add('box', '#a9bdb0', [-3.575, 1.52, z], [0.15, 3.1, length], undefined, 'left');
		lit.wood('#916347', [-3.48, 0.13, z], [0.05, 0.22, length]);
		lit.wood('#c99b72', [-3.47, 0.24, z], [0.065, 0.035, length]);
	}
	lit.wood('#936344', [-0.075, 3.1, -3.075], [7.25, 0.1, 0.21]);
	lit.wood('#936344', [-3.575, 3.1, 0.1], [0.21, 0.1, 6.3]);
}

// The central rug can be rolled up for floor decorations without rebuilding the room.
export function buildRug(lit: Batch) {
	lit.add(
		'box',
		'#ffffff',
		[RUG.x, RUG.top - 0.02, RUG.z],
		[RUG.width, 0.04, RUG.depth],
		undefined,
		'rug'
	);
	for (const x of [RUG.x - RUG.width / 2 - 0.04, RUG.x + RUG.width / 2 + 0.04]) {
		for (let i = 0; i < 52; i++)
			lit.add(
				'plane',
				'#e2c699',
				[x, 0.017, RUG.z - RUG.depth / 2 + 0.04 + i * 0.047],
				[0.095, 0.026, 1],
				[-Math.PI / 2, 0, 0]
			);
	}
}

// Complete the cutaway for eye-level photographs only. Group each wall in
// its own frame with +z facing into the room, like the existing back wall.
export function buildInterior(lit: Batch) {
	const { minX, maxX, minZ, maxZ, wallHeight: h } = ROOM;
	const x = (maxX + minX) / 2;
	const z = (maxZ + minZ) / 2;
	const width = maxX - minX;
	const depth = maxZ - minZ;
	function wall(span: number, color: string) {
		lit.add('plane', color, [0, h / 2, 0], [span, h, 1], undefined, 'plaster');
		lit.wood('#966747', [0, 0.13, 0.02], [span, 0.22, 0.05]);
		lit.wood('#c99b72', [0, 0.24, 0.03], [span, 0.035, 0.065]);
		lit.wood('#936344', [0, h, 0], [span, 0.1, 0.06]);
	}
	lit.group([maxX, 0, z], -Math.PI / 2, () => wall(depth, '#a9bdb0'));
	lit.group([x, 0, maxZ], Math.PI, () => wall(width, '#f4ead6'));
	lit.add('plane', '#fff8e8', [x, h, z], [width, depth, 1], [Math.PI / 2, 0, 0], 'plaster');
}

// Asus ROG Zephyrus G15, open, local +z towards whoever sits at it: an Eclipse
// Gray chassis, a black keyboard with white backlit rows, a touchpad, ROG's vent
// strip along the hinge, and the lid leaning back. The screen's panels sit in
// front of the display mesh (scene.ts), which lights up when someone is near.
export function zephyrusG15(b: Batch) {
	const { width, depth, base, lid, tilt } = LAPTOP;
	const shell = '#2d2f33';
	b.box(shell, [0, base / 2, 0], [width, base, depth]);
	b.box('#17181a', [0, base + 0.0015, -0.065], [width - 0.05, 0.003, 0.16]);
	for (const z of [-0.13, -0.1, -0.07, -0.04, -0.01])
		b.box('#d8dce2', [0, base + 0.0035, z], [width - 0.09, 0.0015, 0.006]);
	b.box('#3a3c40', [0, base + 0.001, 0.1], [0.16, 0.002, 0.09]);
	b.box('#1c1d20', [0, base + 0.002, -depth / 2 + 0.012], [width - 0.04, 0.004, 0.018]);
	b.group([0, base, -depth / 2], [-tilt, 0, 0], () => {
		b.box(shell, [0, lid / 2, -0.006], [width, lid, 0.012]);
		b.box('#111214', [0, lid / 2, 0.001], [width - 0.02, lid - 0.02, 0.002]);
		b.box('#dae1bd', [-0.11, lid * 0.62, 0.0045], [0.19, 0.1, 0.002]);
		b.box('#638d7c', [0.11, lid * 0.62, 0.0045], [0.19, 0.1, 0.002]);
		b.box('#e5e7d1', [0, lid * 0.3, 0.0045], [0.41, 0.04, 0.002]);
	});
}

// In the desk's frame, the shade and the real light share the same aim.
const notebook = new Vector3(-0.49, DESK.height, 0.1);
const pages = notebook.clone().add(new Vector3(0, 0.034, 0));
const neck = notebook.clone().add(new Vector3(-0.055, 0.51, -0.18));
const beam = pages.clone().sub(neck).normalize();
export const DESK_LAMP = { bulb: neck.clone().addScaledVector(beam, 0.145), pages };

function buildDeskLamp(lit: Batch) {
	const metal = '#2f3133';
	const base = notebook.clone().add(new Vector3(-0.17, 0.012, -0.36));
	const elbow = base.clone().add(new Vector3(-0.04, 0.31, -0.025));
	const up = new Vector3(0, 1, 0);
	const arm = (start: Vector3, end: Vector3) => {
		const axis = end.clone().sub(start);
		lit.box(
			metal,
			start.clone().lerp(end, 0.5).toArray(),
			[0.022, axis.length(), 0.022],
			turn(up, axis)
		);
	};
	lit.cylinder(metal, base.toArray(), 0.08, 0.024);
	arm(base, elbow);
	lit.add('sphere', metal, elbow.toArray(), [0.02, 0.02, 0.02]);
	arm(elbow, neck);
	lit.group(neck.toArray(), turn(new Vector3(0, -1, 0), beam), () => {
		lit.cylinder(metal, [0, -0.016, 0], 0.029, 0.05);
		lit.add('cone', metal, [0, -0.06, 0], [0.085, 0.12, 0.085]);
		lit.cylinder('#c49a60', [0, -0.12, 0], 0.086, 0.009);
	});
}

// The desk in the back-left corner, with the chair in the room's frame.
export function buildDesk(lit: Batch) {
	const { length, depth, height } = DESK;
	lit.group([DESK.x, 0, DESK.z], DESK.angle, () => {
		// A small rug under the desk and the chair (local +z is out into the room).
		lit.box('#6f838d', [0, 0.012, 0.34], [1.7, 0.014, 1.32]);
		lit.box('#a3b4b8', [0, 0.021, 0.34], [1.56, 0.004, 1.18]);

		lit.wood('#ad744c', [0, height - 0.06, 0], [length, 0.12, depth]);
		for (const x of [-length / 2 + 0.05, length / 2 - 0.05])
			for (const z of [-depth / 2 + 0.07, depth / 2 - 0.07])
				lit.box('#7c6148', [x, 0.47, z], [0.08, 0.94, 0.08]);
		lit.wood('#b89063', [0.5, 0.62, -0.02], [0.5, 0.6, 0.7]);
		for (const y of [0.43, 0.62, 0.81]) {
			lit.wood('#936548', [0.5, y, 0.34], [0.47, 0.17, 0.035]);
			lit.box('#d4a666', [0.5, y, 0.37], [0.16, 0.025, 0.03]);
		}

		lit.group([LAPTOP.x, height, LAPTOP.z], 0, () => zephyrusG15(lit));

		buildDeskLamp(lit);

		// Open notebook and fountain pen.
		lit.group(
			notebook.toArray(),
			-0.12,
			() => {
				lit.box('#5f7f6a', [0, 0.01, 0], [0.66, 0.02, 0.46]);
				lit.box('#f3ead2', [-0.165, 0.03, 0], [0.3, 0.02, 0.42]);
				lit.box('#efe4c8', [0.165, 0.03, 0], [0.3, 0.02, 0.42]);
				lit.box('#8d7f62', [0, 0.032, 0], [0.012, 0.022, 0.42]);
				for (const x of [-0.165, 0.165])
					for (const z of [-0.13, -0.07, -0.01, 0.05])
						lit.box('#a79c86', [x, 0.042, z], [0.2, 0.004, 0.012]);
				lit.group([0.12, 0.055, 0.1], 0.6, () => {
					lit.cylinder('#23302a', [0, 0, 0], 0.018, 0.3, [0, 0, Math.PI / 2]);
					lit.cylinder('#c9a24a', [0.09, 0, 0], 0.02, 0.02, [0, 0, Math.PI / 2]);
					lit.add('cone', '#c9a24a', [-0.175, 0, 0], [0.016, 0.05, 0.016], [0, 0, Math.PI / 2]);
				});
			},
			0.85
		);
	});

	// The chair, pulled back from the desk.
	const chair = FOOTPRINTS.deskChair;
	lit.group([chair.x, 0, chair.z], chair.angle, () => {
		lit.cushion('#5c7667', [0, 0.5, 0], [0.52, 0.1, 0.48]);
		lit.cushion('#5c7667', [0, 0.82, 0.21], [0.52, 0.55, 0.08]);
		for (const x of [-0.2, 0.2])
			for (const z of [-0.18, 0.18]) lit.box('#6c5743', [x, 0.24, z], [0.05, 0.48, 0.05]);
	});
}

// The longer XF zoom faces the room. The shorter Viltrox sits upright on its rear cap.
function cameraKit(lit: Batch) {
	const black = '#222322';
	const silver = '#dfdcd0';
	const leather = '#934128';
	const forward: Vec3 = [Math.PI / 2, 0, 0];
	lit.add('box', '#566359', [0, 0.008, 0], [0.96, 0.016, 0.55], undefined, 'linen');
	lit.group([-0.13, 0.016, -0.07], 0.39, () => {
		// Silver X-T30 II top plate, viewfinder, shutter button and control dials.
		// Fit the leather body between the plates, without overlapping their faces.
		lit.box(black, [0, 0.14, 0], [0.48, 0.216, 0.16]);
		lit.box(silver, [0, 0.016, 0], [0.48, 0.032, 0.16]);
		lit.box(silver, [0, 0.273, 0], [0.48, 0.05, 0.16]);
		lit.box('#b9b9af', [0.018, 0.31, -0.012], [0.16, 0.096, 0.15]);
		lit.box(black, [0.018, 0.362, -0.025], [0.098, 0.014, 0.085]);
		lit.box('#333331', [-0.197, 0.14, 0.073], [0.078, 0.216, 0.092]);
		for (const x of [-0.157, 0.163]) lit.cylinder('#797972', [x, 0.315, -0.019], 0.052, 0.04);
		lit.cylinder('#cc5231', [-0.175, 0.307, 0.058], 0.022, 0.02);
		// Mount, zoom ring, focus ring and a blue coating inside the front rim.
		lit.cylinder('#a8a198', [0.015, 0.146, 0.097], 0.132, 0.038, forward);
		lit.cylinder(black, [0.015, 0.146, 0.224], 0.12, 0.223, forward);
		lit.cylinder('#434542', [0.015, 0.146, 0.184], 0.126, 0.075, forward);
		lit.cylinder('#656764', [0.015, 0.146, 0.292], 0.124, 0.017, forward);
		lit.cylinder('#142c3e', [0.015, 0.146, 0.336], 0.092, 0.005, forward);
		lit.add('spot', '#7ca7bb', [-0.015, 0.18, 0.34], [0.032, 0.016, 1], [0, 0, 0.5]);
	});
	lit.cylinder(black, [0.328, 0.127, -0.02], 0.105, 0.222);
	lit.cylinder('#515352', [0.328, 0.16, -0.02], 0.111, 0.116);
	lit.cylinder('#dba759', [0.328, 0.075, -0.02], 0.108, 0.012);
	lit.cylinder('#19374a', [0.328, 0.24, -0.02], 0.078, 0.006);
	lit.add('spot', '#7ca7bb', [0.302, 0.244, -0.044], [0.025, 0.013, 1], [-Math.PI / 2, 0, 0]);
	// Folded leather wrist strap spilling over the lip of the cabinet.
	lit.box(leather, [-0.38, 0.122, 0.08], [0.047, 0.262, 0.015], [-0.66, 0, 0.21]);
	lit.box(leather, [-0.408, 0.024, 0.243], [0.05, 0.014, 0.184]);
	for (const side of [-1, 1]) {
		lit.box(
			leather,
			[-0.407 + side * 0.035, -0.108, 0.333],
			[0.04, 0.255, 0.014],
			[0, 0, -side * 0.22]
		);
	}
	lit.box('#cc9b56', [-0.407, -0.188, 0.342], [0.079, 0.036, 0.013]);
}

export function buildPhotography(lit: Batch) {
	const { x, z, angle, width, height } = CABINET;
	lit.group([x, 0, z], angle, () => {
		const top = 0.06;
		const base = height - top;
		lit.wood('#956845', [0, base / 2, 0], [width - 0.05, base, 0.6]);
		lit.wood('#754832', [0, base + top / 2, 0], [width, top, 0.65]);
		for (const y of [0.26, 0.65]) {
			lit.wood('#69432e', [0, y, 0.302], [width - 0.1, 0.39, 0.025]);
			lit.wood('#b88356', [0, y, 0.32], [width - 0.14, 0.353, 0.018]);
			lit.box('#e0b576', [0, y, 0.347], [0.185, 0.035, 0.045]);
		}
		lit.group([0, height, 0], 0, () => cameraKit(lit));
	});
	// Build each walnut frame around a flush, cream-mounted print facing into the room.
	return WALL_PRINTS.map(({ id, center, angle, w, h }) => {
		lit.group(center, angle, () => {
			lit.wood('#51382b', [0, 0, -0.034], [w + 0.1, h + 0.1, 0.05]);
			lit.box('#fff7e5', [0, 0, -0.006], [w + 0.064, h + 0.064, 0.008]);
		});
		const print = new Batch();
		print.picture(center, w, h, [0, angle, 0], [0, 0, 1, 1]);
		return { id, geometry: print.build() };
	});
}

// The Pokémon shelf, by rows (SHELF in layout.ts), drawn in its own frame: +x out
// of its front, z along it (+z is screen-left once it stands on the back wall).
// `faces` collects the card pictures (one textured mesh, see scene.ts); the first
// `cards` slabs show cell i of the shelf atlas, left to right. Slabs past that stay
// abstract.
export function buildCollection(lit: Batch, faces: Batch, cards: number) {
	const { boards, width } = SHELF;
	const covers: { url: string; geometry: BufferGeometry }[] = [];
	const edge = width / 2 - 0.02;
	const row = (board: number) => boards[board] + 0.025;
	const place: [Vec3, number] = [[SHELF.x, 0, SHELF.z], SHELF.angle];
	lit.group(...place, () =>
		faces.group(...place, () => {
			// Fit the backing and boards between the uprights. Overlapping their
			// outer faces caused the wood and backing to flicker during a zoom.
			const innerWidth = width - 0.08;
			const cap = boards[boards.length - 1];
			const height = cap - 0.025;
			lit.box('#e9e0c8', [-0.265, height / 2, 0], [0.02, height, innerWidth]);
			for (const z of [-edge, edge]) lit.wood('#8f6a4c', [0, height / 2, z], [0.55, height, 0.04]);
			for (const y of boards.slice(0, -1))
				lit.wood('#9f7753', [0.01, y, 0], [0.53, 0.05, innerWidth]);
			lit.wood('#9f7753', [0, cap, 0], [0.55, 0.05, width]);

			// Graded slabs: clear case, card, red label. The card's picture sits just in
			// front of its yellow face, which shows until the atlas has loaded.
			let slot = 0;
			const slab = (z: number, y: number, art: string, tilt = 0) => {
				const face = slot < cards ? slot : -1;
				slot++;
				lit.group([0.17, y, z], [0, 0, tilt], () => {
					lit.box('#dfe9ec', [0, 0.17, 0], [0.04, 0.34, 0.22]);
					lit.box('#e8c85a', [0.021, 0.15, 0], [0.006, 0.25, 0.18]);
					if (face < 0) lit.box(art, [0.025, 0.17, 0], [0.004, 0.12, 0.14]);
					lit.box('#c23b3b', [0.021, 0.3, 0], [0.042, 0.045, 0.2]);
				});
				if (face >= 0)
					faces.group([0.17, y, z], [0, 0, tilt], () =>
						faces.picture(
							[0.0245, 0.15, 0],
							0.18,
							0.25,
							[0, Math.PI / 2, 0],
							[face / cards, 0, (face + 1) / cards, 1]
						)
					);
			};
			// Row 1: the favourite cards side by side, left to right.
			for (const z of [0.43, 0.17, -0.09, -0.35]) slab(z, row(3), '#9fb8d4', 0.12);

			// Row 2: the Batman cowl (sized to fit a head) and the LEGO DeLorean.
			const { cowl, delorean } = SHELF;
			lit.group([cowl.x, row(2), cowl.z], cowl.angle, () => batmanCowl(lit), cowl.scale);
			lit.group(
				[delorean.x, row(2), delorean.z],
				delorean.angle,
				() => legoDelorean(lit),
				delorean.scale
			);

			// Row 3: Aditya's books (books.ts), spines out, left to right and centred
			// between two bookends.
			const gap = 0.004;
			const span = books.reduce((sum, book) => sum + book.thickness + gap, -gap);
			let z = span / 2;
			for (const z0 of [z + 0.02, -z - 0.02]) {
				lit.box('#2f3133', [0.0, row(1) + 0.11, z0], [0.2, 0.22, 0.012]);
				lit.box('#2f3133', [0.0, row(1) + 0.004, z0 + (z0 > 0 ? 0.04 : -0.04)], [0.2, 0.008, 0.08]);
			}
			for (const { spine, band, height, thickness } of books) {
				z -= thickness;
				const middle = z + thickness / 2;
				lit.box(spine, [-0.025, row(1) + height / 2, middle], [0.26, height, thickness]);
				// The bands are printed on the spine, not solid parts. Use flat faces
				// just above the book's front to keep the shelf within the triangle budget.
				lit.add(
					'plane',
					band,
					[0.107, row(1) + height * 0.78, middle],
					[thickness * 0.8, 0.03, 1],
					[0, Math.PI / 2, 0]
				);
				lit.add(
					'plane',
					band,
					[0.107, row(1) + height * 0.12, middle],
					[thickness * 0.6, 0.012, 1],
					[0, Math.PI / 2, 0]
				);
				z -= gap;
			}

			// Group the smaller Switch covers on the right of the PC spines.
			const inside = width - 0.12;
			const pc = 0.22;
			const handheld = 0.166;
			const display = (game: (typeof games)[number], z: number, w: number, h: number) => {
				const y = row(0) + h / 2;
				lit.box(game.spine, [0.234, y, z], [0.032, h, w]);
				const cover = new Batch();
				cover.group(...place, () =>
					cover.picture([0.251, y, z], w - 0.008, h - 0.012, [0, Math.PI / 2, 0], [0, 0, 1, 1])
				);
				covers.push({ url: gameCover(game.id), geometry: cover.build() });
			};
			display(games[0], (inside - pc) / 2, pc, 0.32);
			const step = handheld + 0.008;
			const switchSpan = handheld + (switchCases.length - 1) * step;
			switchCases.forEach((game, i) => {
				display(game, -inside / 2 + switchSpan - handheld / 2 - i * step, handheld, 0.27);
			});

			// Print all the spine labels together in the existing surface atlas.
			const spanOfGames = inside - pc - switchSpan - 0.04;
			const spacing = spanOfGames / gameSpines.length;
			const middle = (switchSpan - pc) / 2;
			const y = row(0) + 0.16;
			gameSpines.forEach((game, i) => {
				const z = middle + spanOfGames / 2 - (i + 0.5) * spacing;
				lit.box(game.spine, [0.111, y, z], [0.23, 0.32, spacing - 0.005]);
			});
			lit.add(
				'plane',
				'#ffffff',
				[0.227, y, middle],
				[spanOfGames, 0.32, 1],
				[0, Math.PI / 2, 0],
				'games'
			);

			// Pride of place: Blastoise on top, facing the room.
			lit.group([0.045, 2.305, 0], Math.PI / 2, () => blastoise(lit));
		})
	);
	return covers;
}

// The tabletop is local y=0. The case and both grips rest on it.
function handheld(lit: Batch) {
	const up: Vec3 = [-Math.PI / 2, 0, 0];
	lit.box('#181923', [0, 0.029, 0], [0.46, 0.058, 0.284]);
	// A sunset and rooftops inside the dark screen bezel.
	lit.add('plane', '#ffa35c', [0, 0.059, 0], [0.413, 0.236, 1], up);
	lit.add('spot', '#fff6ba', [0.095, 0.06, -0.045], [0.037, 0.037, 1], up);
	lit.add('plane', '#623959', [0, 0.061, 0.079], [0.413, 0.078, 1], up);
	for (const [x, z] of [
		[-0.15, 0.017],
		[-0.067, -0.01],
		[0.15, 0.008]
	]) {
		lit.add('plane', '#623959', [x, 0.061, (z + 0.04) / 2], [0.065, 0.04 - z, 1], up);
	}
	for (const side of [-1, 1]) {
		const x = side * 0.28;
		lit.box(side < 0 ? '#00c9ed' : '#ff3b4d', [x, 0.032, 0], [0.1, 0.064, 0.284]);
		lit.add('stick', '#262631', [x, 0.083, side * 0.06], [0.034, 0.038, 0.034]);
		for (const offset of [-0.026, 0.026]) {
			lit.box('#272530', [x + offset, 0.071, -side * 0.062], [0.019, 0.014, 0.019]);
			lit.box('#272530', [x, 0.071, -side * 0.062 + offset], [0.019, 0.014, 0.019]);
		}
	}
}

export function buildBedroom(lit: Batch) {
	const { x, z, halfX, halfZ, height, angle } = GAME_TABLE;
	lit.group([x, 0, z], angle, () => {
		// Recessed plinth, walnut cabinet and a single drawer beneath the top.
		lit.wood('#674733', [0, 0.06, 0], [halfX * 2 - 0.17, 0.12, halfZ * 2 - 0.16]);
		lit.wood(
			'#926345',
			[0, height / 2 + 0.025, 0],
			[halfX * 2 - 0.06, height - 0.19, halfZ * 2 - 0.06]
		);
		lit.wood('#bb8d65', [0, height - 0.035, 0], [halfX * 2, 0.07, halfZ * 2]);
		lit.wood('#aa7955', [0, 0.325, halfZ - 0.018], [halfX * 2 - 0.12, 0.35, 0.024]);
		lit.box('#d9b170', [0, 0.365, halfZ + 0.012], [0.16, 0.032, 0.036]);
		lit.group([0, height, 0], 0.22, () => handheld(lit));
	});

	// The bed in the front-right corner (BED in layout.ts), in its own frame: -z is
	// the headboard end. The headboard is kept low, so the pillow and the plush show
	// over it from the camera.
	lit.group([BED.x, 0, BED.z], BED.angle, () => {
		lit.wood('#8f6a4c', [0, 0.43, -1.055], [1.42, 0.66, 0.06]);
		lit.wood('#a9805c', [0, 0.25, 0], [1.4, 0.4, BED.length]);
		lit.cushion('#faf2da', [0, 0.53, 0.015], [1.34, 0.18, 2.08]);
		lit.cushion('#497873', [0, 0.66, 0.325], [1.4, 0.14, 1.45]);
		for (const z of [0.72, 0.77, 0.88]) lit.box('#aac5b6', [0, 0.732, z], [1.32, 0.006, 0.025]);
		lit.cushion('#a7b6a1', [0, 0.74, -0.375], [1.405, 0.065, 0.3]);
		lit.cushion('#f0e3c7', [0.1, 0.7, -0.755], [0.95, 0.16, 0.4]);
		// Squirtle plush sitting on the pillow, facing the room and the camera.
		lit.group([-0.18, 0.78, -0.72], Math.PI / 3 - BED.angle, () => squirtle(lit), 0.72);
	});
}

// Pass a separate head batch for the neck pivot. The static model uses one batch.
export function buildCharacterBody(b: Batch, head: Batch = b) {
	b.box('#dfd1ab', [0, 0.54, 0], [0.48, 0.4, 0.27]);
	b.box('#a18865', [0, 0.68, 0.138], [0.08, 0.08, 0.01], [0, 0, Math.PI / 4]);
	// Tuck the forehead and back hair inside the crown. Coplanar faces here
	// flicker as the camera moves, especially across the front hairline.
	head.box('#b6815f', [0, 0.91, 0], [0.41, 0.36, 0.35]);
	head.box('#393a31', [0, 1.15, -0.015], [0.46, 0.13, 0.42]);
	head.box('#393a31', [0, 1.02, -0.175], [0.43, 0.17, 0.08]);
	// A small smile, with the chin left clear.
	head.box('#7e4737', [0, 0.835, 0.177], [0.09, 0.014, 0.008]);
	for (const side of [-1, 1])
		head.box('#7e4737', [side * 0.052, 0.841, 0.177], [0.022, 0.014, 0.008], [0, 0, side * 0.52]);
	for (const x of [-0.105, 0.105]) {
		head.box('#303b32', [x, 0.97, 0.184], [0.17, 0.11, 0.025]);
		head.box('#c4c7aa', [x, 0.977, 0.202], [0.11, 0.055, 0.012]);
	}
	head.box('#303b32', [0, 0.98, 0.19], [0.06, 0.026, 0.02]);
}

export function buildArm(b: Batch) {
	// Sleeve and forearm pivot at the shoulder.
	b.box('#af7a58', [0, -0.215, 0], [0.12, 0.23, 0.15]);
	b.box('#d1bf96', [0, -0.04, 0], [0.14, 0.16, 0.19]);
}

export function buildLeg(b: Batch) {
	// Pivot at the hip: the leg hangs below its origin.
	b.box('#34434b', [0, -0.16, 0], [0.18, 0.32, 0.2]);
	b.box('#533b32', [0, -0.32, 0.025], [0.19, 0.085, 0.26]);
}

// Window onto Bengaluru on the back wall, between the desk and the shelf: frame,
// skyline and gulmohar trees. The sky pane and the
// building lights are separate meshes (see scene.ts). The art is drawn centred on
// x = DRAWN_AT and moved to WINDOW.x as one piece.
const DRAWN_AT = -2.2;
const toWindow = (b: Batch, draw: () => void) => b.group([WINDOW.x - DRAWN_AT, 0, 0], 0, draw);
const skylineBase = WINDOW.y - WINDOW.height / 2;
const towers: [number, number, number][] = [
	[-2.72, 0.18, 0.42],
	[-2.5, 0.14, 0.62],
	[-2.3, 0.22, 0.36],
	[-2.05, 0.12, 0.78],
	[-1.84, 0.2, 0.5],
	[-1.66, 0.12, 0.3]
];

export function buildCurtains(lit: Batch) {
	for (const side of [-1, 1]) {
		for (let fold = 0; fold < 4; fold++) {
			const x = side * (0.645 + fold * 0.06);
			lit.add(
				'box',
				fold % 2 ? '#d1bc91' : '#f3e1b9',
				[x, -0.72, 0],
				[0.083, 1.4, 0.038],
				[0, fold % 2 ? 0.55 : -0.55, 0],
				'linen'
			);
		}
	}
}

export function buildWindow(lit: Batch) {
	toWindow(lit, () => windowArt(lit));
}

function windowArt(lit: Batch) {
	// A pair of gathered curtains, pulled back from the skyline.
	lit.cylinder('#624733', [DRAWN_AT, 2.73, -2.83], 0.018, 1.84, [0, 0, Math.PI / 2]);
	lit.wood('#a17b58', [DRAWN_AT, WINDOW.y, -2.98], [1.42, 1.32, 0.06]);
	towers.forEach(([x, w, h], i) =>
		lit.box(i % 2 ? '#7f958b' : '#6f857c', [x, skylineBase + h / 2, -2.938], [w, h, 0.006])
	);
	lit.box('#7f958b', [-2.05, skylineBase + 0.8, -2.938], [0.06, 0.05, 0.006]);
	for (const [x, y] of [
		[-2.62, 1.5],
		[-1.74, 1.47]
	]) {
		lit.add('sphere', '#6d8f5a', [x, y, -2.934], [0.17, 0.11, 0.01]);
		for (const [dx, dy] of [
			[-0.07, 0.03],
			[0.05, 0.05],
			[0.02, -0.03]
		])
			lit.add('spot', '#d0573a', [x + dx, y + dy, -2.923], [0.025, 0.02, 1]);
	}
	lit.box('#e9dbbb', [DRAWN_AT, WINDOW.y, -2.925], [0.05, 1.18, 0.03]);
	lit.box('#e9dbbb', [DRAWN_AT, WINDOW.y, -2.925], [1.28, 0.05, 0.03]);
	lit.wood(
		'#b48a61',
		[DRAWN_AT, WINDOW_SILL.y, WINDOW_SILL.z],
		[WINDOW_SILL.width, WINDOW_SILL.height, WINDOW_SILL.depth]
	);
	lit.cylinder('#b87554', [-1.72, 1.41, -2.86], 0.08, 0.14);
	lit.cylinder('#97563e', [-1.72, 1.475, -2.86], 0.09, 0.035);
	for (let i = 0; i < 9; i++) {
		const angle = i * 2.4;
		lit.group([-1.72, 1.49, -2.86], angle, () => {
			const tilt = 0.24 + (i % 4) * 0.35;
			lit.group([0, 0, 0], [0, 0, tilt], () => {
				lit.add('cone', i % 2 ? '#477e50' : '#789755', [0, 0.1, 0], [0.047, 0.24, 0.025]);
			});
		});
	}
}

// Lit windows in the towers; the mesh colour switches them on after dark.
export function buildCityLights(b: Batch) {
	toWindow(b, () =>
		towers.forEach(([x, w, h]) => {
			for (let y = skylineBase + 0.08; y < skylineBase + h - 0.05; y += 0.1)
				for (const dx of w > 0.15 ? [-w / 4, w / 4] : [0])
					b.add('plane', '#ffffff', [x + dx, y, -2.929], [0.028, 0.034, 1]);
		})
	);
}

export function buildLanyards(lit: Batch) {
	// The rail along the top of the board, which the lanyards hang from.
	lit.box(
		'#6b5a48',
		[-3.47, BOARD.y + BOARD.height / 2 + 0.045, BOARD.z],
		[0.05, 0.05, BOARD.width]
	);
	buildLanyardBadges(lit);
}

export function buildLanyardBadges(lit: Batch) {
	// Drawn as they hung on the back wall, centred on x -0.65, then moved.
	lit.group([LANYARDS.x, LANYARDS.drop, LANYARDS.z], LANYARDS.angle, () =>
		lit.group([0.65, 0, 3], 0, () => {
			const straps = ['#c9573c', '#3d6f9e', '#d6a64a', '#5f8f73', '#8a5aa8'];
			straps.forEach((strap, i) => {
				const x = -1.13 + i * 0.24;
				const drop = [0, 0.08, 0.03, 0.12, 0.05][i];
				const badgeY = 1.78 - drop;
				const length = 2.57 - badgeY - 0.1;
				lit.box('#4a3d30', [x, 2.585, -2.94], [0.03, 0.03, 0.04]);
				for (const side of [-1, 1])
					lit.box(
						strap,
						[x + side * 0.045, badgeY + 0.1 + length / 2, -2.96],
						[0.03, length, 0.01],
						[0, 0, -side * 0.12]
					);
				lit.group([x, badgeY, -2.955], [0, 0, (i - 2) * 0.04], () => {
					lit.box('#f6f1e4', [0, 0, 0], [0.17, 0.25, 0.012]);
					lit.box(strap, [0, 0.09, 0.008], [0.17, 0.055, 0.004]);
					for (const y of [-0.015, -0.05, -0.085])
						lit.box('#9a9280', [0, y, 0.008], [0.11, 0.012, 0.004]);
				});
			});
		})
	);
}

export function buildMirror(lit: Batch) {
	// Leaning back against the wall (MIRROR in layout.ts); its own +x faces out.
	// The character's reflection is laid over the glass in scene.ts.
	const { glass } = MIRROR;
	lit.group([MIRROR.x, 0, MIRROR.z], [0, MIRROR.angle, MIRROR.lean], () => {
		lit.wood('#8f6a4c', [0, 0.97, 0], [0.08, 1.92, 0.82]);
		lit.box('#abc9d7', [glass.front - 0.01, glass.y, 0], [0.02, glass.height, glass.width]);
		for (const [y, z] of [
			[1.68, 0.23],
			[0.31, -0.23]
		])
			lit.box('#d3e3ec', [glass.front + 0.003, y, z], [0.004, 0.29, 0.026], [0.5, 0, 0]);
		lit.box('#6f4f37', [0.12, 0.03, 0], [0.3, 0.06, 0.7]);
	});
}

// The board on the left wall (BOARD in layout.ts): a wide corkboard. The things
// pinned to it occupy the door-side half, separated from the badges.
export function buildCorkboard(lit: Batch) {
	const { y, z, width, height } = BOARD;
	lit.wood('#8f6a4c', [-3.47, y, z], [0.05, height, width]);
	lit.box('#c49a6c', [-3.45, y, z], [0.03, height - 0.1, width - 0.1]);
	// The notes and certificates fill the half nearer the door; the lanyards hang on the
	// half nearer the desk (buildLanyards).
	buildPinnedNotes(lit);
}

export function buildPinnedNotes(lit: Batch) {
	const x = -3.43;
	const pin = (y: number, z: number) =>
		lit.add('sphere', '#c23b3b', [x + 0.01, y, z], [0.02, 0.02, 0.02]);
	// Certificates: cream paper inside a thin gold rule, a title, two lines of
	// text, and a gold seal, pinned at both top corners.
	[
		[2.08, 0.24, 0.03],
		[1.95, 0.61, -0.04]
	].forEach(([y, z, tilt]) => {
		lit.group([x, y, z], [tilt, 0, 0], () => {
			lit.box('#f7f1df', [0, 0, 0], [0.008, 0.24, 0.32]);
			lit.box('#b89a5a', [0.003, 0, 0], [0.002, 0.21, 0.29]);
			lit.box('#f7f1df', [0.004, 0, 0], [0.002, 0.19, 0.27]);
			lit.box('#5a4a3a', [0.006, 0.06, 0], [0.002, 0.025, 0.16]);
			for (const dy of [0.01, -0.025]) lit.box('#a89a86', [0.006, dy, 0], [0.002, 0.008, 0.2]);
			lit.add('sphere', '#c9a24a', [0.007, -0.065, 0.09], [0.004, 0.025, 0.025]);
		});
		pin(y + 0.1, z - 0.12);
		pin(y + 0.1, z + 0.12);
	});
	// A sticky note with scribbled lines.
	lit.group([x, 1.6, 1.04], [0.06, 0, 0], () => {
		lit.box('#f5d76e', [0, 0, 0], [0.006, 0.2, 0.2]);
		for (const dy of [0.04, 0, -0.04]) lit.box('#9a8240', [0.004, dy, 0], [0.002, 0.008, 0.13]);
	});
	// Tickets, sticky notes, and a small poster.
	lit.box('#e0b84a', [x, 1.62, 0.21], [0.006, 0.09, 0.3], [0.15, 0, 0]);
	lit.box('#c9573c', [x, 1.52, 0.48], [0.006, 0.09, 0.28], [-0.1, 0, 0]);
	lit.box('#f2dc8c', [x, 1.64, 0.74], [0.006, 0.2, 0.2], [0.05, 0, 0]);
	lit.box('#cfe0b9', [x, 2.27, 0.96], [0.006, 0.18, 0.18], [-0.08, 0, 0]);
	pin(1.72, 0.74);
	pin(2.34, 0.96);
	lit.box('#e8dcc0', [x, 2.0, 1.04], [0.006, 0.34, 0.24]);
	lit.box('#5f8f73', [x + 0.003, 2.06, 1.04], [0.004, 0.12, 0.18]);
	pin(2.15, 1.04);
}

export function buildDoorFrame(lit: Batch) {
	const { z, width, height, clearance } = DOORWAY;
	const trim = 0.07;
	const x = ROOM.minX + trim / 2;
	for (const side of [-1, 1]) {
		lit.box('#6f4f37', [x, height / 2, z + (side * (width + trim)) / 2], [trim, height, trim]);
	}
	lit.box('#6f4f37', [x, height + trim / 2, z], [trim, trim, width + 2 * trim]);
	lit.wood('#8f6a4c', [ROOM.minX - 0.045, clearance / 2, z], [0.21, clearance, width]);
	// A coir doormat inside the door, with a darker border.
	lit.box('#7d6145', [-3.2, 0.008, 2.5], [0.5, 0.012, 0.72]);
	lit.box('#b0906a', [-3.2, 0.015, 2.5], [0.42, 0.004, 0.62]);
	// A Manchester United bar scarf over a hook beside the door: two tails, red with
	// white, black, and white bars near the ends, and a white fringe.
	lit.box('#4a3d30', [-3.475, 2.01, 1.8], [0.05, 0.035, 0.035]);
	lit.box('#c8102e', [-3.48, 2.0, 1.8], [0.016, 0.05, 0.18]);
	for (const [z, length] of [
		[1.755, 0.62],
		[1.845, 0.5]
	]) {
		const bottom = 2.0 - length;
		lit.box('#c8102e', [-3.48, 2.0 - length / 2, z], [0.015, length, 0.08]);
		['#f4f1ea', '#1f1f1f', '#f4f1ea'].forEach((color, i) =>
			lit.box(color, [-3.48, bottom + 0.2 - i * 0.05, z], [0.017, 0.05, 0.08])
		);
		for (const dz of [-0.025, 0, 0.025])
			lit.box('#f4f1ea', [-3.48, bottom - 0.025, z + dz], [0.008, 0.05, 0.012]);
	}
}

// Rendered separately, through a stencil of the doorway. None of the hallway
// can spill beyond the room silhouette.
export function buildHallway(lit: Batch) {
	lit.box('#c9ad86', [-3.95, -0.03, 1.8], [0.7, 0.06, 2.2]);
	lit.box('#9c5a45', [-3.95, 0.004, 1.75], [0.56, 0.008, 0.5]);
	lit.box('#efe4cb', [-4.32, 1.45, 1.8], [0.05, 2.9, 2.2]);
	lit.box('#c9bd9c', [-4.285, 0.08, 1.8], [0.012, 0.16, 2.2]);
	lit.box('#6f4f37', [-4.28, 1.02, 1.5], [0.02, 0.32, 0.26]);
	lit.box('#a9c2b0', [-4.268, 1.02, 1.5], [0.006, 0.24, 0.18]);
}

// Door slab in hinge-local coordinates: the hinge is the origin, the slab extends along +z.
export function buildDoorSlab(b: Batch) {
	// A little clearance under the slab, so it swings over the doormat.
	const { width, height, clearance } = DOORWAY;
	b.box('#9a6f4b', [0, (height + clearance) / 2, width / 2], [0.05, height - clearance, width]);
	for (const y of [0.55, 1.5]) b.box('#a97c56', [0.028, y, 0.4], [0.01, 0.7, 0.55]);
	b.add('sphere', '#c9a24a', [0.05, 1.02, 0.7], [0.035, 0.035, 0.035]);
	// Tape and paper sit on the raised panel and swing with the door.
	b.group([0.037, 1.5, width / 2], [0.1, Math.PI / 2, 0], () => {
		b.add('plane', '#ffe679', [0, 0, 0], [0.34, 0.33, 1]);
		b.add('plane', '#eed1a0', [0, 0.16, 0.002], [0.16, 0.06, 1], [0, 0, -0.16]);
		for (const [i, length] of [0.18, 0.23, 0.13].entries())
			b.add('plane', '#605439', [length / 2 - 0.115, 0.066 - i * 0.06, 0.002], [length, 0.016, 1]);
	});
}

export function buildDecor(lit: Batch, flag: Batch) {
	manUtdFlag(lit, flag);

	// Under the board: a small rug and the sofa on it.
	const sofa = FOOTPRINTS.sofa;
	lit.box('#5f7f6a', [-2.8, 0.022, sofa.z], [1.3, 0.02, 1.7]);
	lit.box('#e2cfa6', [-2.8, 0.033, sofa.z], [1.12, 0.004, 1.52]);
	for (const dz of [-0.55, 0.55]) lit.box('#5f7f6a', [-2.8, 0.036, sofa.z + dz], [1, 0.003, 0.05]);
	lit.group([sofa.x, 0, sofa.z], sofa.angle, () => twoSeatSofa(lit));
	// Beside the bed: the suitcase with travel stickers, and the football,
	// a white Nike Premier League ball with pixelated navy, blue, and orange bands
	// and a navy swoosh.
	const suitcase = FOOTPRINTS.suitcase;
	lit.group([suitcase.x, 0, suitcase.z], suitcase.angle, () => {
		lit.cushion('#4f6f7a', [0, 0.36, 0], [0.48, 0.62, 0.26]);
		for (const x of [-0.08, 0.08]) lit.box('#b6975d', [x, 0.69, 0], [0.028, 0.055, 0.025]);
		lit.box('#3c5760', [0, 0.72, 0], [0.18, 0.05, 0.04]);
		const stickers: [number, number, string][] = [
			[-0.12, 0.48, '#e0b84a'],
			[0.1, 0.28, '#c9573c'],
			[-0.05, 0.2, '#f6f1e4']
		];
		for (const [x, y, color] of stickers)
			lit.box(color, [x, y, 0.132], [0.12, 0.09, 0.006], [0, 0, 0.2]);
		for (const x of [-0.17, 0.17])
			lit.cylinder('#2b2b2a', [x, 0.03, 0], 0.03, 0.03, [0, 0, Math.PI / 2]);
	});
	const ball = FOOTPRINTS.football;
	premierLeagueBall(lit, [ball.x, 0.13, ball.z], 0.13);
}
