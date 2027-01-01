import test from 'node:test';
import assert from 'node:assert/strict';
import {
	clampPoint,
	isClear,
	isFree,
	keyboardDirection,
	screenDirection,
	nearest,
	reach,
	route,
	SPEED,
	walkFrame,
	stepToward
} from '../src/lib/world/movement.ts';
import {
	CABINET,
	CAMERA_OFFSET,
	PORTRAIT_CAMERA_OFFSET,
	CHARACTER_RADIUS,
	CURIOSITIES,
	FOOTPRINTS,
	GAME_TABLE,
	GRAMOPHONE,
	MIRROR,
	ROOM,
	SHELF,
	SIDE_TABLE,
	START,
	STATIONS,
	WALKABLE,
	WALL_PRINTS
} from '../src/lib/world/layout.ts';

test('every piece of furniture is solid, including the chairs and the floor lamp', () => {
	for (const [name, f] of Object.entries(FOOTPRINTS)) {
		const centre = { x: f.x, z: f.z };
		assert.equal(isFree(centre), false, `${name} can be walked through`);
		assert.ok(isFree(clampPoint(centre)), `${name}: pushed out into other furniture`);
	}
});

const approaches = CURIOSITIES.filter((item) => item.approach);
const walkUps = approaches.filter((item) => item.beside);
const spots = [START, ...STATIONS.map((s) => s.approach), ...approaches.map((c) => c.approach)];

test('walking into furniture slides along it: never inside, never a jump', () => {
	const step = SPEED / 60;
	for (const start of spots)
		for (let i = 0; i < 24; i++) {
			const angle = (i / 24) * Math.PI * 2;
			let point = start;
			for (let frame = 0; frame < 120; frame++) {
				const next = clampPoint({
					x: point.x + Math.cos(angle) * step,
					z: point.z + Math.sin(angle) * step
				});
				const where = `from ${JSON.stringify(start)}, direction ${i}, frame ${frame}`;
				assert.ok(isFree(next), `${where}: inside furniture at ${JSON.stringify(next)}`);
				assert.ok(Math.hypot(next.x - point.x, next.z - point.z) < step * 2, `${where}: jumped`);
				point = next;
			}
		}
});

test('click-to-walk goes around furniture instead of through it', () => {
	let detours = 0;
	for (const from of spots)
		for (const station of [...STATIONS, ...approaches]) {
			const path = route(from, station.approach);
			assert.deepEqual(path.at(-1), station.approach);
			// Where furniture is in the way, the walk turns at least once.
			if (!isClear(from, station.approach)) {
				assert.ok(path.length > 1, `${JSON.stringify(from)} -> ${station.id} walks straight`);
				detours++;
			}
			let at = from;
			for (const waypoint of path) {
				assert.ok(isClear(at, waypoint), `${JSON.stringify(from)} -> ${station.id}`);
				at = waypoint;
			}
		}
	// The room has furniture between some stations, so routing is exercised.
	assert.ok(detours > 0);
});

test('large inputs stay on the floor and out of furniture', () => {
	for (const point of [
		{ x: 999, z: -999 },
		{ x: -999, z: 999 },
		{ x: -999, z: -999 },
		{ x: 1.1, z: -2.5 },
		{ x: -2.8, z: 0.8 }
	]) {
		const result = clampPoint(point);
		assert.ok(isFree(result), `${JSON.stringify(point)} -> ${JSON.stringify(result)}`);
	}
});

test('diagonal keys do not accelerate movement and opposing keys cancel', () => {
	for (const keys of [['w'], ['w', 'd'], ['arrowup', 'arrowright']]) {
		const direction = keyboardDirection(new Set(keys));
		assert.ok(Math.abs(Math.hypot(direction.x, direction.z) - 1) < 1e-12);
	}
	assert.deepEqual(keyboardDirection(new Set(['w', 's', 'a', 'd'])), { x: 0, z: 0 });
});

test('arrow and letter controls map to the same screen-relative direction', () => {
	for (const [letter, arrow] of [
		['w', 'arrowup'],
		['a', 'arrowleft'],
		['s', 'arrowdown'],
		['d', 'arrowright']
	]) {
		assert.deepEqual(keyboardDirection(new Set([letter])), keyboardDirection(new Set([arrow])));
	}
});

test('joystick input follows the screen, supports slow movement, and caps diagonal speed', () => {
	for (const camera of [CAMERA_OFFSET, PORTRAIT_CAMERA_OFFSET]) {
		assert.deepEqual(screenDirection(0, 0, camera), { x: 0, z: 0 });
		assert.deepEqual(screenDirection(0, -1, camera), keyboardDirection(new Set(['w']), camera));
		assert.deepEqual(screenDirection(1, 0, camera), keyboardDirection(new Set(['d']), camera));
		const slow = screenDirection(0.3, -0.4, camera);
		assert.ok(Math.abs(Math.hypot(slow.x, slow.z) - 0.5) < 1e-12);
		const diagonal = screenDirection(1, -1, camera);
		assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.z) - 1) < 1e-12);
	}
});

test('"up" walks directly away from the camera', () => {
	for (const camera of [CAMERA_OFFSET, PORTRAIT_CAMERA_OFFSET]) {
		const up = keyboardDirection(new Set(['w']), camera);
		const length = Math.hypot(camera[0], camera[2]);
		assert.ok(Math.abs(up.x + camera[0] / length) < 1e-12);
		assert.ok(Math.abs(up.z + camera[2] / length) < 1e-12);
	}
});

test('keyboard and click-to-walk use the same physical speed', () => {
	for (const camera of [CAMERA_OFFSET, PORTRAIT_CAMERA_OFFSET]) {
		const direction = keyboardDirection(new Set(['w', 'd']), camera);
		assert.ok(Math.abs(Math.hypot(direction.x, direction.z) - 1) < 1e-12);
	}
	const next = stepToward({ x: 0, z: 0 }, { x: 3, z: 3 }, 1 / 60);
	assert.ok(Math.abs(Math.hypot(next.x, next.z) - SPEED / 60) < 1e-12);
});

test('a long frame does not teleport across the room', () => {
	const result = stepToward({ x: 0, z: 0 }, { x: 2, z: 2 }, 20);
	assert.ok(Math.hypot(result.x, result.z) <= SPEED * 0.05 + 1e-6);
});

test('slow frames preserve walking speed with bounded collision steps', () => {
	for (const fps of [10, 15, 30, 60]) {
		let point = { x: 0, z: 0 };
		for (let i = 0; i < fps; i++)
			walkFrame(1 / fps, (delta) => {
				assert.ok(delta > 0 && delta <= 0.05);
				point = stepToward(point, { x: 5, z: 0 }, delta);
			});
		assert.ok(Math.abs(point.x - SPEED) < 1e-6);
	}
	let elapsed = 0;
	walkFrame(20, (delta) => (elapsed += delta));
	assert.ok(elapsed <= 0.1);
});

test('far corners are reachable in about two seconds without overshooting', () => {
	let point = { x: WALKABLE.minX, z: WALKABLE.minZ };
	const destination = { x: WALKABLE.maxX, z: WALKABLE.maxZ };
	for (let i = 0; i < 120; i++) point = stepToward(point, destination, 1 / 60);
	assert.deepEqual(point, destination);
	assert.deepEqual(stepToward(point, destination, 1 / 60), destination);
});

test('every station can be reached and is the nearest at its own approach point', () => {
	assert.ok(isFree(START));
	for (const station of STATIONS) {
		assert.ok(isFree(station.approach), `${station.id} approach is inside furniture`);
		assert.equal(nearest(station.approach, STATIONS)?.id, station.id);
	}
	assert.ok(CURIOSITIES.length >= 1);
});

test('seats are on furniture, and standing up lands somewhere free', () => {
	const seated = STATIONS.filter((s) => s.seat);
	assert.deepEqual(seated.map((s) => s.id).sort(), ['corkboard', 'desk']);
	for (const station of seated) {
		assert.equal(isFree(station.seat), false, `${station.id} seat is not on furniture`);
		assert.ok(isFree(station.approach), `${station.id} stands up inside furniture`);
	}
});

test('the mirror and its floor marker share the gap between the shelf and cabinet', () => {
	const { approach } = STATIONS.find((s) => s.id === 'mirror');
	const left = SHELF.x + SHELF.width / 2;
	const right = CABINET.x - CABINET.width / 2;
	assert.equal(approach.x, MIRROR.x);
	assert.ok(Math.abs(MIRROR.x - left - (right - MIRROR.x)) < 1e-6);
	assert.ok(MIRROR.x - left - FOOTPRINTS.mirror.halfZ >= 0.2);
});

test('the camera cabinet photographs have breathing room from the corner and nearby frame', () => {
	const back = WALL_PRINTS.filter((print) => print.angle === 0 && print.center[0] > 0).sort(
		(a, b) => a.center[0] - b.center[0]
	);
	const [mirror, toronto, market] = back;
	assert.ok(ROOM.maxX - (market.center[0] + market.size[0] / 2) >= 0.15);
	assert.ok(
		toronto.center[0] - toronto.size[0] / 2 - (mirror.center[0] + mirror.size[0] / 2) >= 0.12
	);
	assert.ok(
		market.center[0] - market.size[0] / 2 - (toronto.center[0] + toronto.size[0] / 2) >= 0.08
	);
});

test('standing at the mirror, the character shows in the glass', async () => {
	const { Euler, Matrix4, Quaternion, Vector3 } = await import('three');
	const { glass } = MIRROR;
	const frame = new Matrix4().compose(
		new Vector3(MIRROR.x, 0, MIRROR.z),
		new Quaternion().setFromEuler(new Euler(0, MIRROR.angle, MIRROR.lean)),
		new Vector3(1, 1, 1)
	);
	const toFrame = frame.clone().invert();
	const normal = new Vector3(1, 0, 0).transformDirection(frame);
	const centre = new Vector3(glass.front, glass.y, 0).applyMatrix4(frame);
	const { approach } = STATIONS.find((s) => s.id === 'mirror');
	for (const offset of [CAMERA_OFFSET, PORTRAIT_CAMERA_OFFSET]) {
		const view = new Vector3(...offset).negate().normalize();
		const reflected = view.clone().addScaledVector(normal, -2 * view.dot(normal));
		// Feet, the top of the hair, and both sides of the body: where the camera sees
		// each of them in the glass (back along the reflected view to the glass plane).
		for (const [dx, y] of [
			[0, 0.05],
			[0, 1.2],
			[-0.2, 0.55],
			[0.2, 0.55]
		]) {
			const point = new Vector3(approach.x + dx, y, approach.z);
			const back = point.clone().sub(centre).dot(normal) / reflected.dot(normal);
			const seen = point.addScaledVector(reflected, -back).applyMatrix4(toFrame);
			assert.ok(
				Math.abs(seen.z) < glass.width / 2 && Math.abs(seen.y - glass.y) < glass.height / 2,
				`(${dx}, ${y}) is reflected outside the glass from ${offset}, at ${seen.z.toFixed(2)}, ${seen.y.toFixed(2)}`
			);
		}
	}
});

test('trying to sleep: the bed can be walked up to, and the character turns its back on it', () => {
	const bed = CURIOSITIES.find((item) => item.id === 'bed');
	assert.ok(isFree(bed.approach), 'beside the bed is inside furniture');
	// No station is near there, so E tries the bed; and the room doesn't start beside it.
	assert.equal(nearest(bed.approach, STATIONS), undefined);
	assert.equal(reach(bed.approach, STATIONS, walkUps).thing, bed);
	assert.equal(reach(START, STATIONS, walkUps).thing, undefined);
	const facing = { x: Math.sin(bed.facing), z: Math.cos(bed.facing) };
	const toBed = { x: FOOTPRINTS.bed.x - bed.approach.x, z: FOOTPRINTS.bed.z - bed.approach.z };
	assert.ok(facing.x * toBed.x + facing.z * toBed.z < 0, 'the character faces the bed');
});

test('putting a record on: E reaches the gramophone beside it, and the stations nearby still open', () => {
	const gramophone = CURIOSITIES.find((item) => item.id === 'gramophone');
	assert.ok(isFree(gramophone.approach), 'in front of the gramophone is inside furniture');
	// The corkboard and the door are in reach from there too, but the gramophone is nearer.
	assert.ok(nearest(gramophone.approach, STATIONS));
	assert.deepEqual(reach(gramophone.approach, STATIONS, walkUps), { thing: gramophone });
	for (const station of STATIONS)
		assert.equal(reach(station.approach, STATIONS, walkUps).station?.id, station.id);
	const bed = CURIOSITIES.find((item) => item.id === 'bed');
	assert.deepEqual(reach(bed.approach, STATIONS, walkUps), { thing: bed });
	assert.equal(reach(START, STATIONS, walkUps).thing, undefined);
});

test('E reaches the bed, Switch or gramophone from beside its furniture', () => {
	const step = CHARACTER_RADIUS + 0.1;
	for (const item of walkUps) {
		const f = item.beside;
		let checked = 0;
		// Points a step out from each edge, all the way round; the free ones are beside it.
		for (let i = 0; i <= 40; i++) {
			const t = i / 40;
			for (const local of [
				{ x: -f.halfX + 2 * f.halfX * t, z: -f.halfZ - step },
				{ x: -f.halfX + 2 * f.halfX * t, z: f.halfZ + step },
				{ x: -f.halfX - step, z: -f.halfZ + 2 * f.halfZ * t },
				{ x: f.halfX + step, z: -f.halfZ + 2 * f.halfZ * t }
			]) {
				const c = Math.cos(f.angle);
				const s = Math.sin(f.angle);
				const point = { x: f.x + c * local.x + s * local.z, z: f.z - s * local.x + c * local.z };
				if (!isFree(point)) continue;
				checked++;
				assert.equal(
					reach(point, STATIONS, walkUps).thing,
					item,
					`${item.id} at ${JSON.stringify(point)}`
				);
			}
		}
		assert.ok(checked > 10, `${item.id}: hardly anywhere to stand beside it`);
	}
});

test('the gramophone stands on its table, and its arm sets down on the record only to play', () => {
	const { arm, record } = GRAMOPHONE;
	// The case (0.35 square, plinth included) stays on the table top, whichever way it turns.
	assert.ok(Math.hypot(0.175, 0.175) < SIDE_TABLE.radius);
	const needle = (angle) => {
		const x = arm.x + Math.sin(angle) * arm.length - record.x;
		const z = arm.z + Math.cos(angle) * arm.length - record.z;
		return Math.hypot(x, z);
	};
	// Playing: in the grooves, between the label and the edge. At rest: clear of the record.
	assert.ok(needle(arm.play) > 0.05 && needle(arm.play) < record.radius - 0.01);
	assert.ok(needle(arm.rest) > record.radius + 0.02);
});

test('nothing is near in the middle of the room', () => {
	assert.equal(nearest({ x: 0.5, z: 1.8 }, STATIONS), undefined);
});

test('the window follows the time in Bengaluru', async () => {
	const { bengaluruHour, skyAt } = await import('../src/lib/world/time.ts');
	// 2026-09-30T14:30:00Z is 8:00 pm in Bengaluru (UTC+5:30).
	assert.equal(bengaluruHour(new Date('2026-09-30T14:30:00Z')), 20);
	assert.equal(skyAt(20).phase, 'night');
	assert.equal(skyAt(9).phase, 'day');
	assert.equal(skyAt(6).phase, 'dawn');
	assert.equal(skyAt(17.5).phase, 'golden');
	assert.equal(skyAt(19).phase, 'dusk');
	assert.equal(skyAt(2).phase, 'night');
	assert.equal(skyAt(9).lights, null);
});

test('the Switch lies flat inside the tabletop and its tap target', async () => {
	const { Batch, buildBedroom } = await import('../src/lib/world/build.ts');
	const batch = new Batch();
	buildBedroom(batch);
	const vertices = batch.build().getAttribute('position');
	const { x, z, height, halfX, halfZ } = GAME_TABLE;
	const { hit, approach } = CURIOSITIES.find((item) => item.id === 'switch');
	assert.equal(GAME_TABLE.angle, -Math.PI / 2);
	assert.equal(hit.size[0], 2 * halfZ);
	assert.equal(hit.size[2], 2 * halfX);
	assert.ok(approach.x < x - halfZ && approach.z === z);
	let highest = height;
	for (let i = 0; i < vertices.count; i++) {
		const y = vertices.getY(i);
		if (y <= height + 1e-5 || vertices.getZ(i) >= FOOTPRINTS.bed.z - FOOTPRINTS.bed.halfZ) continue;
		assert.ok(Math.abs(vertices.getX(i) - hit.center[0]) < hit.size[0] / 2);
		assert.ok(Math.abs(vertices.getZ(i) - hit.center[2]) < hit.size[2] / 2);
		highest = Math.max(highest, y);
	}
	assert.ok(highest > height + 0.08, 'the sticks rise above the case');
	assert.ok(highest < height + 0.12, 'the console is lying down');
	assert.ok(highest <= hit.center[1] + hit.size[1] / 2);
});

test('the hairline, camera plates and cabinet top each have a single visible surface', async () => {
	const { Mesh, Raycaster, Vector3 } = await import('three');
	const { Batch, buildCharacterBody, buildPhotography } = await import('../src/lib/world/build.ts');
	// Two outward faces at the same depth cause flicker as the view moves.
	const check = (mesh, name, origin, direction) => {
		const ray = new Raycaster(new Vector3(...origin), new Vector3(...direction));
		const [front, next] = ray.intersectObject(mesh);
		assert.ok(front, name);
		assert.ok(!next || next.distance - front.distance > 0.0001, name);
	};
	const body = new Batch();
	buildCharacterBody(body);
	const head = new Mesh(body.build());
	check(head, 'forehead', [0.04, 1.11, 1], [0, 0, -1]);
	check(head, 'back of head', [0.04, 1.11, -1], [0, 0, 1]);
	const furniture = new Batch();
	buildPhotography(furniture);
	const cabinet = new Mesh(furniture.build());
	const { x, z, height } = CABINET;
	check(cabinet, 'cabinet edge outside the mat', [x + 0.49, 2, z + 0.22], [0, -1, 0]);
	for (const y of [0.035, 0.273]) {
		check(cabinet, 'camera plate', [x + 0.08, height + y, z + 1], [0, 0, -1]);
	}
});

test('the shelf edges have one visible face and the backing clears the skirting', async () => {
	const { Mesh, Raycaster, Vector3 } = await import('three');
	const { Batch, buildCollection } = await import('../src/lib/world/build.ts');
	const { x, z, width, boards } = SHELF;
	const wood = new Batch();
	buildCollection(wood, new Batch(), 4);
	const shelf = new Mesh(wood.build());
	shelf.geometry.computeBoundingBox();
	assert.ok(shelf.geometry.boundingBox.min.z > ROOM.minZ + 0.0625);
	const outer = x + width / 2;
	for (const y of boards) {
		for (const [origin, direction] of [
			[
				[outer - 0.013, y, z + 1],
				[0, 0, -1]
			],
			[
				[outer + 1, y, z + 0.11],
				[-1, 0, 0]
			],
			[
				[outer + 1, y - 0.01, z - 0.266],
				[-1, 0, 0]
			]
		]) {
			const ray = new Raycaster(new Vector3(...origin), new Vector3(...direction));
			const [first, next] = ray.intersectObject(shelf);
			assert.ok(first && (!next || next.distance - first.distance > 0.0001), origin.join(', '));
		}
	}
});

test('the viewfinder sees the two cutaway walls and ceiling from inside the room', async () => {
	const { Mesh, Raycaster, Vector3 } = await import('three');
	const { Batch, buildInterior } = await import('../src/lib/world/build.ts');
	const { INTERIOR_LAYER } = await import('../src/lib/world/camera.ts');
	const walls = new Batch('surfaces');
	buildInterior(walls);
	const interior = new Mesh(walls.build());
	interior.layers.set(INTERIOR_LAYER);
	const eye = new Vector3(1.55, 1.56, 1.38);
	for (const [axis, bound] of [
		['x', ROOM.maxX],
		['z', ROOM.maxZ],
		['y', ROOM.wallHeight]
	]) {
		const direction = new Vector3();
		direction[axis] = 1;
		const ray = new Raycaster(eye, direction);
		assert.equal(ray.intersectObject(interior).length, 0);
		ray.layers.enable(INTERIOR_LAYER);
		assert.ok(Math.abs(ray.intersectObject(interior)[0].point[axis] - bound) < 1e-5);
	}
});

test('the closed door meets the lintel and both jambs without exposed plaster', async () => {
	const { Mesh, Raycaster, Vector3 } = await import('three');
	const { DOORWAY, DOOR_HINGE } = await import('../src/lib/world/layout.ts');
	const { Batch, buildDoorFrame, buildDoorSlab } = await import('../src/lib/world/build.ts');
	const batch = new Batch();
	buildDoorFrame(batch);
	batch.group(DOOR_HINGE, 0, () => buildDoorSlab(batch));
	const mesh = new Mesh(batch.build());
	const { z, height, width } = DOORWAY;
	for (const [y, along] of [
		[height - 0.001, z],
		[height + 0.001, z],
		[1, z - width / 2 - 0.001],
		[1, z + width / 2 + 0.001],
		[0.01, z]
	]) {
		const ray = new Raycaster(new Vector3(-2, y, along), new Vector3(-1, 0, 0));
		assert.ok(ray.intersectObject(mesh).length, 'gap at ' + [y, along].join(', '));
	}
});

test('all six photo walks can be finished with single jumps, with a checkpoint after each landing', async () => {
	const { begin, step, walks } = await import('../src/lib/world/last-light.ts');
	assert.equal(walks.length, 6);
	assert.equal(new Set(walks.map((walk) => walk.photo)).size, walks.length);
	let score = 0;
	for (const [level, walk] of walks.entries()) {
		const run = begin(level, score, 2);
		let finished = false;
		for (const [i, [left, , width]] of walk.roofs.entries()) {
			if (i === walk.roofs.length - 1) break;
			for (let tick = 0; tick < 150 && run.x < left + width - 24; tick++) step(run, 1, 1 / 120);
			run.buffer = 0.14;
			for (let tick = 0; tick < 130; tick++) {
				const [x, , w] = walk.roofs[i + 1];
				step(run, run.x < x + w / 2 ? 1 : 0, 1 / 120);
				if (run.ground) break;
			}
			assert.equal(run.checkpoint, i + 1);
			assert.ok(run.ground);
		}
		for (let tick = 0; tick < 80 && !finished; tick++) finished = step(run, 1, 1 / 120);
		assert.ok(finished);
		assert.equal(run.shots.size, Math.floor(walk.roofs.length / 2));
		score += 300 + 100 * run.shots.size;
		assert.equal(run.score, score);
		assert.equal(run.lives, 3);
		step(run, 1, 1 / 120);
		assert.equal(run.score, score);
	}
});

test('three falls end a run, retaining points until a fresh start', async () => {
	const { begin, step } = await import('../src/lib/world/last-light.ts');
	const run = begin(1, 500);
	for (let lives = 2; lives >= 0; lives--) {
		let ended = false;
		for (let tick = 0; tick < 400 && run.lives > lives; tick++) ended = step(run, 1, 1 / 120);
		assert.equal(run.lives, lives);
		assert.equal(run.score, 500);
		assert.equal(run.complete, false);
		assert.equal(ended, lives === 0);
		if (lives) assert.ok(run.respawn > 0);
	}
	assert.ok(step(run, 1, 1 / 120));
	assert.equal(run.lives, 0);
	assert.equal(begin(0).score, 0);
	assert.equal(begin(0).lives, 3);
});
