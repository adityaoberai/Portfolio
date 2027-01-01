// Room layout shared by the renderer, movement, and tests. No Three.js imports:
// this module must stay cheap enough for unit tests and the DOM shell.

export interface Point {
	x: number;
	z: number;
}

export type Vec3 = [number, number, number];

export interface Box {
	center: Vec3;
	size: Vec3;
}

// The central 600 × 400 pixels of the 720 × 480 finder show the full lens
// field. The extra border lets you see what is just outside the photograph.
export const FINDER_FRAME = 5 / 6;

// Floor extents. The back wall sits at z = ROOM.minZ, the left wall at x = ROOM.minX.
export const ROOM = { minX: -3.5, maxX: 3.5, minZ: -3, maxZ: 3.2, wallHeight: 3.1 };

// The raised surface underfoot is shared by the rug, its shadow and the walk.
export const RUG = { x: -0.26, z: 0.5, width: 3.3, depth: 2.5, top: 0.046 };

// The character may walk anywhere inside these bounds, minus furniture footprints.
export const WALKABLE = { minX: -3.05, maxX: 3.15, minZ: -2.35, maxZ: 2.85 };

export const CHARACTER_RADIUS = 0.24;
export const START: Point = { x: 0.6, z: 1.4 };

// The orthographic camera sits at +x/+z looking at the back-left corner.
// Portrait framing may change the angle, never the room's proportions or layout.
export const CAMERA_OFFSET: Vec3 = [9, 10, 12];
export const PORTRAIT_CAMERA_OFFSET: Vec3 = [9, 11, 14];
export const CAMERA_TARGET: Vec3 = [0, 1.05, 0.1];

// Everything standing on the floor has a footprint: a rectangle centred on (x, z),
// turned by `angle` (the same Y rotation the model gets in build.ts). The
// character can't enter one; walking into it slides along its edge, and clicking
// past it walks around it (see movement.ts).
export interface Footprint {
	x: number;
	z: number;
	halfX: number;
	halfZ: number;
	angle: number;
}

// An unturned footprint from its edges.
const edges = (minX: number, maxX: number, minZ: number, maxZ: number): Footprint => ({
	x: (minX + maxX) / 2,
	z: (minZ + maxZ) / 2,
	halfX: (maxX - minX) / 2,
	halfZ: (maxZ - minZ) / 2,
	angle: 0
});

// build.ts places the turned and free-standing pieces from these, so a model and
// its footprint can't drift apart.
// The desk stands in the back-left corner against the left wall, facing the room
// (+x). In its own frame x runs along it (+x towards the back wall) and +z points
// out into the room; `height` is the desktop.
export const DESK = { x: -3.1, z: -2.1, angle: Math.PI / 2, length: 1.6, depth: 0.8, height: 1.06 };

// The laptop on it (Asus ROG Zephyrus G15), in the desk's frame. The lid hinges
// at the back edge of the base and leans back by `tilt`; its screen is a separate
// mesh (scene.ts) so it can wake.
export const LAPTOP = {
	x: 0.08,
	z: 0.04,
	width: 0.52,
	depth: 0.36,
	base: 0.024,
	lid: 0.34,
	tilt: 0.3
};

export const WINDOW = { x: -1.37, y: 1.95, width: 1.26, height: 1.16 };
export const WINDOW_SILL = { y: 1.3, z: -2.86, width: 1.6, height: 0.08, depth: 0.32 };
// Seasonal tree sits fully in front of the sill; the avatar walks around it.
export const CHRISTMAS_TREE = {
	x: WINDOW.x,
	z: WINDOW_SILL.z + WINDOW_SILL.depth / 2 + 0.2,
	halfX: 0.46,
	halfZ: 0.175,
	angle: 0
} satisfies Footprint;

// The Pokémon shelf stands against the back wall, between the window and the
// mirror, its front (its own +x) turned to face the room. Top to bottom: Blastoise
// on top, the favourite cards in a row, the Batman cowl and LEGO DeLorean, books,
// then PC and Nintendo Switch cases. `boards` are the centres of the five boards
// (0.05 thick); each row stands on the board below it. The cowl and DeLorean are
// placed in the shelf's own frame (+z is screen-left once it stands there).
export const SHELF = {
	x: 0.35,
	width: 1.2,
	z: ROOM.minZ + 0.07 + 0.275, // Clear the wall skirting behind the games.
	angle: -Math.PI / 2,
	boards: [0.05, 0.45, 0.93, 1.7, 2.28],
	// The camera looks from the +x side, so the tall cowl stands left of the low car.
	cowl: { x: 0.025, z: 0.3, angle: Math.PI / 2 + 0.15, scale: 2.5 },
	delorean: { x: 0.075, z: -0.22, angle: Math.PI / 2 - 0.3, scale: 1.2 }
};

export type ShelfRow = 'books' | 'games';

// Thin targets at the open front of the shelf keep taps off adjacent rows.
export function shelfRowHit(row: ShelfRow): Box {
	const i = row === 'games' ? 0 : 1;
	const lower = SHELF.boards[i];
	const upper = SHELF.boards[i + 1];
	return {
		center: [SHELF.x, (lower + upper) / 2, SHELF.z + 0.24],
		size: [SHELF.width - 0.06, upper - lower, 0.04]
	};
}

// A point in the shelf's frame, in the room.
export function onShelf(x: number, z: number): Point {
	const c = Math.cos(SHELF.angle);
	const s = Math.sin(SHELF.angle);
	return { x: SHELF.x + c * x + s * z, z: SHELF.z - s * x + c * z };
}

export const CABINET = { x: 2.9, z: -2.7, angle: 0, width: 1.08, height: 0.92 };

// Centre the mirror in the gap. Turn the pane partway towards the camera so the
// reflection is centred when the character stands directly in front of the frame.
export const MIRROR = {
	x: (SHELF.x + SHELF.width / 2 + CABINET.x - CABINET.width / 2) / 2,
	z: -2.755,
	angle: -Math.PI / 2 + 0.295,
	lean: 0.045,
	glass: { front: 0.055, y: 0.99, width: 0.66, height: 1.76 }
};

// The centre is on the face of the print. Use the same pose for drawing and picking.
function wallPrint(
	id: string,
	wall: 'left' | 'back',
	along: number,
	y: number,
	w: number,
	h: number
) {
	const left = wall === 'left';
	const center: Vec3 = left ? [ROOM.minX + 0.068, y, along] : [along, y, ROOM.minZ + 0.068];
	const size: Vec3 = left ? [0.02, h + 0.1, w + 0.1] : [w + 0.1, h + 0.1, 0.02];
	return { id, center, size, angle: left ? Math.PI / 2 : 0, w, h };
}

// Pexels IDs in gallery order. Keep the original aspect ratio of each photograph.
export const WALL_PRINTS = [
	wallPrint('38499057', 'back', CABINET.x - 0.48, 2.06, 0.416, 0.624), // Toronto skyline
	wallPrint('30171014', 'left', 2.5, 2.65, 0.69, 0.46), // Hawa Mahal above the door
	wallPrint('41198199', 'back', -2.9, 2.38, 0.75, 0.5), // Bengaluru street scene
	wallPrint('41198218', 'back', -2.9, 1.68, 0.75, 0.5), // Auto rickshaw above the desk
	wallPrint('38556133', 'back', MIRROR.x, 2.39, 0.66, 0.44), // Vintage clocks above the mirror
	wallPrint('40004835', 'back', CABINET.x + 0.15, 2.06, 0.468, 0.624) // Bengaluru street market
];

// One board on the left wall above the sofa: a wide corkboard with the lanyards
// hanging on the half nearer the desk and notes and photos pinned on the half
// nearer the door, under a rail along its top. `z` is its centre and `width` its length along the wall.
export const BOARD = { z: -0.025, width: 2.5, y: 1.9, height: 1.05 };
export const LANYARDS = { x: -3.47, z: -0.65, angle: Math.PI / 2, drop: -0.12 };

// The bed in the front-right corner: along the right edge, its headboard against
// the front (both walls are cut away for the camera). Drawn in its own frame
// (build.ts), where -z is the headboard end; `length` is the frame's.
export const BED = { x: 2.8, z: 2.1, angle: Math.PI, length: 2.15 };

// The drawer faces into the room (-x), with the long edge parallel to the right wall.
export const GAME_TABLE = {
	x: ROOM.maxX - 0.45,
	z: -0.56,
	halfX: 0.42,
	halfZ: 0.31,
	angle: -Math.PI / 2,
	height: 0.61
};
const gameHitHeight = GAME_TABLE.height + 0.11;

// A round side table at the sofa's door end, and on it a gramophone turned towards
// the room and the camera, its brass horn rising from the back. `y` is the table
// top. In the gramophone's frame (+z to its front), `record` is the record's centre
// and `arm` the tonearm's pivot at the foot of the horn. The record and the arm
// move (scene.ts): while the music plays, the arm sets down in the outer grooves
// (`play`, its turn about the pivot) and the record turns; otherwise the arm sits
// on its rest.
export const SIDE_TABLE = { x: -3.14, z: 1.3, radius: 0.27, y: 0.62 };
const record = { x: 0, y: 0.13, z: 0.02, radius: 0.13 };
const pivot = { x: 0.11, y: 0.12, z: -0.12 };
const groove = { x: record.x + 0.075, z: record.z + 0.06 };
const play = Math.atan2(groove.x - pivot.x, groove.z - pivot.z);
export const GRAMOPHONE = {
	// Its front faces the room, so the horn flares out to the right on screen.
	angle: 1.75,
	record,
	arm: {
		...pivot,
		length: Math.hypot(groove.x - pivot.x, groove.z - pivot.z),
		play,
		rest: play + 0.42
	}
};

export const FOOTPRINTS = {
	desk: { x: DESK.x, z: DESK.z, halfX: DESK.length / 2, halfZ: DESK.depth / 2, angle: DESK.angle },
	deskChair: { x: -2.4, z: -2.15, halfX: 0.26, halfZ: 0.25, angle: Math.PI / 2 - 0.3 },
	cabinet: {
		x: CABINET.x,
		z: CABINET.z,
		halfX: CABINET.width / 2,
		halfZ: 0.325,
		angle: CABINET.angle
	},
	shelf: { x: SHELF.x, z: SHELF.z, halfX: 0.275, halfZ: SHELF.width / 2, angle: SHELF.angle },
	mirror: {
		...within(MIRROR, 0.1, 0),
		halfX: 0.17,
		halfZ: 0.41,
		angle: MIRROR.angle
	},
	gameTable: GAME_TABLE,
	bed: edges(BED.x - 0.7, BED.x + 0.7, BED.z - BED.length / 2, BED.z + BED.length / 2),
	// Beside the head of the bed, near the front edge: the suitcase, turned a little
	// towards the room, and the ball. Anywhere else near the bed, the bed hides them
	// from the camera.
	suitcase: { x: 1.75, z: 2.95, halfX: 0.25, halfZ: 0.13, angle: -0.25 },
	football: { x: 1.25, z: 2.85, halfX: 0.13, halfZ: 0.13, angle: 0 },
	// A two-seat sofa against the left wall under the board, on a small rug, with
	// room for one person between it and the desk.
	sofa: { x: -3.08, z: 0.05, halfX: 0.75, halfZ: 0.4, angle: Math.PI / 2 },
	// Too close to the sofa to walk between them.
	sideTable: {
		x: SIDE_TABLE.x,
		z: SIDE_TABLE.z,
		halfX: SIDE_TABLE.radius,
		halfZ: SIDE_TABLE.radius,
		angle: 0
	}
} satisfies Record<string, Footprint>;

export type StationId =
	| 'desk'
	| 'notebook'
	| 'camera'
	| 'shelf'
	| 'corkboard'
	| 'lanyards'
	| 'mirror'
	| 'window'
	| 'door';

export interface StationLayout {
	id: StationId;
	// Where the character stops before inspecting.
	approach: Point;
	// Raycast volume for clicks and taps. Deliberately larger than the object.
	hit: Box;
	// Point the camera pushes toward while the station is open.
	focus: Vec3;
	// Smaller objects sitting on larger ones win the raycast.
	priority: number;
	// Where the character sits while the station is open: a point on the floor
	// plan, the way it faces, and how far it is lifted (seat height less hip
	// height). It stands up again at `approach` when the station closes.
	seat?: Seat;
}

export interface Seat {
	x: number;
	z: number;
	facing: number;
	lift: number;
}

// A point in a turned footprint's frame, in the room.
function within(f: Point & { angle: number }, x: number, z: number): Point {
	const c = Math.cos(f.angle);
	const s = Math.sin(f.angle);
	return { x: f.x + c * x + s * z, z: f.z - s * x + c * z };
}

// On the desk chair, facing the laptop (the chair's sitter faces its own -z).
const chair = FOOTPRINTS.deskChair;
const chairSeat = within(chair, 0, 0.03);
// On the sofa cushion nearer the room, facing out.
const sofaSeat = within(FOOTPRINTS.sofa, -0.31, 0.13);

export const STATIONS: StationLayout[] = [
	{
		id: 'desk',
		// Behind the chair, looking at the laptop; the character sits on the chair.
		approach: { x: -1.8, z: -2.1 },
		hit: { center: [-3.1, 0.95, -2.1], size: [1.0, 1.95, 1.75] },
		focus: [-3.0, 1.25, -2.1],
		priority: 0,
		seat: { ...chairSeat, facing: chair.angle + Math.PI, lift: 0.21 }
	},
	{
		id: 'notebook',
		approach: { x: -2.2, z: -1.15 },
		hit: { center: [-3.0, 1.12, -1.61], size: [0.6, 0.5, 0.7] },
		focus: [-3.0, 1.05, -1.61],
		priority: 1
	},
	{
		id: 'camera',
		// Stand to the left so the lens stays visible from both room angles.
		approach: { x: CABINET.x - 0.31, z: -1.84 },
		hit: { center: [CABINET.x, 1.25, CABINET.z], size: [1.14, 2.5, 0.72] },
		focus: [CABINET.x, 1.58, CABINET.z],
		priority: 0
	},
	{
		id: 'shelf',
		// Stand to one side so the character leaves the bottom two rows visible.
		approach: { x: SHELF.x - 0.5, z: -1.75 },
		hit: { center: [SHELF.x, 1.25, SHELF.z], size: [SHELF.width + 0.2, 2.6, 0.75] },
		focus: [SHELF.x, 1.35, -2.65],
		priority: 0
	},
	{
		id: 'corkboard',
		// In front of the sofa; the character sits on it while the board is open.
		approach: { x: -2.3, z: FOOTPRINTS.sofa.z },
		hit: { center: [-3.42, BOARD.y, BOARD.z], size: [0.4, BOARD.height + 0.2, BOARD.width] },
		focus: [-3.4, BOARD.y - 0.05, BOARD.z],
		priority: 0,
		seat: { ...sofaSeat, facing: Math.PI / 2, lift: 0.1 }
	},
	{
		id: 'lanyards',
		// Part of the board now; world.ts hides this station, so only the board opens.
		approach: { x: -2.1, z: -0.75 },
		hit: { center: [-3.42, BOARD.y, LANYARDS.z], size: [0.4, 1.2, 1.1] },
		focus: [-3.4, BOARD.y - 0.05, LANYARDS.z],
		priority: 0
	},
	{
		id: 'mirror',
		approach: { x: MIRROR.x, z: MIRROR.z + 0.84 },
		hit: { center: [MIRROR.x, 1, MIRROR.z], size: [0.88, 2.0, 0.4] },
		focus: [MIRROR.x, 0.99, MIRROR.z + 0.38],
		priority: 0
	},
	{
		id: 'window',
		approach: { x: WINDOW.x, z: -2.3 },
		hit: { center: [WINDOW.x, WINDOW.y, -2.92], size: [1.5, 1.5, 0.45] },
		focus: [WINDOW.x, 1.9, -2.95],
		priority: 0
	},
	{
		id: 'door',
		// Far enough out that the door swings open clear of the character's head.
		approach: { x: -2.65, z: 2.4 },
		hit: { center: [-3.42, 1.1, 2.5], size: [0.45, 2.3, 1.05] },
		focus: [-3.4, 1.2, 2.5],
		priority: 0
	}
];

const displayRow = SHELF.boards[2] + 0.025;
const cowlAt = onShelf(SHELF.cowl.x, SHELF.cowl.z);
const deloreanAt = onShelf(SHELF.delorean.x, SHELF.delorean.z);

// The Manchester United flag on the left wall above the desk, facing the room.
// Its picture (red field and crest) is a texture made by `npm run images`.
export const FLAG = {
	x: -3.5,
	y: 2.3,
	z: -2.1,
	angle: Math.PI / 2,
	width: 1,
	height: 0.62,
	texture: '/room/flag.webp',
	pixels: { width: 400, height: 248 }
};

export type CuriosityId =
	| 'switch'
	| 'plush'
	| 'cowl'
	| 'delorean'
	| 'flag'
	| 'suitcase'
	| 'football'
	| 'gramophone'
	| 'bed';

export interface CuriosityLayout {
	id: CuriosityId;
	hit: Box;
	// Something to walk up to (the bed, the gramophone): clicking it, or pressing E
	// anywhere within USE_RADIUS of `beside` (the furniture it is or stands on),
	// walks the character to `approach`, looks at it, and turns it to `facing`, if
	// any, before it's used. Other little things just show their note.
	approach?: Point;
	beside?: Footprint;
	facing?: number;
	// Where the camera pushes toward while its poem is open, as for a station.
	focus?: Vec3;
}

// Environmental details: a one-line note, not a navigation destination.
export const CURIOSITIES: CuriosityLayout[] = [
	// The tabletop, drawer and console are one target, including on small screens.
	{
		id: 'switch',
		hit: {
			center: [GAME_TABLE.x, gameHitHeight / 2, GAME_TABLE.z],
			// The hit box uses world axes, while the tabletop uses local axes.
			size: [2 * GAME_TABLE.halfZ, gameHitHeight, 2 * GAME_TABLE.halfX]
		},
		approach: within(GAME_TABLE, 0, GAME_TABLE.halfZ + 0.45),
		beside: FOOTPRINTS.gameTable
	},
	// Just the plush, on the pillow, so clicks on the rest of the bed reach the bed.
	{ id: 'plush', hit: { center: [BED.x + 0.18, 1.02, BED.z + 0.72], size: [0.3, 0.48, 0.3] } },
	{
		// Trying to sleep: from anywhere beside the bed, the character walks to its side,
		// looks at the bed, then turns its back on it to face the room and the camera
		// (world.ts has why). It stands a step out and back from the suitcase, so the
		// bed, its headboard, and the suitcase hide no more than its feet.
		// The plush on the bed wins clicks on itself (the nearest hit wins).
		id: 'bed',
		hit: { center: [BED.x, 0.4, BED.z], size: [1.42, 0.8, BED.length] },
		approach: { x: 1.6, z: 1.85 },
		beside: FOOTPRINTS.bed,
		facing: Math.atan2(-0.4, 1),
		// Between the bed and the character turned away from it.
		focus: [2.25, 0.75, 2.1]
	},
	{
		id: 'cowl',
		hit: {
			center: [cowlAt.x, displayRow + 0.36, cowlAt.z],
			size: [0.42, 0.72, 0.5]
		}
	},
	{
		id: 'delorean',
		hit: { center: [deloreanAt.x, displayRow + 0.1, deloreanAt.z], size: [0.48, 0.26, 0.4] }
	},
	{ id: 'flag', hit: { center: [FLAG.x + 0.04, FLAG.y, FLAG.z], size: [0.1, 0.66, 1.04] } },
	{
		id: 'suitcase',
		hit: {
			center: [FOOTPRINTS.suitcase.x, 0.38, FOOTPRINTS.suitcase.z],
			size: [0.62, 0.8, 0.45]
		}
	},
	{
		id: 'football',
		hit: {
			center: [FOOTPRINTS.football.x, 0.14, FOOTPRINTS.football.z],
			size: [0.42, 0.42, 0.42]
		}
	},
	{
		// Putting a record on: the character walks up in front of the table, and the
		// music starts (WorldView); doing it again stops it. The corkboard and the door
		// are in reach from here too, but the gramophone is nearer.
		id: 'gramophone',
		hit: { center: [SIDE_TABLE.x, 0.7, SIDE_TABLE.z], size: [0.62, 1.4, 0.62] },
		approach: { x: -2.4, z: 1.35 },
		beside: FOOTPRINTS.sideTable
	}
];

// The door swings open while its station is focused.
export const DOORWAY = { z: 2.5, width: 0.8, height: 2.1, clearance: 0.02 };
export const DOOR_HINGE: Vec3 = [ROOM.minX + 0.03, 0, DOORWAY.z - DOORWAY.width / 2];
export const DOOR_OPEN = 0.6;

// Generous: the character only needs to be roughly in front of an object.
export const INTERACTION_RADIUS = 1.35;
// How far from the edge of a little thing you walk up to counts as beside it: about
// a step. Within it, the little thing beats a station that is further away.
export const USE_RADIUS = 0.6;
