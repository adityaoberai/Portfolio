import {
	CHARACTER_LAYER,
	INTERIOR_LAYER,
	OVERVIEW_ONLY_LAYER,
	mountPrint,
	viewfinder,
	type Composition
} from './camera';
import { rainTexture } from './weather';
import { diwaliFireworksTexture } from './fireworks';
import { focusViewport, type PanelBounds } from './viewport';
import type { RoomPosition } from './journey';
import {
	AdditiveBlending,
	CanvasTexture,
	AlwaysStencilFunc,
	EqualStencilFunc,
	KeepStencilOp,
	ReplaceStencilOp,
	BoxGeometry,
	CircleGeometry,
	Float32BufferAttribute,
	Color,
	PointLight,
	SpotLight,
	SphereGeometry,
	Sprite,
	SpriteMaterial,
	PCFShadowMap,
	CustomBlending,
	DirectionalLight,
	Group,
	HemisphereLight,
	Mesh,
	MeshBasicMaterial,
	MeshLambertMaterial,
	OneFactor,
	OneMinusSrcAlphaFactor,
	OrthographicCamera,
	Plane,
	PlaneGeometry,
	Raycaster,
	RingGeometry,
	Scene,
	ShaderMaterial,
	SRGBColorSpace,
	TextureLoader,
	Vector2,
	Vector3,
	WebGLRenderer,
	WebGLRenderTarget,
	type BufferGeometry,
	type Material,
	type Texture
} from 'three';
import { printSrc } from '../data/photography';
import { SHELF_ATLAS, shelfCards } from '../data/collection';
import {
	Batch,
	DESK_LAMP,
	buildArm,
	buildBedroom,
	buildCharacterBody,
	buildCurtains,
	buildCityLights,
	buildCollection,
	buildCorkboard,
	buildDecor,
	buildDesk,
	buildDoorFrame,
	buildDoorSlab,
	buildGramophone,
	buildHallway,
	buildInterior,
	buildLanyards,
	buildLeg,
	buildMirror,
	buildPhotography,
	buildRecord,
	buildRug,
	buildShell,
	buildTonearm,
	buildWindow
} from './build';
import { lampGlow, roomSurfaces, softShadow, windowPattern } from './surfaces';
import { bengaluruHour, skyAt, type SkyPhase } from './time';
import { holidayAt, usesBareFloor, type Holiday } from './holidays';
import { createHolidayDecor } from './holiday-decor';
import { defaultDebugOverrides, LIGHTING_HOURS, type RoomDebugOverrides } from './debug';
import {
	WINDOW,
	CAMERA_OFFSET,
	CAMERA_TARGET,
	CHRISTMAS_TREE,
	CURIOSITIES,
	DESK,
	FOOTPRINTS,
	DOORWAY,
	DOOR_HINGE,
	DOOR_OPEN,
	FLAG,
	GRAMOPHONE,
	LAPTOP,
	MIRROR,
	PORTRAIT_CAMERA_OFFSET,
	ROOM,
	RUG,
	SIDE_TABLE,
	SHELF,
	shelfRowHit,
	type ShelfRow,
	START,
	STATIONS,
	WALL_PRINTS,
	type CuriosityId,
	type CuriosityLayout,
	type Footprint,
	type StationId,
	type StationLayout,
	type Vec3
} from './layout';
import {
	clampPoint,
	keyboardDirection,
	screenDirection,
	reach,
	route,
	SPEED,
	stepToward,
	walkFrame,
	type Point
} from './movement';

export interface RoomState {
	holiday: Holiday | null;
	sky: SkyPhase;
	rain: boolean;
	x: number;
	z: number;
	moving: boolean;
	following: boolean;
	zoomed: boolean;
	near: StationId | null;
	// A little thing to walk up to (the bed, the gramophone), when it's nearer than
	// any station.
	nearCuriosity: CuriosityId | null;
	focused: StationId | null;
	frames: number;
	calls: number;
	triangles: number;
	dpr: number;
}

export type HoverTarget =
	| { kind: 'station'; id: StationId; row?: ShelfRow }
	| { kind: 'print'; id: string }
	| { kind: 'curiosity'; id: CuriosityId };

interface Options {
	/** Stations switched on in world.ts; hidden ones stay as decor only. */
	stations: StationId[];
	onInspect: (id: StationId, row?: ShelfRow) => void;
	onSelect?: (id: StationId) => void;
	onPrint: (id: string) => void;
	onCuriosity: (id: CuriosityId) => void;
	onHover: (target: HoverTarget | null, clientX: number, clientY: number) => void;
	onState: (state: RoomState) => void;
	onError: () => void;
	reducedMotion: boolean;
	lowQuality: boolean;
	debug?: RoomDebugOverrides;
}

const FOCUS_ZOOM = 1.55;
const TWEEN_MS = 480;
const MAX_RENDER_PIXELS = 6_000_000;
// 33⅓ rpm, in radians a second; and how fast the tonearm swings.
const SPIN = ((100 / 3) * Math.PI * 2) / 60;
const SWING = 2.4;
const ease = (t: number) => t * t * (3 - 2 * t);

export function createRoom(canvas: HTMLCanvasElement, options: Options) {
	const renderer = new WebGLRenderer({
		canvas,
		antialias: true,
		stencil: true,
		alpha: true,
		powerPreference: 'low-power'
	});
	renderer.setClearColor(0x000000, 0);
	const scene = new Scene();
	const roomRoot = new Group();
	scene.add(roomRoot);
	const camera = new OrthographicCamera(-6, 6, 5, -5, 0.1, 80);
	camera.layers.enable(CHARACTER_LAYER);
	camera.layers.enable(OVERVIEW_ONLY_LAYER);
	const hemisphere = new HemisphereLight('#e6efff', '#d8b69c', 2.5);
	scene.add(hemisphere);
	const sun = new DirectionalLight('#ffe7bd', 2.2);
	sun.position.set(4, 9, 4);
	renderer.shadowMap.type = PCFShadowMap;
	renderer.shadowMap.enabled = !options.lowQuality;
	renderer.shadowMap.autoUpdate = false;
	sun.castShadow = !options.lowQuality;
	Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 18 });
	sun.shadow.camera.updateProjectionMatrix();
	sun.shadow.mapSize.set(1024, 1024);
	sun.shadow.normalBias = 0.015;
	sun.shadow.bias = -0.0004;
	sun.shadow.radius = 3;
	sun.shadow.intensity = 0.84;
	scene.add(sun);

	const geometries: BufferGeometry[] = [];
	const materials: Material[] = [];
	const own = <T extends Material>(material: T) => (materials.push(material), material);
	const keep = <T extends BufferGeometry>(geometry: T) => (geometries.push(geometry), geometry);
	const litMaterial = own(new MeshLambertMaterial({ vertexColors: true, flatShading: true }));
	const surfaceAtlas = roomSurfaces();
	const surfaces = surfaceAtlas.map;
	const shadow = softShadow();
	const pattern = windowPattern();
	const textures: Texture[] = [surfaces, shadow, pattern];
	const roomMaterial = own(new MeshLambertMaterial({ vertexColors: true, map: surfaces }));

	// Build one room for every viewport; resizing only changes its framing.
	function roomGeometry() {
		const lit = new Batch('surfaces');
		const faces = new Batch();
		const flag = new Batch();
		buildShell(lit);
		buildDesk(lit);
		const prints = buildPhotography(lit);
		const covers = buildCollection(lit, faces, shelfCards.length);
		buildBedroom(lit);
		buildWindow(lit);
		buildLanyards(lit);
		buildCorkboard(lit);
		buildMirror(lit);
		buildDoorFrame(lit);
		buildGramophone(lit);
		buildDecor(lit, flag);
		return {
			covers: covers.map(({ url, geometry }) => ({ url, geometry: keep(geometry) })),
			prints: prints.map(({ id, geometry }) => ({ id, geometry: keep(geometry) })),
			lit: keep(lit.build()),
			faces: keep(faces.build()),
			flag: keep(flag.build())
		};
	}
	const geometry = roomGeometry();
	const litMesh = new Mesh(geometry.lit, roomMaterial);
	litMesh.castShadow = litMesh.receiveShadow = true;
	// Count actual shadow draws of the single static room mesh for diagnostics.
	let shadowPasses = 0;
	litMesh.onBeforeShadow = () => {
		shadowPasses++;
	};
	roomRoot.add(litMesh);
	const rugBatch = new Batch('surfaces');
	buildRug(rugBatch);
	const rug = new Mesh(keep(rugBatch.build()), roomMaterial);
	// The low rug receives the cached furniture shadows; it need not cast its own.
	rug.receiveShadow = true;
	roomRoot.add(rug);
	let debug = options.debug ?? defaultDebugOverrides();
	let decoration: ReturnType<typeof createHolidayDecor> | undefined;
	let holidayKey = '';
	let activeHoliday: Holiday | null = null;
	const christmasObstacles = [...Object.values(FOOTPRINTS), CHRISTMAS_TREE];
	const movementObstacles = () => (activeHoliday === 'christmas' ? christmasObstacles : undefined);
	function refreshHoliday() {
		const theme = holidayAt(new Date(), debug.holiday);
		const key = theme ? `${theme.id}:${theme.year}` : '';
		if (key === holidayKey) return false;
		decoration?.dispose();
		decoration = theme ? createHolidayDecor(theme) : undefined;
		if (decoration) roomRoot.add(decoration.group);
		holidayKey = key;
		activeHoliday = theme?.id ?? null;
		rug.visible = !usesBareFloor(activeHoliday);
		surfaceAtlas.setRugShadow(rug.visible);
		return true;
	}
	refreshHoliday();

	const interior = new Batch('surfaces');
	buildInterior(interior);
	const enclosure = new Mesh(keep(interior.build()), roomMaterial);
	enclosure.layers.set(INTERIOR_LAYER);
	roomRoot.add(enclosure);

	const plane = keep(new PlaneGeometry());
	function contact(width: number, depth: number, opacity: number) {
		const mesh = new Mesh(
			plane,
			own(new MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false, opacity }))
		);
		mesh.rotation.x = -Math.PI / 2;
		mesh.scale.set(width, depth, 1);
		return mesh;
	}
	const baseShadow = contact(13.2, 11.4, 0.7);
	baseShadow.position.set(0, -0.38, 0.15);
	roomRoot.add(baseShadow);
	for (const item of [
		FOOTPRINTS.sofa,
		FOOTPRINTS.deskChair,
		FOOTPRINTS.desk,
		FOOTPRINTS.gameTable
	]) {
		const shade = contact(item.halfX * 3.5, item.halfZ * 3.5, 0.72);
		shade.position.set(item.x, 0.041, item.z);
		shade.rotation.order = 'YXZ';
		shade.rotation.y = item.angle;
		roomRoot.add(shade);
	}
	const sunlight = new Mesh(
		plane,
		own(
			new MeshBasicMaterial({
				map: pattern,
				transparent: true,
				depthWrite: false,
				blending: AdditiveBlending
			})
		)
	);
	sunlight.scale.set(WINDOW.width * 1.72, WINDOW.height * 1.95, 1);
	sunlight.rotation.x = -Math.PI / 2;
	sunlight.position.set(WINDOW.x + 0.95, 0.049, -1.17);
	roomRoot.add(sunlight);
	// A softer, oblique patch of window light on the wall opposite the window.
	const wallLight = new Mesh(plane, own(sunlight.material.clone()));
	wallLight.layers.set(INTERIOR_LAYER);
	wallLight.position.set(WINDOW.x + 1.6, 1.35, ROOM.maxZ - 0.004);
	wallLight.scale.set(3.1, 2.25, 1);
	wallLight.rotation.y = Math.PI;
	roomRoot.add(wallLight);

	const unit = keep(new BoxGeometry(1, 1, 1));
	const displayMaterial = own(new MeshBasicMaterial({ color: '#acc4a2' }));
	// The laptop's screen, in the same frames as build.ts: desk, laptop, then lid.
	const display = new Mesh(unit, displayMaterial);
	const desk = new Group();
	const deskPlacement = new Group();
	deskPlacement.position.set(DESK.x, 0, DESK.z);
	deskPlacement.add(desk);
	desk.rotation.y = DESK.angle;
	const lid = new Group();
	lid.position.set(LAPTOP.x, DESK.height + LAPTOP.base, LAPTOP.z - LAPTOP.depth / 2);
	lid.rotation.x = -LAPTOP.tilt;
	display.position.set(0, LAPTOP.lid / 2, 0.0025);
	display.scale.set(LAPTOP.width - 0.05, LAPTOP.lid - 0.06, 0.002);
	lid.add(display);
	desk.add(lid);
	roomRoot.add(deskPlacement);
	// The directory on the lid echoes the selection in the accessible project browser.
	const desktop = document.createElement('canvas');
	desktop.width = 384;
	desktop.height = 218;
	const desktopMap = new CanvasTexture(desktop);
	desktopMap.colorSpace = SRGBColorSpace;
	textures.push(desktopMap);
	const projectScreen = new Mesh(plane, own(new MeshBasicMaterial({ map: desktopMap })));
	projectScreen.scale.set(0.456, 0.265, 1);
	projectScreen.position.set(0, LAPTOP.lid / 2, 0.006);
	projectScreen.visible = false;
	lid.add(projectScreen);
	function setProject(name: string) {
		const ctx = desktop.getContext('2d');
		if (!ctx) return;
		ctx.fillStyle = '#183329';
		ctx.fillRect(0, 0, 384, 218);
		ctx.fillStyle = '#f8d89a';
		ctx.font = 'bold 37px sans-serif';
		ctx.fillText(name, 22, 69, 342);
		ctx.fillStyle = '#bdd8c4';
		for (const [i, width] of [320, 260, 290].entries()) ctx.fillRect(24, 95 + i * 21, width, 8);
		desktopMap.needsUpdate = true;
		projectScreen.visible = true;
		requestFrame();
	}
	const cursor = new Mesh(plane, own(new MeshBasicMaterial({ color: '#fffbdc' })));
	cursor.position.set(-0.196, 0.074, 0.007);
	cursor.scale.set(0.006, 0.025, 1);
	lid.add(cursor);
	// Keep the bulb luminous when the room darkens. The broad beam covers both pages.
	const bulb = new Mesh(
		keep(new SphereGeometry(0.045, 10, 6)),
		own(new MeshBasicMaterial({ color: '#fff1bf' }))
	);
	bulb.position.copy(DESK_LAMP.bulb);
	const glow = lampGlow();
	textures.push(glow);
	const halo = new Sprite(
		own(new SpriteMaterial({ map: glow, blending: AdditiveBlending, depthWrite: false }))
	);
	halo.scale.setScalar(0.37);
	bulb.add(halo);
	const lamp = new SpotLight('#ffd08c', 0, 0.95, Math.PI / 3, 0.59);
	lamp.position.copy(DESK_LAMP.bulb);
	lamp.target.position.copy(DESK_LAMP.pages);
	desk.add(bulb, lamp, lamp.target);
	const windowLight = new PointLight('#fff1d6', 0, 5);
	windowLight.position.set(WINDOW.x, WINDOW.y, -2.16);
	roomRoot.add(windowLight);
	const shelfLight = new PointLight('#ffce8d', 0, 2.4);
	shelfLight.position.set(SHELF.x, SHELF.boards[3] + 0.4, SHELF.z + 0.64);
	roomRoot.add(shelfLight);

	// Bengaluru through the window: sky colour and city lights follow local time there.
	// Match the static window art so the sky cannot cover the skyline.
	const windowPlacement = new Group();
	windowPlacement.position.z = -3;
	roomRoot.add(windowPlacement);
	const skyMaterial = own(new MeshBasicMaterial({ vertexColors: true }));
	const skyGeometry = keep(new PlaneGeometry());
	const skyColours = new Float32BufferAttribute(new Float32Array(12), 3);
	skyGeometry.setAttribute('color', skyColours);
	const skyPane = new Mesh(skyGeometry, skyMaterial);
	skyPane.position.set(WINDOW.x, WINDOW.y, 0.055);
	skyPane.scale.set(WINDOW.width, WINDOW.height, 0.01);
	windowPlacement.add(skyPane);
	const fireworkTexture = diwaliFireworksTexture();
	textures.push(fireworkTexture.map);
	const fireworks = new Mesh(
		plane,
		own(new MeshBasicMaterial({ map: fireworkTexture.map, transparent: true, depthWrite: false }))
	);
	// Behind the buildings and glass, just in front of the sky plane. Never
	// extends past the window aperture into the room or over the mullions.
	fireworks.position.set(WINDOW.x, WINDOW.y, 0.057);
	fireworks.scale.set(WINDOW.width, WINDOW.height, 1);
	fireworks.visible = activeHoliday === 'diwali';
	windowPlacement.add(fireworks);
	const lightsBatch = new Batch();
	buildCityLights(lightsBatch);
	const cityLightsMaterial = own(new MeshBasicMaterial({ vertexColors: true }));
	const cityLights = new Mesh(keep(lightsBatch.build()), cityLightsMaterial);
	cityLights.position.z = 3;
	windowPlacement.add(cityLights);
	const fabric = new Batch('surfaces');
	buildCurtains(fabric);
	const curtains = new Mesh(keep(fabric.build()), roomMaterial);
	curtains.position.set(WINDOW.x, 2.73, -2.83);
	roomRoot.add(curtains);

	const rainMap = rainTexture();
	textures.push(rainMap);
	const rain = new Mesh(
		plane,
		own(new MeshBasicMaterial({ map: rainMap, transparent: true, depthWrite: false }))
	);
	rain.scale.set(WINDOW.width, WINDOW.height, 1);
	rain.position.set(WINDOW.x, WINDOW.y, -2.918);
	rain.visible = false;
	roomRoot.add(rain);
	const pinMaterial = own(new MeshBasicMaterial());
	const pin = new Mesh(plane, pinMaterial);
	pin.scale.set(0.67, 0.5, 1);
	pin.position.set(-3.389, 1.86, 0.56);
	pin.rotation.set(-0.08, Math.PI / 2, 0);
	pin.visible = false;
	roomRoot.add(pin);
	let printVersion = 0;
	function setPin(src: string) {
		const version = ++printVersion;
		pin.visible = false;
		pinMaterial.map?.dispose();
		pinMaterial.map = null;
		requestFrame();
		if (!src) return;
		const image = new Image();
		image.onload = () => {
			if (disposed || version !== printVersion) return;
			const map = new CanvasTexture(mountPrint(image));
			map.colorSpace = SRGBColorSpace;
			pinMaterial.map = map;
			pinMaterial.needsUpdate = true;
			pin.visible = true;
			requestFrame();
		};
		image.src = src;
	}
	let lastHour = -1;
	let liveRain = false;
	const effectiveHour = () => (debug.lighting ? LIGHTING_HOURS[debug.lighting] : bengaluruHour());
	function applySky() {
		lastHour = effectiveHour();
		rain.visible = debug.weather === null ? liveRain : debug.weather === 'rain';
		const sky = skyAt(lastHour);
		const zenith = new Color(sky.sky);
		const horizon = new Color(sky.lights ? '#cd8474' : '#fff4d5');
		if (sky.phase === 'night') horizon.set('#63769a');
		for (let i = 0; i < 4; i++) {
			const color = i < 2 ? zenith : horizon;
			skyColours.setXYZ(i, color.r, color.g, color.b);
		}
		skyColours.needsUpdate = true;
		cityLights.visible = Boolean(sky.lights);
		if (sky.lights) cityLightsMaterial.color.set(sky.lights);
		hemisphere.intensity = sky.hemisphere;
		sun.intensity = sky.sun;
		const evening = sky.phase === 'night' || sky.phase === 'dusk';
		const golden = sky.phase === 'golden' || sky.phase === 'dawn';
		hemisphere.color.set(evening ? '#a1b8ed' : '#e6efff');
		sun.color.set(golden ? '#ffce8f' : evening ? '#ffd7a7' : '#ffebcb');
		windowLight.color.set(golden ? '#ffb561' : evening ? '#739bff' : '#fff2d6');
		windowLight.intensity = evening ? 1.45 : golden ? 4.6 : 3.3;
		sunlight.visible = !evening && !rain.visible;
		if (rain.visible) {
			sun.intensity *= 0.6;
			windowLight.intensity *= 0.68;
			skyMaterial.color.set('#b4c5da');
		} else skyMaterial.color.set('#ffffff');
		shelfLight.intensity = evening ? 0.48 : 0.08;
		sunlight.material.color.set(golden ? '#ffbe64' : '#fff6cd');
		sunlight.material.opacity = golden ? 0.27 : 0.175;
		wallLight.visible = sunlight.visible;
		wallLight.material.color.copy(sunlight.material.color);
		wallLight.material.opacity = golden ? 0.18 : 0.09;
		lamp.intensity = evening ? 0.68 : golden || rain.visible ? 0.44 : 0.21;
		halo.material.opacity = evening ? 0.72 : 0.38;
	}
	applySky();

	// Pictures: a batch of textured planes with one small texture, loaded after the
	// room is up. Until it arrives, what sits behind shows instead: plain card faces
	// on the shelf, a plain red flag.
	function pictures(geometry: BufferGeometry, url: string, interior = false) {
		const material = own(
			new MeshLambertMaterial({
				vertexColors: !interior,
				transparent: interior,
				depthWrite: !interior
			})
		);
		const mesh = new Mesh(geometry, material);
		if (interior) mesh.layers.set(INTERIOR_LAYER);
		mesh.visible = false;
		roomRoot.add(mesh);
		new TextureLoader().load(url, (texture) => {
			if (disposed) return texture.dispose();
			texture.colorSpace = SRGBColorSpace;
			texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
			textures.push(texture);
			material.map = texture;
			material.needsUpdate = true;
			mesh.visible = true;
			requestFrame();
		});
	}
	pictures(geometry.faces, SHELF_ATLAS);
	for (const cover of geometry.covers) pictures(cover.geometry, cover.url);
	pictures(geometry.flag, FLAG.texture);
	for (const print of geometry.prints) pictures(print.geometry, printSrc(print.id));

	// Handwritten Easter eggs on the two cutaway walls. The same interior
	// layer is rendered by both the viewfinder and the shutter.
	const wallNote = keep(new PlaneGeometry(2.35, (2.35 * 900) / 1536));
	wallNote.rotateY(Math.PI);
	wallNote.translate((ROOM.minX + ROOM.maxX) / 2, ROOM.wallHeight / 2, ROOM.maxZ - 0.006);
	pictures(wallNote, '/room/wall-note.webp', true);
	const curiosityNote = keep(new PlaneGeometry(2.35, (2.35 * 900) / 1536));
	curiosityNote.rotateY(-Math.PI / 2);
	curiosityNote.translate(ROOM.maxX - 0.006, ROOM.wallHeight / 2, (ROOM.minZ + ROOM.maxZ) / 2);
	pictures(curiosityNote, '/room/wall-note-curiosity.webp', true);

	// The door swings open while its station is focused.
	const door = new Group();
	door.position.set(...DOOR_HINGE);
	const doorBatch = new Batch();
	buildDoorSlab(doorBatch);
	const slab = new Mesh(keep(doorBatch.build()), litMaterial);
	slab.receiveShadow = true;
	door.add(slab);
	roomRoot.add(door);
	// Only pixels visible through the actual doorway may show the hallway.
	// Closed-door frames skip both extra passes.
	const apertureMaterial = own(
		new MeshBasicMaterial({
			colorWrite: false,
			depthWrite: false,
			stencilWrite: true,
			stencilRef: 1,
			stencilFunc: AlwaysStencilFunc,
			stencilFail: KeepStencilOp,
			stencilZFail: KeepStencilOp,
			stencilZPass: ReplaceStencilOp
		})
	);
	const aperture = new Mesh(
		keep(new PlaneGeometry(DOORWAY.width, DOORWAY.height)),
		apertureMaterial
	);
	aperture.position.set(-3.58, DOORWAY.height / 2, DOORWAY.z);
	aperture.rotation.y = Math.PI / 2;
	aperture.renderOrder = 1;
	const hall = new Batch();
	buildHallway(hall);
	const hallwayMaterial = own(litMaterial.clone());
	hallwayMaterial.stencilWrite = true;
	hallwayMaterial.stencilRef = 1;
	hallwayMaterial.stencilFunc = EqualStencilFunc;
	hallwayMaterial.stencilWriteMask = 0;
	const hallway = new Mesh(keep(hall.build()), hallwayMaterial);
	hallway.renderOrder = 2;
	roomRoot.add(aperture, hallway);

	// The gramophone's record and tonearm, in its frame: while the music plays the
	// arm swings onto the record and the record turns (it stays still with less
	// motion); otherwise the arm is on its rest.
	const gramophone = new Group();
	const recordPlacement = new Group();
	recordPlacement.position.set(SIDE_TABLE.x, SIDE_TABLE.y, SIDE_TABLE.z);
	recordPlacement.add(gramophone);
	gramophone.rotation.y = GRAMOPHONE.angle;
	const recordBatch = new Batch();
	buildRecord(recordBatch);
	const record = new Mesh(keep(recordBatch.build()), litMaterial);
	record.position.set(GRAMOPHONE.record.x, GRAMOPHONE.record.y, GRAMOPHONE.record.z);
	const armBatch = new Batch();
	buildTonearm(armBatch);
	const arm = new Mesh(keep(armBatch.build()), litMaterial);
	arm.position.set(GRAMOPHONE.arm.x, GRAMOPHONE.arm.y, GRAMOPHONE.arm.z);
	arm.rotation.y = GRAMOPHONE.arm.rest;
	gramophone.add(record, arm);
	roomRoot.add(recordPlacement);
	let playing = false;

	// The limbs share one geometry per pair and swing in opposite directions.
	const character = new Group();
	const characterPlacement = new Group();
	characterPlacement.add(character);
	roomRoot.add(characterPlacement);
	const bodyBatch = new Batch();
	const headBatch = new Batch();
	buildCharacterBody(bodyBatch, headBatch);
	const head = new Mesh(keep(headBatch.build().translate(0, -0.74, 0)), litMaterial);
	head.position.y = 0.74;
	head.receiveShadow = true;
	const body = new Mesh(keep(bodyBatch.build()), litMaterial);
	body.add(head);
	character.add(body);
	const footShadow = contact(1.18, 0.84, 0.78);
	footShadow.position.set(0, RUG.top + 0.006, 0);
	footShadow.layers.set(OVERVIEW_ONLY_LAYER);
	characterPlacement.add(footShadow);
	const sleeveBatch = new Batch();
	buildArm(sleeveBatch);
	const sleeveGeometry = keep(sleeveBatch.build());
	const arms = [-0.29, 0.29].map((x) => {
		const limb = new Mesh(sleeveGeometry, litMaterial);
		limb.position.set(x, 0.675, 0);
		body.add(limb);
		return limb;
	});
	const legGeometry = (() => {
		const legBatch = new Batch();
		buildLeg(legBatch);
		return keep(legBatch.build());
	})();
	const legs = [-0.115, 0.115].map((x) => {
		const leg = new Mesh(legGeometry, litMaterial);
		leg.position.set(x, 0.37, 0);
		body.add(leg);
		return leg;
	});
	for (const part of [body, ...legs, ...arms]) part.receiveShadow = true;
	const disc = keep(new CircleGeometry(1, 24));
	const targetMarker = new Mesh(disc, own(new MeshBasicMaterial({ color: '#f1d8a7' })));
	targetMarker.rotation.x = -Math.PI / 2;
	targetMarker.scale.set(0.12, 0.12, 1);
	targetMarker.visible = false;
	roomRoot.add(targetMarker);
	const nearRing = new Mesh(
		keep(new RingGeometry(0.34, 0.42, 32)),
		own(new MeshBasicMaterial({ color: '#f6e2b5' }))
	);
	nearRing.rotation.x = -Math.PI / 2;
	nearRing.visible = false;
	roomRoot.add(nearRing);

	// The character's reflection in the mirror: a second camera looks along the
	// reflected view direction and renders only the character (layer 1) into a
	// small texture, laid over the glass. The rest of the room isn't reflected.
	// Put all avatar meshes exclusively on this layer, not the shared room layer.
	character.traverse((object) => object.layers.set(CHARACTER_LAYER));
	for (const light of [hemisphere, sun]) light.layers.enable(CHARACTER_LAYER);
	const { glass } = MIRROR;
	const mirror = new Group();
	const mirrorPlacement = new Group();
	mirrorPlacement.position.set(MIRROR.x, 0, MIRROR.z);
	mirrorPlacement.add(mirror);
	mirror.rotation.set(0, MIRROR.angle, MIRROR.lean);
	// Sized to the glass below.
	const reflectionTarget = new WebGLRenderTarget(1, 1, { samples: 4 });
	// The texture is cleared to transparent, so its colours are premultiplied: blend
	// them as such. The reflection is a little cooler and lets some glass through.
	const reflectionMaterial = own(
		new ShaderMaterial({
			uniforms: { map: { value: reflectionTarget.texture } },
			vertexShader: /* glsl */ `
				varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
				}`,
			fragmentShader: /* glsl */ `
				uniform sampler2D map;
				varying vec2 vUv;
				void main() {
					vec4 colour = texture2D(map, vUv) * 0.82;
					gl_FragColor = vec4(colour.rgb * vec3(0.92, 1.0, 0.98), colour.a);
					#include <colorspace_fragment>
				}`,
			transparent: true,
			depthWrite: false,
			blending: CustomBlending,
			blendSrc: OneFactor,
			blendDst: OneMinusSrcAlphaFactor
		})
	);
	const pane = keep(new PlaneGeometry(glass.width, glass.height));
	const reflection = new Mesh(pane, reflectionMaterial);
	// Just in front of the glass and behind its glare streaks; the plane faces its
	// own +z, the mirror faces out along its +x.
	reflection.position.set(glass.front + 0.0005, glass.y, 0);
	reflection.rotation.y = Math.PI / 2;
	reflection.visible = false;
	mirror.add(reflection);
	roomRoot.add(mirrorPlacement);
	mirror.updateMatrixWorld(true);
	const normal = new Vector3(1, 0, 0).transformDirection(mirror.matrixWorld);
	const glassCentre = reflection.getWorldPosition(new Vector3());
	const mirrorCamera = new OrthographicCamera();
	mirrorCamera.layers.set(CHARACTER_LAYER);
	mirrorCamera.up.set(0, 1, 0).transformDirection(mirror.matrixWorld);
	// Frame the glass exactly: its corners as the mirror camera sees them give the
	// frustum, and where each corner falls in it is that corner's texture coordinate.
	const corners = pane.getAttribute('position');
	const uv = pane.getAttribute('uv');
	const REFLECTION_HEIGHT = 512;
	function frameMirror(offset: Vec3) {
		roomRoot.updateMatrixWorld(true);
		normal.set(1, 0, 0).transformDirection(mirror.matrixWorld);
		reflection.getWorldPosition(glassCentre);
		const looking = new Vector3(...offset).negate().normalize();
		looking.addScaledVector(normal, -2 * looking.dot(normal));
		mirrorCamera.position.copy(glassCentre).addScaledVector(looking, -4);
		mirrorCamera.lookAt(glassCentre);
		mirrorCamera.updateMatrixWorld();
		const seen = Array.from({ length: corners.count }, (_, i) =>
			new Vector3()
				.fromBufferAttribute(corners, i)
				.applyMatrix4(reflection.matrixWorld)
				.applyMatrix4(mirrorCamera.matrixWorldInverse)
		);
		mirrorCamera.left = Math.min(...seen.map((v) => v.x));
		mirrorCamera.right = Math.max(...seen.map((v) => v.x));
		mirrorCamera.bottom = Math.min(...seen.map((v) => v.y));
		mirrorCamera.top = Math.max(...seen.map((v) => v.y));
		mirrorCamera.near = 0.1;
		mirrorCamera.far = 10;
		mirrorCamera.updateProjectionMatrix();
		const across = mirrorCamera.right - mirrorCamera.left;
		const tall = mirrorCamera.top - mirrorCamera.bottom;
		seen.forEach((v, i) =>
			uv.setXY(i, (v.x - mirrorCamera.left) / across, (v.y - mirrorCamera.bottom) / tall)
		);
		uv.needsUpdate = true;
		reflectionTarget.setSize(Math.round((REFLECTION_HEIGHT * across) / tall), REFLECTION_HEIGHT);
	}
	frameMirror(CAMERA_OFFSET);
	// Skip the extra pass unless some of the character could show in the glass.
	const probe = new Vector3();
	function inMirror() {
		character.getWorldPosition(probe);
		probe.y += 0.6;
		probe.applyMatrix4(mirrorCamera.matrixWorldInverse);
		const reach = 0.75;
		return (
			probe.x > mirrorCamera.left - reach &&
			probe.x < mirrorCamera.right + reach &&
			probe.y > mirrorCamera.bottom - reach &&
			probe.y < mirrorCamera.top + reach
		);
	}

	// Hitboxes are never rendered; they only answer raycasts.
	const hitMaterial = own(new MeshBasicMaterial());
	const hitbox = (center: Vec3, size: Vec3) => {
		const mesh = new Mesh(unit, hitMaterial);
		mesh.position.set(...center);
		mesh.scale.set(...size);
		mesh.updateMatrixWorld();
		return mesh;
	};
	const active = STATIONS.filter((station) => options.stations.includes(station.id));
	const stationHits = [...active]
		.sort((a, b) => b.priority - a.priority)
		.map((station) => ({ station, mesh: hitbox(station.hit.center, station.hit.size) }));
	const shelfHits = (['books', 'games'] as const).map((row) => {
		const { center, size } = shelfRowHit(row);
		return { row, mesh: hitbox(center, size) };
	});
	const printHits = options.stations.includes('camera')
		? WALL_PRINTS.map(({ id, center, size }) => ({ id, mesh: hitbox(center, size) }))
		: [];
	const curiosityHits = CURIOSITIES.map((item) => ({
		item,
		mesh: hitbox(item.hit.center, item.hit.size)
	}));

	const raycaster = new Raycaster();
	const floorPlane = new Plane(new Vector3(0, 1, 0), 0);
	const keys = new Set<string>();
	let stick = { x: 0, y: 0 };
	const movementKeys = new Set([
		'w',
		'a',
		's',
		'd',
		'arrowup',
		'arrowleft',
		'arrowdown',
		'arrowright'
	]);
	// Click-to-walk waypoints around the furniture; the last one is the destination.
	let path: Point[] = [];
	// What happens at the end of the walk: open a station, or use a little thing.
	let onArrival: (() => void) | null = null;
	// The beat between looking at the bed and turning away from it.
	let turning = 0;
	let reducedMotion = options.reducedMotion;
	let lowQuality = options.lowQuality;
	// Screen space covered by overlaid UI (CSS px); the room is framed in what's left.
	let insets = { top: 0, bottom: 0, units: 9.4 };
	let panelBounds: PanelBounds | null = null;
	let cameraOffset = CAMERA_OFFSET;
	let paused = false;
	let following = false;
	let autoFollow = true;
	let finder: ReturnType<typeof viewfinder> | undefined;
	let glanceStart = -Infinity;
	let awake = true;
	const idleTimer = window.setInterval(() => {
		if (disposed || document.hidden || !awake) return;
		if (refreshHolidayMovement()) requestFrame();
		if (skyAt(lastHour).phase !== skyAt(effectiveHour()).phase) {
			applySky();
			requestFrame();
		}
		if (
			!paused &&
			!reducedMotion &&
			!lowQuality &&
			!path.length &&
			!keys.size &&
			!stick.x &&
			!stick.y
		) {
			glanceStart = performance.now();
			requestFrame();
		}
	}, 18000);
	const blinkTimer = window.setInterval(() => {
		if (
			!document.hidden &&
			awake &&
			!reducedMotion &&
			!lowQuality &&
			(near?.id === 'desk' || near?.id === 'notebook')
		) {
			cursor.visible = !cursor.visible;
			requestFrame();
		}
	}, 700);
	function wake() {
		awake = true;
		refreshHolidayMovement();
		applySky();
		requestFrame();
	}
	function sleep() {
		awake = false;
		glanceStart = -Infinity;
	}
	window.addEventListener('focus', wake);
	window.addEventListener('blur', sleep);
	let disposed = false;
	let frame = 0;
	let lastTime = 0;
	let frames = 0;
	let stalled = 0;
	let stride = 0;
	let near: StationLayout | undefined;
	let nearCuriosity: CuriosityLayout | undefined;
	const walkUps = CURIOSITIES.filter(
		(item): item is CuriosityLayout & { approach: Point; beside: Footprint } =>
			Boolean(item.approach && item.beside)
	);
	let focused: StationLayout | null = null;
	// What the camera is pushed in on: an open station, or the bed while its poem is open.
	let framed: { focus: Vec3; door: number } | null = null;
	// The station whose seat the character is sitting in, if any.
	let seated: StationLayout | null = null;
	let pointerStart: { x: number; y: number; id: number } | null = null;
	let tap: PointerEvent | null = null;

	// Camera framing tween: target point and zoom.
	const view = {
		target: new Vector3(...CAMERA_TARGET),
		zoom: 1,
		door: 0
	};
	let tween: { from: typeof view; to: typeof view; start: number } | null = null;

	const position = (): Point => ({
		x: characterPlacement.position.x,
		z: characterPlacement.position.z
	});

	function refreshHolidayMovement() {
		if (!refreshHoliday()) return false;
		pose();
		if (activeHoliday === 'christmas' && !seated) {
			const here = position();
			const safe = clampPoint(here, movementObstacles());
			if (here.x !== safe.x || here.z !== safe.z) setPosition(safe);
			if (path.length) {
				const target = clampPoint(path[path.length - 1], movementObstacles());
				path = route(safe, target, movementObstacles());
				targetMarker.position.set(target.x, 0.063, target.z);
				stalled = 0;
			}
		}
		return true;
	}
	function report() {
		options.onState({
			...position(),
			holiday: activeHoliday,
			sky: skyAt(lastHour).phase,
			rain: rain.visible,
			following,
			// Follow ends before the camera finishes pulling back to the overview.
			zoomed: following || view.zoom > 1,
			moving: Boolean(path.length || keys.size || stick.x || stick.y),
			near: near?.id ?? null,
			nearCuriosity: nearCuriosity?.id ?? null,
			focused: focused?.id ?? null,
			frames,
			calls: renderer.info.render.calls,
			triangles: renderer.info.render.triangles,
			dpr: renderer.getPixelRatio()
		});
	}
	function requestFrame() {
		if (disposed || document.hidden || frame) return;
		frame = requestAnimationFrame(draw);
	}
	function stopMovement() {
		window.clearTimeout(turning);
		keys.clear();
		stick = { x: 0, y: 0 };
		path = [];
		onArrival = null;
		stalled = 0;
		targetMarker.visible = false;
		pose();
	}
	// Sitting: legs straight out in front, like a minifigure. Standing: legs down.
	function pose(swing = 0) {
		const { x, z } = position();
		const onRug =
			!seated &&
			rug.visible &&
			Math.abs(x - RUG.x) < RUG.width / 2 &&
			Math.abs(z - RUG.z) < RUG.depth / 2;
		body.position.y = (onRug ? RUG.top - 0.005 : 0) + Math.abs(swing) * 0.025;
		footShadow.position.y = onRug ? RUG.top + 0.006 : 0.012;
		legs.forEach((leg, i) => {
			const step = i === 0 ? swing : -swing;
			leg.rotation.x = seated ? -Math.PI / 2 : 0.4 * step;
			arms[i].rotation.x = seated ? -0.55 : -0.32 * step;
		});
	}
	function sit(station: StationLayout) {
		const seat = station.seat;
		if (!seat) return;
		seated = station;
		characterPlacement.position.set(seat.x, seat.lift, seat.z);
		character.rotation.y = seat.facing;
		pose();
	}
	// Back on the floor at the station's approach point, facing where it sat.
	function standUp() {
		if (!seated) return;
		const { approach } = seated;
		seated = null;
		characterPlacement.position.set(approach.x, 0, approach.z);
		pose();
	}
	function setPosition(point: Point) {
		const dx = point.x - characterPlacement.position.x;
		const dz = point.z - characterPlacement.position.z;
		if (Math.hypot(dx, dz) > 0.001) character.rotation.y = Math.atan2(dx, dz);
		characterPlacement.position.set(point.x, 0, point.z);
	}
	function face(point: Vec3) {
		character.rotation.y = Math.atan2(
			point[0] - characterPlacement.position.x,
			point[2] - characterPlacement.position.z
		);
	}
	function applyView() {
		camera.position.set(
			view.target.x + cameraOffset[0],
			view.target.y + cameraOffset[1],
			view.target.z + cameraOffset[2]
		);
		camera.lookAt(view.target);
		camera.zoom = view.zoom;
		camera.updateProjectionMatrix();
		door.rotation.y = view.door;
		aperture.visible = hallway.visible = view.door > 0.001;
	}
	function framing(at: typeof framed) {
		if (!at)
			return {
				target: new Vector3(...CAMERA_TARGET),
				zoom: 1,
				door: 0
			};
		const area = focusViewport(canvas.clientWidth, canvas.clientHeight, insets.top, panelBounds);
		if (!area.usable) return { target: view.target.clone(), zoom: view.zoom, door: at.door };
		const mobile = canvas.clientWidth <= 820;
		let focus = at.focus;
		let zoom = mobile ? 2.1 : FOCUS_ZOOM;
		// Fit a subject of the given width and height in the space outside the reader.
		const fit = (width: number, height: number, limit: number) =>
			Math.min(
				limit,
				(area.height * (camera.top - camera.bottom)) / canvas.clientHeight / height,
				(area.width * (camera.right - camera.left)) / canvas.clientWidth / width
			);
		if (focused?.id === 'window') zoom = fit(2.4, 2.05, 2.6);
		if (focused?.id === 'shelf') zoom = fit(2.5, 3.2, 2.55);
		if (focused?.id === 'camera') zoom = fit(2.25, 1.95, 3.3);
		if (mobile && (focused?.id === 'desk' || focused?.id === 'notebook'))
			zoom = fit(2.6, 1.95, 2.1);
		if (mobile && focused?.id === 'mirror') zoom = fit(2.1, 2.3, 2.1);
		if (mobile && seated?.id === 'corkboard' && seated.seat) {
			// The board is above the sofa. Frame the sitter and cushion together on phones.
			const { x, lift, z } = seated.seat;
			focus = [x, lift + 0.79, z];
			zoom = fit(2.65, 2.18, 3.6);
		}
		const width = (camera.right - camera.left) / zoom;
		const height = (camera.top - camera.bottom) / zoom;
		camera.updateMatrixWorld();
		const rightAxis = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
		const upAxis = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
		const localX = (camera.left + camera.right) / 2 + (area.x / canvas.clientWidth - 0.5) * width;
		const localY = (camera.top + camera.bottom) / 2 + (0.5 - area.y / canvas.clientHeight) * height;
		const target = new Vector3(...focus)
			.addScaledVector(rightAxis, -localX)
			.addScaledVector(upAxis, -localY);
		return { target, zoom, door: at.door };
	}
	function overview() {
		following = false;
		autoFollow = false;
		if (!framed) frameTo(null);
	}
	function frameTo(at: typeof framed) {
		following = false;
		framed = at;
		const to = framing(at);
		if (reducedMotion) {
			tween = null;
			view.target.copy(to.target);
			view.zoom = to.zoom;
			view.door = to.door;
			applyView();
		} else {
			tween = {
				from: { target: view.target.clone(), zoom: view.zoom, door: view.door },
				to,
				start: performance.now()
			};
		}
		requestFrame();
	}
	function inspect(station: StationLayout, row?: ShelfRow) {
		stopMovement();
		standUp();
		if (station.seat) sit(station);
		else face(station.focus);
		focused = station;
		frameTo({ focus: station.focus, door: station.id === 'door' ? DOOR_OPEN : 0 });
		options.onInspect(station.id, row);
	}
	function advance(direction: Point, directMoving: boolean, delta: number) {
		if (directMoving) {
			setPosition(
				clampPoint(
					{
						x: characterPlacement.position.x + direction.x * SPEED * delta,
						z: characterPlacement.position.z + direction.z * SPEED * delta
					},
					movementObstacles()
				)
			);
		} else if (path.length) {
			const next = path[0];
			const before = Math.hypot(
				characterPlacement.position.x - next.x,
				characterPlacement.position.z - next.z
			);
			setPosition(clampPoint(stepToward(position(), next, delta), movementObstacles()));
			const after = Math.hypot(
				characterPlacement.position.x - next.x,
				characterPlacement.position.z - next.z
			);
			// If something still deflects the walk, give up gracefully instead of jittering.
			stalled = before - after < SPEED * delta * 0.25 ? stalled + 1 : 0;
			if (after < 0.001 && path.length > 1) {
				path.shift();
				stalled = 0;
			} else if (after < 0.001 || stalled > 8) {
				const arrive = onArrival;
				stopMovement();
				arrive?.();
			}
		}
	}
	function draw(time: number) {
		frame = 0;
		if (disposed || document.hidden) return;
		const armTo = playing ? GRAMOPHONE.arm.play : GRAMOPHONE.arm.rest;
		const spinning = playing && !reducedMotion;
		// While nothing moves but the record, half the frame rate is plenty.
		const onlySpinning =
			(spinning ||
				((rain.visible || activeHoliday === 'diwali') && !reducedMotion && !lowQuality && awake)) &&
			!keys.size &&
			!stick.x &&
			!stick.y &&
			!path.length &&
			!tween &&
			arm.rotation.y === armTo;
		if (onlySpinning && lastTime && time - lastTime < 30) {
			requestFrame();
			return;
		}
		const elapsed = lastTime ? (time - lastTime) / 1000 : 1 / 60;
		const delta = Math.min(elapsed, 0.05);
		lastTime = time;
		const direction = keys.size
			? keyboardDirection(keys, cameraOffset)
			: screenDirection(stick.x, stick.y, cameraOffset);
		const directMoving = !paused && (direction.x !== 0 || direction.z !== 0);
		const from = position();
		if (!paused && (path.length || directMoving)) {
			walkFrame(elapsed, (dt) => advance(direction, directMoving, dt));
		}
		const moving = directMoving || path.length > 0;
		// Drive the gait by distance so the character stops stepping against
		// furniture and takes smaller steps with a gentle joystick movement.
		const distance = Math.hypot(
			from.x - characterPlacement.position.x,
			from.z - characterPlacement.position.z
		);
		stride = moving && !reducedMotion ? stride + distance * 3.4 : 0;
		pose(distance > 0.0001 ? Math.sin(stride) : 0);

		const inReach = focused ? { station: focused } : reach(position(), active, walkUps);
		const nowNear = inReach.station;
		nearCuriosity = inReach.thing;
		const ringAt = (nowNear ?? nearCuriosity)?.approach;
		if (ringAt) nearRing.position.set(ringAt.x, 0.066, ringAt.z);
		if (nowNear !== near) {
			near = nowNear;
			// The monitor wakes when the character is at the desk.
			displayMaterial.color.set(
				near?.id === 'desk' || near?.id === 'notebook' ? '#d6e6ae' : '#acc4a2'
			);
		}
		nearRing.visible = Boolean(ringAt) && !focused;

		let animating = false;
		const quiet = reducedMotion || lowQuality || !awake;
		if (quiet || moving || paused) glanceStart = -Infinity;
		const phase = (time - glanceStart) / 2400;
		const glancing = phase >= 0 && phase < 1;
		head.rotation.y = glancing
			? 0.38 * Math.sin(phase * 2 * Math.PI) * Math.sin(phase * Math.PI)
			: 0;
		const shower = rain.visible && !quiet;
		fireworks.visible = activeHoliday === 'diwali';
		const fireworkAnimating = fireworks.visible && !quiet;
		if (fireworks.visible) {
			const phase = skyAt(lastHour).phase;
			fireworkTexture.draw(time, phase === 'dusk' || phase === 'night', fireworkAnimating);
		}
		const breeze = glancing || shower || (!quiet && moving);
		curtains.rotation.z = breeze
			? Math.sin(time / 560) * 0.026 * (glancing ? Math.sin(phase * Math.PI) : 1)
			: 0;
		if (shower) rainMap.offset.y = (time / 970) % 1;
		if (quiet || !(near?.id === 'desk' || near?.id === 'notebook')) cursor.visible = true;
		animating = glancing || shower || fireworkAnimating;
		const portrait = canvas.clientWidth <= 820 && canvas.clientHeight > canvas.clientWidth;
		if (following && (!portrait || (quiet && awake))) overview();
		if (!framed && !tween && portrait && !quiet && !paused && autoFollow && moving && !onArrival)
			following = true;
		if (following && !framed && !tween && !paused) {
			const p = position();
			const target = new Vector3(p.x * 0.65, 0.96, p.z * 0.65);
			const fraction = 1 - Math.exp(-delta * 7);
			view.target.lerp(target, fraction);
			view.zoom += (1.46 - view.zoom) * fraction;
			if (view.target.distanceToSquared(target) < 0.00001 && Math.abs(1.46 - view.zoom) < 0.001) {
				view.target.copy(target);
				view.zoom = 1.46;
			} else animating = true;
			applyView();
		}
		if (spinning) record.rotation.y = (record.rotation.y - SPIN * delta) % (Math.PI * 2);
		if (arm.rotation.y !== armTo) {
			const swing = armTo - arm.rotation.y;
			const step = reducedMotion ? Math.abs(swing) : SWING * delta;
			arm.rotation.y = Math.abs(swing) <= step ? armTo : arm.rotation.y + Math.sign(swing) * step;
			animating ||= arm.rotation.y !== armTo;
		}
		if (tween) {
			const t = Math.min(1, (performance.now() - tween.start) / TWEEN_MS);
			const k = ease(t);
			view.zoom = tween.from.zoom + (tween.to.zoom - tween.from.zoom) * k;
			// Orthographic screen coordinates scale with zoom. Weight the pan by the
			// same scale so the kit doesn't move outwards before sliding into place.
			view.target.lerpVectors(tween.from.target, tween.to.target, (k * tween.to.zoom) / view.zoom);
			view.door = tween.from.door + (tween.to.door - tween.from.door) * k;
			applyView();
			if (t >= 1) tween = null;
			else animating = true;
		}
		try {
			reflection.visible = inMirror();
			if (reflection.visible) {
				renderer.setRenderTarget(reflectionTarget);
				renderer.render(scene, mirrorCamera);
				renderer.setRenderTarget(null);
			}
			// Cache the static furniture pass. Only the main camera sees the room,
			// so never let the mirror camera initialise the shadow map.
			footShadow.visible = !seated;
			renderer.shadowMap.needsUpdate = !lowQuality && !sun.shadow.map;
			renderer.render(scene, camera);
		} catch {
			stopMovement();
			options.onError();
			return;
		}
		frames++;
		report();
		if (moving || animating || spinning) requestFrame();
		else lastTime = 0;
	}
	function moveTo(point: Point, arrive: (() => void) | null = null) {
		if (paused || disposed) return;
		standUp();
		window.clearTimeout(turning);
		keys.clear();
		stick = { x: 0, y: 0 };
		const target = clampPoint(point, movementObstacles());
		path = route(position(), target, movementObstacles());
		onArrival = arrive;
		stalled = 0;
		targetMarker.position.set(target.x, 0.063, target.z);
		targetMarker.visible = !reducedMotion && !arrive;
		if (reducedMotion) {
			setPosition(target);
			path = [];
			if (arrive) return arrive();
		}
		requestFrame();
	}
	function visit(id: StationId, row?: ShelfRow) {
		const station = active.find((item) => item.id === id);
		if (!station || paused || disposed) return;
		options.onSelect?.(id);
		const here = position();
		if (
			Math.hypot(here.x - station.approach.x, here.z - station.approach.z) <
			(id === 'camera' || id === 'mirror' || id === 'shelf' ? 0.06 : 0.35)
		)
			inspect(station, row);
		else moveTo(station.approach, () => inspect(station, row));
	}
	// Walk up to a little thing (the bed, the gramophone): look at it, then turn as
	// it says (away from the bed), if at all, and use it. Walking off before the turn
	// cancels it.
	function use(item: CuriosityLayout) {
		stopMovement();
		standUp();
		face(item.hit.center);
		requestFrame();
		const turn = () => {
			if (item.facing !== undefined) character.rotation.y = item.facing;
			options.onCuriosity(item.id);
			requestFrame();
		};
		if (reducedMotion || item.facing === undefined) turn();
		else turning = window.setTimeout(turn, 450);
	}
	function walkUp(item: CuriosityLayout) {
		const at = item.approach;
		if (!at || paused || disposed) return;
		const here = position();
		if (Math.hypot(here.x - at.x, here.z - at.z) < 0.35) use(item);
		else moveTo(at, () => use(item));
	}
	function pick(event: PointerEvent): HoverTarget | null {
		const rect = canvas.getBoundingClientRect();
		raycaster.setFromCamera(
			new Vector2(
				((event.clientX - rect.left) / rect.width) * 2 - 1,
				(-(event.clientY - rect.top) / rect.height) * 2 + 1
			),
			camera
		);
		// The visible frame takes precedence over the broader station bounds behind it.
		for (const { id, mesh } of printHits) {
			if (raycaster.intersectObject(mesh).length) return { kind: 'print', id } as const;
		}
		// The nearest little thing wins (the cowl stands behind the DeLorean).
		let curiosity: { id: CuriosityId; distance: number } | null = null;
		for (const { item, mesh } of curiosityHits) {
			const hit = raycaster.intersectObject(mesh)[0];
			if (hit && (!curiosity || hit.distance < curiosity.distance))
				curiosity = { id: item.id, distance: hit.distance };
		}
		if (curiosity) return { kind: 'curiosity', id: curiosity.id } as const;
		// Hits are ordered by priority, then by distance so the nearest object wins.
		let best: { id: StationId; priority: number; distance: number } | null = null;
		for (const { station, mesh } of stationHits) {
			const hit = raycaster.intersectObject(mesh)[0];
			if (!hit) continue;
			if (
				!best ||
				station.priority > best.priority ||
				(station.priority === best.priority && hit.distance < best.distance)
			)
				best = { id: station.id, priority: station.priority, distance: hit.distance };
		}
		if (best?.id === 'shelf') {
			const row = shelfHits.find(({ mesh }) => raycaster.intersectObject(mesh).length)?.row;
			return { kind: 'station', id: best.id, row } as const;
		}
		if (best) return { kind: 'station', id: best.id } as const;
		return null;
	}
	function pointerDown(event: PointerEvent) {
		if (!event.isPrimary || event.button !== 0) return;
		tap = null;
		pointerStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
	}
	function pointerUp(event: PointerEvent) {
		const start = pointerStart;
		pointerStart = null;
		if (
			!start ||
			start.id !== event.pointerId ||
			Math.hypot(start.x - event.clientX, start.y - event.clientY) > 12 ||
			paused
		)
			return;
		tap = event;
	}
	// Keep the precise coordinates of the release, but wait for the browser's
	// click. Opening a panel on pointerup can send that click to a new button.
	function activate() {
		const event = tap;
		tap = null;
		if (!event || paused || disposed) return;
		canvas.focus({ preventScroll: true });
		const picked = pick(event);
		if (picked?.kind === 'print') return options.onPrint(picked.id);
		if (picked?.kind === 'station') return visit(picked.id, picked.row);
		if (picked?.kind === 'curiosity') {
			const item = CURIOSITIES.find((entry) => entry.id === picked.id);
			return item?.approach ? walkUp(item) : options.onCuriosity(picked.id);
		}
		const point = raycaster.ray.intersectPlane(floorPlane, new Vector3());
		if (
			point &&
			point.x >= ROOM.minX &&
			point.x <= ROOM.maxX &&
			point.z >= ROOM.minZ &&
			point.z <= ROOM.maxZ
		)
			moveTo(point);
	}
	let hoverKey = '';
	function pointerMove(event: PointerEvent) {
		if (event.pointerType !== 'mouse' || paused) return;
		const picked = pick(event);
		const key = picked ? `${picked.kind}:${picked.id}` : '';
		canvas.style.cursor = picked ? 'pointer' : '';
		if (key !== hoverKey || picked) options.onHover(picked, event.clientX, event.clientY);
		hoverKey = key;
	}
	function pointerLeave() {
		hoverKey = '';
		canvas.style.cursor = '';
		options.onHover(null, 0, 0);
	}
	function keyDown(event: KeyboardEvent) {
		if (event.altKey || event.ctrlKey || event.metaKey || paused) return;
		const key = event.key.toLowerCase();
		if (movementKeys.has(key)) {
			event.preventDefault();
			standUp();
			stick = { x: 0, y: 0 };
			window.clearTimeout(turning);
			path = [];
			onArrival = null;
			targetMarker.visible = false;
			keys.add(key);
			requestFrame();
		} else if ((key === 'e' || key === 'enter') && (near || nearCuriosity) && !event.repeat) {
			event.preventDefault();
			// Like a click: to the spot first (clear of the door's swing), then open or use it.
			if (near) visit(near.id);
			else if (nearCuriosity) walkUp(nearCuriosity);
		}
	}
	function keyUp(event: KeyboardEvent) {
		if (movementKeys.has(event.key.toLowerCase())) {
			event.preventDefault();
			keys.delete(event.key.toLowerCase());
			requestFrame();
		}
	}
	function blur() {
		stopMovement();
		requestFrame();
	}
	function visibility() {
		cancelAnimationFrame(frame);
		frame = 0;
		lastTime = 0;
		stopMovement();
		if (tween) {
			view.target.copy(tween.to.target);
			view.zoom = tween.to.zoom;
			view.door = tween.to.door;
			tween = null;
			applyView();
		}
		if (!document.hidden) {
			refreshHolidayMovement();
			applySky();
			requestFrame();
		}
	}
	function contextLost(event: Event) {
		event.preventDefault();
		stopMovement();
		options.onError();
	}
	function resize() {
		if (disposed) return;
		const { width, height } = canvas.getBoundingClientRect();
		if (!width || !height) return;
		const offset = width <= 820 && height > width ? PORTRAIT_CAMERA_OFFSET : CAMERA_OFFSET;
		if (cameraOffset !== offset) {
			cameraOffset = offset;
			applyView();
			frameMirror(offset);
		}
		const free = Math.max(height * 0.4, height - insets.top - insets.bottom);
		// Fit the same room width on every screen, including both walls.
		const freeHeight = Math.max(insets.units, 9.8 / (width / free));
		const unitsPerPx = freeHeight / free;
		const viewHeight = unitsPerPx * height;
		const aspect = width / height;
		// Shift the frustum so the room centres in the free area, not the whole canvas.
		const shift = ((insets.top - insets.bottom) / 2) * unitsPerPx;
		camera.left = (-viewHeight * aspect) / 2;
		camera.right = (viewHeight * aspect) / 2;
		camera.top = viewHeight / 2 + shift;
		camera.bottom = -viewHeight / 2 + shift;
		// Keep a focus animation aimed at the space available after resizing.
		if (tween) tween.to = framing(framed);
		else if (framed) {
			const to = framing(framed);
			view.target.copy(to.target);
			view.zoom = to.zoom;
			view.door = to.door;
		}
		applyView();
		// Use the screen's real density on phones. Only very large drawing buffers
		// are capped; a touch screen is not a reason to reduce image quality.
		const pixelRatio = lowQuality
			? 1
			: Math.min(
					window.devicePixelRatio || 1,
					Math.max(1, Math.sqrt(MAX_RENDER_PIXELS / (width * height)))
				);
		renderer.setPixelRatio(pixelRatio);
		renderer.setSize(width, height, false);
		requestFrame();
	}

	setPosition(START);
	character.rotation.y = 0;
	applyView();
	const observer = new ResizeObserver(resize);
	observer.observe(canvas);
	canvas.addEventListener('pointerdown', pointerDown);
	canvas.addEventListener('pointerup', pointerUp);
	canvas.addEventListener('click', activate);
	canvas.addEventListener('pointermove', pointerMove);
	canvas.addEventListener('pointerleave', pointerLeave);
	canvas.addEventListener('keydown', keyDown);
	canvas.addEventListener('keyup', keyUp);
	canvas.addEventListener('blur', blur);
	canvas.addEventListener('webglcontextlost', contextLost);
	document.addEventListener('visibilitychange', visibility);
	window.addEventListener('blur', blur);
	resize();

	// Client coordinates of a world point; used by diagnostics and browser tests.
	function project(point: Vec3) {
		const v = new Vector3(...point).project(camera);
		const rect = canvas.getBoundingClientRect();
		return {
			x: rect.left + ((v.x + 1) / 2) * rect.width,
			y: rect.top + ((1 - v.y) / 2) * rect.height
		};
	}

	return {
		visit,
		setProject,
		setPin,
		overview,
		follow() {
			autoFollow = true;
			following = true;
			requestFrame();
		},
		setDebugOverrides(value: RoomDebugOverrides) {
			if (disposed) return;
			debug = { ...value };
			refreshHolidayMovement();
			applySky();
			requestFrame();
		},
		setRain(value: boolean) {
			liveRain = value;
			applySky();
			requestFrame();
		},
		compose(canvas: HTMLCanvasElement, composition: Composition) {
			if (disposed) throw new Error('Room closed');
			finder ??= viewfinder(renderer, scene, lowQuality);
			// The perspective camera excludes the photographer's geometry, while
			// the mirror's separate texture remains part of the shared room.
			finder.draw(canvas, composition);
		},
		putAway() {
			finder?.dispose();
			finder = undefined;
		},
		get rugVisible() {
			return rug.visible;
		},
		get rugShadowVisible() {
			return surfaceAtlas.rugShadowVisible;
		},
		get rugFloorSample() {
			return surfaceAtlas.rugFloorSample;
		},
		get fireworksVisible() {
			return fireworks.visible;
		},
		get fireworkFrames() {
			return fireworkTexture.frames;
		},
		get shadowPasses() {
			return shadowPasses;
		},
		interact() {
			if (paused || disposed) return;
			if (near) visit(near.id);
			else if (nearCuriosity) walkUp(nearCuriosity);
		},
		setMovement(direction: { x: number; y: number }) {
			if (disposed) return;
			const x = paused || document.hidden || !Number.isFinite(direction.x) ? 0 : direction.x;
			const y = paused || document.hidden || !Number.isFinite(direction.y) ? 0 : direction.y;
			if (x === stick.x && y === stick.y) return;
			if (x || y) {
				standUp();
				window.clearTimeout(turning);
				keys.clear();
				path = [];
				onArrival = null;
				targetMarker.visible = false;
				if (focused) {
					focused = null;
					frameTo(null);
				}
			}
			stick = { x, y };
			requestFrame();
		},
		reveal(id: StationId) {
			const station = active.find((item) => item.id === id);
			if (!station || disposed) return;
			paused = false;
			stopMovement();
			standUp();
			setPosition(clampPoint(station.approach, movementObstacles()));
			inspect(station);
		},
		cancelVisit() {
			stopMovement();
			requestFrame();
		},
		snapshot(): RoomPosition {
			return { ...position(), heading: character.rotation.y };
		},
		restore(saved: RoomPosition) {
			stopMovement();
			standUp();
			setPosition(clampPoint(saved, movementObstacles()));
			character.rotation.y = saved.heading;
			requestFrame();
		},
		setPanel(value: PanelBounds | null) {
			if (JSON.stringify(value) === JSON.stringify(panelBounds)) return;
			panelBounds = value;
			if (framed) frameTo(framed);
		},
		project,
		anchor(id: StationId | CuriosityId) {
			const item = [...STATIONS, ...CURIOSITIES].find((entry) => entry.id === id);
			return item ? project(item.hit.center) : null;
		},
		// Push the camera in on a little thing while something about it is open (the bed's
		// poem), the way it does for a station; `release` returns it.
		look(id: CuriosityId) {
			const item = CURIOSITIES.find((entry) => entry.id === id);
			if (item?.focus) frameTo({ focus: item.focus, door: 0 });
		},
		// Return the camera to the overview after a station closes.
		release() {
			standUp();
			focused = null;
			frameTo(null);
			requestFrame();
		},
		reset() {
			stopMovement();
			standUp();
			focused = null;
			autoFollow = true;
			setPosition(START);
			character.rotation.y = 0;
			frameTo(null);
		},
		setPaused(value: boolean) {
			if (value) stopMovement();
			paused = value;
			requestFrame();
		},
		// The arm drops and the record turns during playback.
		setRecord(value: boolean) {
			playing = value;
			requestFrame();
		},
		setReducedMotion(value: boolean) {
			reducedMotion = value;
			stopMovement();
			requestFrame();
		},
		setLowQuality(value: boolean) {
			lowQuality = value;
			renderer.shadowMap.enabled = !value;
			sun.castShadow = !value;
			resize();
		},
		setInsets(value: { top: number; bottom: number; units: number }) {
			if (
				value.top === insets.top &&
				value.bottom === insets.bottom &&
				value.units === insets.units
			)
				return;
			insets = value;
			resize();
		},
		destroy() {
			stopMovement();
			cancelAnimationFrame(frame);
			frame = 0;
			disposed = true;
			window.clearInterval(idleTimer);
			window.clearInterval(blinkTimer);
			window.removeEventListener('focus', wake);
			window.removeEventListener('blur', sleep);
			finder?.dispose();
			pinMaterial.map?.dispose();
			observer.disconnect();
			canvas.removeEventListener('pointerdown', pointerDown);
			canvas.removeEventListener('pointerup', pointerUp);
			canvas.removeEventListener('click', activate);
			canvas.removeEventListener('pointermove', pointerMove);
			canvas.removeEventListener('pointerleave', pointerLeave);
			canvas.removeEventListener('keydown', keyDown);
			canvas.removeEventListener('keyup', keyUp);
			canvas.removeEventListener('blur', blur);
			canvas.removeEventListener('webglcontextlost', contextLost);
			document.removeEventListener('visibilitychange', visibility);
			window.removeEventListener('blur', blur);
			decoration?.dispose();
			geometries.forEach((value) => value.dispose());
			materials.forEach((value) => value.dispose());
			textures.forEach((value) => value.dispose());
			sun.shadow.dispose();
			reflectionTarget.dispose();
			renderer.dispose();
		}
	};
}

export type RoomController = ReturnType<typeof createRoom>;
