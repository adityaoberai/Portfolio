import assert from 'node:assert/strict';
import test from 'node:test';
import { holidayAt, HOLIDAYS, usesBareFloor } from '../src/lib/world/holidays.ts';
import {
	debugKeyword,
	DEBUG_KEYWORD,
	initialDebugOverrides,
	defaultDebugOverrides
} from '../src/lib/world/debug.ts';
import {
	BOARD,
	CHRISTMAS_TREE,
	CHARACTER_RADIUS,
	WINDOW_SILL,
	FOOTPRINTS,
	STATIONS,
	START
} from '../src/lib/world/layout.ts';
import { isFree, clampPoint, route, isClear } from '../src/lib/world/movement.ts';
import { Batch, buildLanyardBadges, buildPinnedNotes } from '../src/lib/world/build.ts';
import { buildChristmasTree, garlandHangerPositions } from '../src/lib/world/holiday-decor.ts';
const at = (day) => new Date(day + 'T06:00:00Z');
const id = (day) => holidayAt(at(day))?.id ?? null;
test('every celebration is scheduled by the Bengaluru date in 2027', () => {
	const dates = {
		'2027-01-01': 'new-year',
		'2027-01-26': 'republic-day',
		'2027-03-23': 'holi',
		'2027-03-28': 'easter',
		'2027-08-15': 'independence-day',
		'2027-09-12': 'onam',
		'2027-09-04': 'ganesh-chaturthi',
		'2027-09-30': null,
		'2027-10-08': null,
		'2027-10-09': 'dussehra',
		'2027-10-10': null,
		'2027-10-31': 'halloween',
		'2027-10-29': 'diwali',
		'2027-12-23': 'birthday',
		'2027-12-25': 'christmas'
	};
	for (const [day, theme] of Object.entries(dates)) assert.equal(id(day), theme, day);
	assert.equal(HOLIDAYS.length, 12);
	assert.equal(id('2027-03-10'), null);
});
test('birthday wins over Christmas and the year changes at Bengaluru midnight', () => {
	assert.equal(id('2027-12-22'), 'christmas');
	assert.equal(id('2027-12-23'), 'birthday');
	assert.equal(id('2027-12-24'), 'christmas');
	assert.equal(holidayAt(new Date('2027-12-22T18:29:59Z')).id, 'christmas');
	assert.equal(holidayAt(new Date('2027-12-22T18:30:00Z')).id, 'birthday');
	assert.equal(holidayAt(new Date('2027-12-31T18:29:59Z')), null);
	assert.deepEqual(holidayAt(new Date('2027-12-31T18:30:00Z')), { id: 'new-year', year: 2028 });
	assert.equal(id('2026-12-29'), null);
	assert.equal(id('2027-12-31'), null);
	assert.equal(id('2028-01-02'), 'new-year');
	assert.equal(id('2028-01-03'), null);
});
test('movable holidays change dates annually and unsupported years do not reuse dates', () => {
	for (const day of ['2026-03-04', '2028-03-11', '2029-03-01', '2030-03-20'])
		assert.equal(id(day), 'holi');
	assert.equal(id('2031-03-20'), null);
	assert.equal(id('2031-04-13'), 'easter');
});
test('all previews are supported, including an undecorated room and automatic mode', () => {
	for (const theme of HOLIDAYS) assert.equal(holidayAt(at('2027-06-01'), theme).id, theme);
	assert.equal(holidayAt(at('2027-12-23'), 'none'), null);
	assert.equal(holidayAt(at('2027-12-23'), 'not-a-theme').id, 'birthday');
	assert.equal(holidayAt(at('2027-03-10'), 'eid'), null);
	assert.equal(holidayAt(at('2027-03-10'), 'navratri'), null);
	assert.deepEqual(
		initialDebugOverrides(new URLSearchParams('holiday=christmas')),
		defaultDebugOverrides()
	);
	assert.equal(
		initialDebugOverrides(new URLSearchParams('diagnostics=1&holiday=christmas')).holiday,
		'christmas'
	);
});
test('the Christmas tree clears the windowsill and matches its seasonal collision footprint', () => {
	const b = new Batch();
	buildChristmasTree(b);
	const geo = b.build();
	geo.computeBoundingBox();
	const { min, max } = geo.boundingBox;
	assert.ok(min.z > WINDOW_SILL.z + WINDOW_SILL.depth / 2 + 0.01);
	assert.ok(min.x >= CHRISTMAS_TREE.x - CHRISTMAS_TREE.halfX - 0.00001);
	assert.ok(max.x <= CHRISTMAS_TREE.x + CHRISTMAS_TREE.halfX + 0.00001);
	assert.ok(max.z <= CHRISTMAS_TREE.z + CHRISTMAS_TREE.halfZ + 0.00001);
	geo.dispose();
	const obstacles = [...Object.values(FOOTPRINTS), CHRISTMAS_TREE];
	const window = STATIONS.find((s) => s.id === 'window').approach;
	assert.ok(isFree(window));
	assert.equal(isFree(window, obstacles), false);
	const target = clampPoint(window, obstacles);
	assert.ok(isFree(target, obstacles));
	assert.ok(target.z >= CHRISTMAS_TREE.z + CHRISTMAS_TREE.halfZ + CHARACTER_RADIUS);
	assert.ok(Math.hypot(target.x - window.x, target.z - window.z) < 0.35);
	let previous = START;
	for (const waypoint of route(START, target, obstacles)) {
		assert.ok(isClear(previous, waypoint, obstacles));
		previous = waypoint;
	}
	assert.deepEqual(previous, target);
});
test('debug keyword is exact, case-insensitive and resets after a pause or mismatch', () => {
	const match = debugKeyword();
	assert.equal(match('w', 0).captured, false);
	assert.equal(match('r', 100).captured, true);
	assert.equal(match('w', 200).captured, false);
	assert.equal(match('r', 300).captured, true);
	assert.equal(match('o', 2000).captured, false);
	for (const [i, key] of [...DEBUG_KEYWORD.toUpperCase()].entries()) {
		const result = match(key, 3000 + i * 100);
		assert.equal(result.captured, true);
		assert.equal(result.matched, i === DEBUG_KEYWORD.length - 1);
	}
	assert.equal(match('d', 4200).captured, false);
});

test('only Holi, Onam and Diwali require bare wood under their floor decorations', () => {
	assert.deepEqual(HOLIDAYS.filter(usesBareFloor), ['holi', 'onam', 'diwali']);
	assert.equal(usesBareFloor(null), false);
});
test('all tricolour bunting flags fit inside both wall textures', () => {
	const flagHalfWidth = (44 / 2) * 1.35;
	for (const width of [1200, 2048]) {
		const positions = garlandHangerPositions(width);
		assert.ok(positions.length > 10);
		for (const x of positions) {
			assert.ok(x - flagHalfWidth >= 0);
			assert.ok(x + flagHalfWidth <= width);
		}
	}
});
test('corkboard notes and lanyard badges occupy separate areas inside the board', () => {
	const bounds = (build) => {
		const batch = new Batch();
		build(batch);
		const geometry = batch.build();
		geometry.computeBoundingBox();
		const box = geometry.boundingBox;
		geometry.dispose();
		return box;
	};
	const badges = bounds(buildLanyardBadges);
	const notes = bounds(buildPinnedNotes);
	assert.ok(badges.max.z < notes.min.z - 0.03);
	assert.ok(badges.min.z >= BOARD.z - BOARD.width / 2);
	assert.ok(notes.max.z <= BOARD.z + BOARD.width / 2);
	assert.ok(notes.min.y >= BOARD.y - BOARD.height / 2);
	assert.ok(notes.max.y <= BOARD.y + BOARD.height / 2);
});
