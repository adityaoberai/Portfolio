import test from 'node:test';
import assert from 'node:assert/strict';
import { artifacts, worldLabels } from '../src/lib/data/artifacts.ts';
import { sections } from '../src/lib/data/sections.ts';
import { stations, panels } from '../src/lib/data/room.ts';
import { games, gameCover, gameSpines, switchCases } from '../src/lib/data/games.ts';
import { books } from '../src/lib/data/books.ts';
import { FLAG, STATIONS } from '../src/lib/world/layout.ts';
import { workThemes } from '../src/lib/data/work.ts';
import { projects } from '../src/lib/data/projects.ts';
import { talks } from '../src/lib/data/talks.ts';
import { podcasts } from '../src/lib/data/podcasts.ts';
import { technicalWritingSamples, writingSamples } from '../src/lib/data/writing.ts';
import {
	cameraPhotos,
	photographs,
	printSrc,
	photoRecognitions
} from '../src/lib/data/photography.ts';
import { communityInitiatives } from '../src/lib/data/community.ts';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { sep } from 'node:path';
import {
	cardImage,
	favouriteCards,
	SHELF_ATLAS,
	SHELF_CELL,
	SHELF_SLOTS,
	shelfCards
} from '../src/lib/data/collection.ts';

// Width and height of a WebP file (lossy VP8 or extended VP8X).
function webpSize(path) {
	const b = readFileSync(path);
	const chunk = b.toString('ascii', 12, 16);
	if (chunk === 'VP8 ')
		return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
	if (chunk === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
	throw new Error(`${path}: unexpected WebP chunk ${chunk}`);
}

test('every image in the camera station has a local print and a matching archive entry', () => {
	for (const id of cameraPhotos) {
		assert.ok(
			photographs.some((photo) => photo.id === id),
			id
		);
		assert.ok(existsSync('static' + printSrc(id)), id);
	}
});

test('the refreshed wall prints and award photo match the curated selection', () => {
	assert.deepEqual(cameraPhotos, [
		'38499057',
		'30171014',
		'41198199',
		'41198218',
		'38556133',
		'40004835'
	]);
	assert.equal(photographs.filter((photo) => photo.id === '38556133').length, 1);
	assert.equal(
		photoRecognitions['41198218'].href,
		'https://www.pexels.com/challenges/close-to-home/'
	);
	assert.match(photoRecognitions['41198218'].label, /Runner-up/);
});

test('the flag texture exists at the size layout.ts expects', () => {
	assert.ok(existsSync('assets/flag/manutd-crest.png'));
	assert.deepEqual(webpSize(`static${FLAG.texture}`), FLAG.pixels);
});

test('every favourite card has its images; the shelf texture matches the card list', () => {
	for (const card of favouriteCards) {
		assert.ok(existsSync(`assets/cards/${card.id}.png`), `${card.id}: original missing`);
		assert.ok(existsSync(`static${cardImage(card)}`), `${card.id}: run npm run images`);
		assert.ok(card.alt.length > 20, `${card.id}: describe the artwork`);
	}
	assert.equal(new Set(favouriteCards.map((c) => c.id)).size, favouriteCards.length);
	assert.ok(shelfCards.length > 0 && shelfCards.length <= SHELF_SLOTS);
	// One cell per shelf card, in order; a stale texture means `npm run images` wasn't run.
	assert.deepEqual(webpSize(`static${SHELF_ATLAS}`), {
		width: SHELF_CELL.width * shelfCards.length,
		height: SHELF_CELL.height
	});
});

test('the shelf shows the books above the game cases and includes each local cover', () => {
	const rows = panels.shelf.blocks.filter((block) => block.row);
	assert.deepEqual(
		rows.map((block) => block.row),
		['books', 'games']
	);
	assert.deepEqual(
		books.map((book) => book.title),
		[
			'The Godfather',
			'Around the World in 80 Days',
			'The Da Vinci Code',
			'Animal Farm',
			'The Myth of Sisyphus',
			'The Killing Joke',
			'Kill Shot',
			'Killing Floor',
			'The Time Machine',
			'I, Robot',
			'Goosebumps: Escape from HorrorLand',
			'Charlie and the Chocolate Factory',
			'Kidnapped',
			'The Five People You Meet in Heaven',
			'Percy Jackson and the Lightning Thief'
		]
	);
	assert.deepEqual(
		rows[0].items.map((item) => item.title),
		books.map((book) => book.title)
	);
	for (const [index, book] of books.entries()) {
		assert.equal(rows[0].items[index].image, book.cover);
		if (book.cover.startsWith('/')) assert.ok(existsSync('static' + book.cover), book.title);
	}
	const cards = panels.shelf.blocks.findIndex((block) => block.type === 'items');
	assert.equal(panels.shelf.blocks[cards + 1].type, 'links');
	assert.equal(panels.shelf.blocks[cards + 1].links[0].label, 'Open the binder on Collectr');
	assert.equal(games.length, 14);
	assert.equal(new Set(games.map((game) => game.id)).size, games.length);
	assert.deepEqual(
		switchCases.map((game) => game.id),
		['ezio-collection', 'breath-of-the-wild', 'pokemon-legends-arceus']
	);
	assert.deepEqual([games[0], ...gameSpines, ...switchCases], games);
	assert.deepEqual(
		rows[1].items.map((item) => item.title),
		games.map((game) => game.title)
	);
	for (const game of games) {
		const { width, height } = webpSize('static' + gameCover(game.id));
		assert.ok(width >= 400 && height > width, game.title);
		const item = rows[1].items.find((item) => item.title === game.title);
		assert.equal(item.image, gameCover(game.id));
		assert.equal(item.text.split(' · ')[0], switchCases.includes(game) ? 'Nintendo Switch' : 'PC');
	}
	assert.ok(
		rows[1].items.some(
			(item) => item.title === 'Need for Speed: Most Wanted' && item.text === 'PC · 2005'
		)
	);
});

test('every source record becomes exactly one artifact with a unique id', () => {
	const sources =
		workThemes.reduce((n, theme) => n + theme.items.length, 0) +
		projects.length +
		talks.length +
		podcasts.length +
		writingSamples.length +
		technicalWritingSamples.length +
		photographs.length +
		communityInitiatives.length +
		favouriteCards.length;
	assert.equal(artifacts.length, sources);
	assert.equal(new Set(artifacts.map((a) => a.id)).size, artifacts.length);
});

test('artifacts belong to known worlds and link somewhere', () => {
	for (const artifact of artifacts) {
		assert.ok(artifact.worlds.length > 0, artifact.id);
		for (const world of artifact.worlds)
			assert.ok(world in worldLabels, `${artifact.id}: ${world}`);
		assert.ok(artifact.href || artifact.externalUrl, `${artifact.id} has no link`);
	}
});

test('photo titles come from real Pexels slugs', () => {
	assert.equal(photographs.length, 24);
	assert.equal(photographs[0].title, 'Modern skyscrapers in Bengaluru India');
	assert.ok(photographs.some((photo) => photo.title.includes('CN Tower')));
});

test('every room station has layout, meaning, and a section', async () => {
	const { world } = await import('../src/lib/data/world.ts');
	const ids = new Set(sections.map((s) => s.id));
	// Every object in the room is configured (hidden ones too); visible ones have a section.
	assert.deepEqual(world.stations.map((s) => s.id).sort(), STATIONS.map((s) => s.id).sort());
	for (const station of stations) assert.ok(ids.has(station.section), station.id);
});

test('world.ts: every visible station resolves to a panel with real content', async () => {
	const { panels, stations } = await import('../src/lib/data/room.ts');
	const { world } = await import('../src/lib/data/world.ts');
	assert.equal(stations.length, world.stations.filter((s) => !s.hidden).length);
	for (const station of stations) {
		const panel = panels[station.id];
		assert.ok(panel, `${station.id} has no panel`);
		assert.ok(panel.title && panel.blocks.length, `${station.id} panel is empty`);
		for (const block of panel.blocks)
			if ('artifacts' in block) assert.ok(block.artifacts.length, `${station.id} block is empty`);
	}
	// Numbering follows menu order.
	assert.deepEqual(
		stations.map((s) => s.number),
		stations.map((_, i) => String(i + 1).padStart(2, '0'))
	);
});

test('world.ts: picks resolve ids and queries, and mistakes name the station', async () => {
	const { pick } = await import('../src/lib/data/room.ts');
	const where = 'station "desk", block 1 (items)';
	assert.throws(() => pick(['project-nope'], where), /station "desk", block 1.*"project-nope"/);
	assert.throws(() => pick([{ type: 'photo', context: 'Atlantis' }], where), /matches nothing/);
	const photos = pick([{ type: 'photo', offset: 2, limit: 3 }], where);
	assert.equal(photos.length, 3);
	const all = pick([{ type: 'photo' }], where);
	assert.equal(photos[0].id, all[2].id);
	// Duplicates across ids and queries collapse to one.
	const mixed = pick(['project-relief-atl', { type: 'project', limit: 2 }], where);
	assert.deepEqual(
		mixed.map((a) => a.id),
		['project-relief-atl', 'project-ai-crystal-ball']
	);
	assert.equal(pick([{ type: 'talk', featured: true }], where).length, 4);
});

test('short links never shadow a page or file, and lead somewhere real', async () => {
	const { findShortLink, shortLinks } = await import('../src/lib/data/shortlinks.ts');
	const routes = readdirSync(new URL('../src/routes/', import.meta.url), {
		recursive: true,
		encoding: 'utf8'
	})
		.map((file) => file.split(sep).join('/'))
		.filter((file) => /(^|\/)\+(page\.svelte|server\.ts)$/.test(file))
		.map((file) => file.split('/').slice(0, -1).join('/'));
	const isFile = (path) => existsSync(new URL(`../static/${path}`, import.meta.url));
	for (const [path, { to, external }] of Object.entries(shortLinks)) {
		assert.equal(path, path.toLowerCase(), `/${path}: list short links in lowercase`);
		assert.equal(
			external ?? false,
			!to.startsWith('/'),
			`/${path}: mark external links, and only those`
		);
		assert.ok(!routes.includes(path), `/${path} is already a page`);
		assert.ok(!isFile(path), `/${path} is already a file`);
		if (to.startsWith('/'))
			assert.ok(routes.includes(to.slice(1)) || isFile(to.slice(1)), `/${path} → ${to} is missing`);
		else assert.match(to, /^https:\/\//, `/${path} should use HTTPS`);
	}
	assert.equal(findShortLink('CV/'), shortLinks.cv);
	assert.equal(findShortLink('constructor'), undefined);
	assert.equal(findShortLink('resume/pdf'), undefined);
});

test('world.ts: the welcome links only to visible stations, once each', async () => {
	const { page, stationById } = await import('../src/lib/data/room.ts');
	const { places } = page.welcome;
	assert.ok(places.length > 0);
	assert.equal(new Set(places).size, places.length, 'duplicate welcome place');
	for (const id of places)
		assert.ok(stationById[id], `welcome place "${id}" is not a visible station`);
});

test('Bengaluru rain shares the current reading, recognizes drizzle and recovers after outages', async () => {
	const { createWeatherReader } = await import('../src/lib/server/weather.ts');
	let time = 1_800_000_000_000;
	let calls = 0;
	const samples = [
		{ precipitation: 0, weather_code: 2 },
		{ precipitation: 0, weather_code: 51 },
		{ precipitation: 0.3, weather_code: 3 },
		{ precipitation: null, weather_code: 0 },
		{ precipitation: 1, weather_code: 61, time: 1 },
		null,
		{ precipitation: 0, weather_code: 0 }
	];
	const weather = createWeatherReader(
		async () => {
			const reading = samples[calls++];
			if (!reading) throw new Error('offline');
			return Response.json({ current: { time: time / 1000, ...reading } });
		},
		() => time
	);
	const [first, second] = await Promise.all([weather(), weather()]);
	assert.deepEqual(first, { raining: false, refreshIn: 900000 });
	assert.deepEqual(first, second);
	time += 60000;
	assert.equal((await weather()).refreshIn, 840000);
	assert.equal(calls, 1);
	time += 840000;
	for (const raining of [true, true, null, null, null, false]) {
		const result = await weather();
		assert.equal(result.raining, raining);
		assert.equal(result.refreshIn, raining === null ? 120000 : 900000);
		time += result.refreshIn;
	}
});

test('private notes go to the Portfolio project and return no row data', async (t) => {
	const { POST } = await import('../src/routes/world/note/+server.ts');
	const { client } = await import('../src/lib/appwrite.ts');
	const submit = t.mock.method(globalThis, 'fetch', async () =>
		Response.json({ $id: 'private-row', message: 'hello' }, { status: 201 })
	);
	const url = new URL('https://example.org/world/note');
	const request = new Request(url, {
		method: 'POST',
		headers: { 'content-type': 'application/json', cookie: 'session=test' },
		body: JSON.stringify({ message: 'hello' })
	});
	const response = await POST({ request, url });
	assert.equal(response.status, 204);
	assert.equal(await response.text(), '');
	assert.equal(submit.mock.callCount(), 1);
	const [endpoint, options] = submit.mock.calls[0].arguments;
	assert.equal(endpoint, client.config.endpoint + '/tablesdb/contact/tables/notes/rows');
	const headers = new Headers(options.headers);
	assert.equal(headers.get('X-Appwrite-Project'), client.config.project);
	assert.equal(headers.has('cookie'), false);
	assert.deepEqual(JSON.parse(options.body).permissions, []);
});
