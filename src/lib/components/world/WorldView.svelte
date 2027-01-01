<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { beforeNavigate, goto } from '$app/navigation';
	import { page as route } from '$app/state';
	import { trackEvent } from '#lib/analytics.ts';
	import V3Header from '#lib/components/V3Header.svelte';
	import MusicDock from './MusicDock.svelte';
	import RoomMenu from './RoomMenu.svelte';
	import RoomDebugPanel from './RoomDebugPanel.svelte';
	import {
		DEBUG_KEYWORD,
		debugKeyword,
		initialDebugOverrides,
		defaultDebugOverrides,
		type RoomDebugOverrides
	} from '#lib/world/debug.ts';
	import PhotoGallery from '#lib/components/PhotoGallery.svelte';
	import StationPanel from './StationPanel.svelte';
	import RoomJoystick from './RoomJoystick.svelte';
	import { Visit } from '#lib/world/visit.svelte.ts';
	import { projects } from '#lib/data/projects.ts';
	import { followRain } from '#lib/world/rain.ts';
	import { rainSound } from '#lib/world/sound.ts';
	import Viewfinder from './Viewfinder.svelte';
	import Luggage from './Luggage.svelte';
	import WelcomeDialog from './WelcomeDialog.svelte';
	import { curiosities, panels, page as copy, stationById, stations } from '#lib/data/room.ts';
	import type { Curiosity } from '#lib/data/world.ts';
	import type { CuriosityId, StationId, ShelfRow } from '#lib/world/layout.ts';
	import { readJourney, rememberJourney, stationId, type RoomJourney } from '#lib/world/journey.ts';
	import type { HoverTarget, RoomController, RoomState } from '#lib/world/scene.ts';

	// The welcome is an optional arrival panel, never an input-blocking overlay.
	let { welcome = false, returning = false }: { welcome?: boolean; returning?: boolean } = $props();
	let welcoming = $derived(welcome);

	const prints =
		panels.camera?.blocks.flatMap((block) =>
			block.type === 'items' && block.style === 'photos' ? block.artifacts : []
		) ?? [];
	const shooting = $derived(route.state.shooting === true);
	const viewingPrint = $derived(route.state.photo?.scope === 'room-prints');
	let canvas: HTMLCanvasElement;
	let frameEl = $state<HTMLElement>(null!);
	let topEl: HTMLDivElement;
	let cornerEl: HTMLDivElement;
	let menuButton: HTMLButtonElement;
	let menu = $state<HTMLDivElement>(null!);
	let dockEl = $state<HTMLElement>(null!);
	let musicButton = $state<HTMLButtonElement>(null!);
	let menuOpen = $state(false);
	let dialog: HTMLDialogElement;
	let poemDialog: HTMLDialogElement;
	// Change the reading area without replacing the dialog, scroll position or history entry.
	let panelSize = $state(0);
	function resizePanel(direction: number) {
		panelSize = Math.max(-1, Math.min(1, panelSize + direction));
	}
	function swipeHeader(header: HTMLElement) {
		let start: { id: number; y: number } | null = null;
		function down(event: PointerEvent) {
			if (!event.isPrimary || event.button !== 0 || !narrow) return;
			start = { id: event.pointerId, y: event.clientY };
		}
		function move(event: PointerEvent) {
			if (event.pointerId !== start?.id || Math.abs(event.clientY - start.y) < 24) return;
			// Capture on the header only after a swipe so a release cannot activate
			// the tab or Close button that the gesture started on.
			header.setPointerCapture(event.pointerId);
			resizePanel(event.clientY < start.y ? 1 : -1);
			start = null;
		}
		function end() {
			start = null;
		}
		header.addEventListener('pointerdown', down);
		header.addEventListener('pointermove', move);
		header.addEventListener('pointerup', end);
		header.addEventListener('pointercancel', end);
		return {
			destroy() {
				header.removeEventListener('pointerdown', down);
				header.removeEventListener('pointermove', move);
				header.removeEventListener('pointerup', end);
				header.removeEventListener('pointercancel', end);
			}
		};
	}
	let room = $state.raw<RoomController>();
	const keepsakes = new Visit();
	let hydrated = $state(false);
	let luggage = $state(false);
	let playing = $state(false);
	function putAwayGame() {
		playing = false;
		backToRoom();
	}
	let audio = $state.raw<AudioContext>();
	let audioError = $state(false);
	let wide = $state(false);
	const actions: Record<StationId, string> = {
		desk: 'Work',
		notebook: 'Read',
		corkboard: 'Sit',
		lanyards: 'Look',
		shelf: 'Browse',
		camera: 'Shoot',
		door: 'Contact',
		window: 'Look',
		mirror: 'About'
	};
	function toggleSound() {
		if (audio) {
			void audio.close();
			audio = undefined;
			return;
		}
		audioError = false;
		try {
			const context = rainSound();
			audio = context;
			void context.resume().catch(() => {
				if (audio === context) {
					audioError = true;
					void context.close();
					audio = undefined;
				}
			});
		} catch {
			audioError = true;
		}
	}
	function visibility() {
		if (document.hidden) void audio?.suspend();
		else void audio?.resume();
	}
	$effect(() => {
		if (hydrated) keepsakes.save();
	});
	$effect(() => {
		if (status !== 'ready' || keepsakes.rainOverride !== null) return;
		keepsakes.localRain = undefined;
		return followRain((raining) => (keepsakes.localRain = raining));
	});
	$effect(() => {
		room?.setRain(keepsakes.rain);
	});
	$effect(() => {
		room?.setPin(keepsakes.pin);
	});
	$effect(() => {
		room?.setProject(projects[keepsakes.project % projects.length].name);
	});
	function switchDesk(id: 'desk' | 'notebook') {
		if (open === id) {
			dialog.scrollTop = 0;
			return;
		}
		if (open) scrollPositions.set(open, dialog.scrollTop);
		// The laptop and notebook are two views of one desk. Preserve whether the
		// visitor arrived by a shared link or by walking across the room.
		setPanelEntry(`#${id}`, true, { ...panelEntry().state, roomPanel: id });
		if (room) room.reveal(id);
		else void showStation(id);
	}
	let status = $state<'loading' | 'ready' | 'error'>('loading');
	let reducedMotion = $state(false);
	let lowQuality = $state(false);
	let roomState = $state<RoomState>();
	let diagnostics = $state(false);
	let debugOpen = $state(false);
	let debugOverrides = $state.raw<RoomDebugOverrides>(defaultDebugOverrides());
	const matchDebugKeyword = debugKeyword();

	function updateDebug(value: RoomDebugOverrides) {
		debugOverrides = value;
		room?.setDebugOverrides(value);
	}
	function toggleDiagnostics(value: boolean) {
		diagnostics = value;
		if (value && room) Reflect.set(window, '__room', room);
		else Reflect.deleteProperty(window, '__room');
	}
	function closeDebug() {
		debugOpen = false;
		focusRoom();
	}
	function debugKeys(event: KeyboardEvent) {
		if (
			status !== 'ready' ||
			welcoming ||
			open ||
			poemOf ||
			luggage ||
			shooting ||
			playing ||
			viewingPrint ||
			menuOpen
		)
			return;
		if (debugOpen && event.key === 'Escape') {
			event.preventDefault();
			event.stopImmediatePropagation();
			closeDebug();
			return;
		}
		const target = event.target;
		if (
			event.altKey ||
			event.ctrlKey ||
			event.metaKey ||
			event.isComposing ||
			event.repeat ||
			(target instanceof HTMLElement &&
				(target.isContentEditable || target.closest('input, textarea, select, button')))
		) {
			matchDebugKeyword(' ', performance.now());
			return;
		}
		const { captured, matched } = matchDebugKeyword(event.key, performance.now());
		if (captured) {
			event.preventDefault();
			event.stopImmediatePropagation();
		}
		if (matched) {
			if (debugOpen) closeDebug();
			else {
				room?.cancelVisit();
				debugOpen = true;
				void tick().then(() => document.getElementById('debug-holiday')?.focus());
			}
		}
	}
	let coarse = $state(false);
	let narrow = $state(false);
	let open = $state<StationId | null>(null);
	let pending = $state<StationId | null>(null);
	let hover = $state<{ label: string; x: number; y: number } | null>(null);
	let note = $state<Curiosity | null>(null);
	let noteTimer = 0;
	let poemOf = $state<CuriosityId | null>(null);
	const poem = $derived((poemOf && curiosities[poemOf].poem) || null);
	const music = Object.values(curiosities).find((item) => item.music)?.music;
	let musicOn = $state(false);
	let playerExpanded = $state(true);
	let recordPlaying = $state<boolean | null>(null);
	let musicNews = $state('');
	let returnFocus: HTMLElement | null = null;
	let lastStation: StationId | null = null;
	let saved: RoomJourney | null = null;
	let restoring = true;
	let disposed = false;
	const scrollPositions = new Map<StationId, number>();
	const near = $derived((roomState?.near && stationById[roomState.near]) || null);
	const nearThing = $derived(
		(!near && roomState?.nearCuriosity && curiosities[roomState.nearCuriosity]) || null
	);
	const nearHint = $derived(
		nearThing && (nearThing.music && musicOn ? nearThing.music.stop : nearThing.use)
	);
	const action = $derived(
		near
			? actions[near.id]
			: nearThing?.music
				? musicOn
					? 'Stop'
					: 'Play'
				: roomState?.nearCuriosity === 'switch'
					? 'Play'
					: nearThing
						? 'Read'
						: 'Explore'
	);
	const selected = $derived(pending ? stationById[pending] : null);
	const touchControls = $derived(narrow || coarse);
	const playerRowOpen = $derived(touchControls && musicOn && playerExpanded && !open && !poemOf);
	const joystickAvailable = $derived(
		status === 'ready' && touchControls && !open && !poemOf && !shooting && !playerRowOpen
	);
	const compactPlayer = $derived(joystickAvailable && musicOn && !playerExpanded);
	async function togglePlayer(value: boolean) {
		playerExpanded = value;
		if (!touchControls) return;
		room?.cancelVisit();
		await tick();
		if (value)
			dockEl?.querySelector<HTMLButtonElement>('[aria-label="Hide player"]')?.focus(quietFocus);
		else musicButton?.focus(quietFocus);
	}
	$effect(() => {
		if (status === 'ready' && !open && !poemOf)
			room?.setPaused(playerRowOpen || viewingPrint || luggage || playing || shooting);
	});
	function moveWithJoystick(direction: { x: number; y: number }) {
		room?.setMovement(direction);
	}
	function enterNearby() {
		if (near?.id !== 'camera' || !room) return room?.interact();
		// Shoot is a tool, independent of the Photography reader opened by the menu.
		room.cancelVisit();
		hover = null;
		lastStation = 'camera';
		setPanelEntry('#camera', false, {
			...panelEntry().state,
			roomPanel: 'camera',
			roomPanelEntry: true,
			shooting: true
		});
	}
	function showGallery() {
		setPanelEntry('#camera', true, { ...panelEntry().state, shooting: false });
	}
	$effect(() => {
		if (!shooting || status !== 'ready') return;
		trackEvent('room_station_opened', { station: 'camera' });
		trackEvent('room_station_viewed', { station: 'camera' });
		return () => {
			if (!disposed && !open)
				void tick().then(() => {
					if (!disposed && !open && !shooting && !sheetOpen()) backToRoom();
				});
		};
	});

	function remember() {
		if (disposed) return;
		rememberJourney({
			position: room?.snapshot() ?? saved?.position,
			station: lastStation,
			panel: pending ?? open,
			scroll: open ? (dialog?.scrollTop ?? 0) : 0
		});
	}
	// Shallow history entries (open panels) are saved by their callers.
	beforeNavigate(({ shallow, type }) => {
		if (!(shallow && type === 'goto')) remember();
	});
	const quietFocus = { preventScroll: true, focusVisible: false };
	function focusRoom() {
		canvas.focus(quietFocus);
	}
	function backToRoom() {
		if (status === 'ready') focusRoom();
		else menuButton.focus({ preventScroll: true });
	}
	// The CTA, dismiss button, keys and direct room interaction all choose the room.
	async function enterRoom(station?: StationId, focus = true) {
		if (!welcoming) return;
		welcoming = false;
		void fetch('/mode', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify('world'),
			keepalive: true
		}).catch(() => {});
		await tick();
		if (station) visit(station);
		else if (focus) backToRoom();
	}
	function enterViaCanvas() {
		if (welcoming) void enterRoom(undefined, false);
	}
	function baseUrl() {
		return `${route.url.pathname}${route.url.search}`;
	}
	// SvelteKit 3 applies shallow history entries asynchronously, after the panel state here has
	// changed. Until they land, `requested` stands in for the newest one and the panel effect
	// waits, as when SvelteKit 2 applied them synchronously.
	let panelEntries = $state(0);
	let requested: { hash: string; state: typeof route.state } = { hash: '', state: {} };
	function panelEntry() {
		return panelEntries ? requested : { hash: location.hash, state: route.state };
	}
	function setPanelEntry(hash: string, replace: boolean, state: typeof route.state) {
		requested = { hash, state };
		panelEntries += 1;
		void goto(`${baseUrl()}${hash}`, { shallow: true, replace, state }).finally(() => {
			panelEntries -= 1;
		});
	}
	function closePanelEntry() {
		const { state } = panelEntry();
		setPanelEntry('', true, { ...state, roomPanel: null, roomPanelEntry: false, shooting: false });
	}
	function selectStation(id: StationId) {
		lastStation = id;
		pending = id;
		const entry = panelEntry();
		if (entry.hash !== `#${id}`) {
			const state = { ...entry.state, roomPanel: id, roomPanelEntry: true };
			setPanelEntry(`#${id}`, entry.state.roomPanelEntry === true, state);
		}
		remember();
	}
	function jumpToRow(row: ShelfRow | 'projects') {
		const heading = dialog.querySelector<HTMLElement>(`[data-row="${row}"]`);
		const bar = dialog.querySelector('.sheet-top');
		if (!heading || !bar) return;
		dialog.scrollTop +=
			heading.getBoundingClientRect().top - bar.getBoundingClientRect().bottom - 16;
		heading.focus(quietFocus);
	}
	async function showStation(id: StationId, row?: ShelfRow) {
		if (poemOf) {
			poemOf = null;
			poemDialog.close();
		}
		const focused = document.activeElement as HTMLElement | null;
		returnFocus ??= focused && focused !== document.body ? focused : null;
		selectStation(id);
		const restore = restoring && saved?.panel === id;
		if (!open) panelSize = 0;
		open = id;
		pending = null;
		hover = null;
		await tick();
		if (!dialog?.isConnected || open !== id) return;
		if (!dialog.open) dialog.showModal();
		room?.setPaused(true);
		dialog.focus(quietFocus);
		trackEvent('room_station_opened', { station: id });
		trackEvent('room_station_viewed', { station: id });
		if (id === 'door') trackEvent('contact_section_viewed', { section: 'room' });
		measureLayout();
		if (restore) scrollPositions.set(id, saved!.scroll);
		if (row) jumpToRow(row);
		else dialog.scrollTop = scrollPositions.get(id) ?? 0;
		restoring = false;
		remember();
	}
	function dismissStation() {
		if (panelEntry().state.roomPanelEntry) history.back();
		else closePanelEntry();
	}
	function closeStation() {
		if (disposed) return;
		// A closed dialog loses its layout and reports a scroll offset of zero.
		if (open) scrollPositions.set(open, dialog.scrollTop);
		dialog.close();
		open = null;
		pending = null;
		room?.setPanel(null);
		room?.cancelVisit();
		room?.release();
		room?.setPaused(false);
		if (returnFocus?.isConnected && !menu.contains(returnFocus))
			returnFocus.focus({ preventScroll: true });
		else backToRoom();
		returnFocus = null;
		remember();
		measureLayout();
	}
	function visit(id: StationId, event?: MouseEvent) {
		if (
			event &&
			(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
		)
			return;
		event?.preventDefault();
		if (menu.matches(':popover-open')) menu.hidePopover();
		returnFocus =
			event?.currentTarget instanceof HTMLElement && !menu.contains(event.currentTarget)
				? event.currentTarget
				: status === 'ready'
					? canvas
					: menuButton;
		if (room && status === 'ready') room.visit(id);
		else {
			selectStation(id);
			void showStation(id);
		}
	}
	// URL changes, Back/Forward, same-page anchors, and cold shared links use one path.
	$effect(() => {
		// SvelteKit's shallow history updates page.state, while page.url stays at the
		// last navigation URL. Keep an explicit panel value, including a closed null.
		const id =
			route.state.roomPanel === undefined
				? stationId(route.url.hash.slice(1))
				: stationId(route.state.roomPanel);
		if (status === 'loading' || panelEntries || (shooting && status === 'ready')) return;
		if (id) {
			if (id === open || id === pending) return;
			pending = id;
			lastStation = id;
			if (room && status === 'ready') room.reveal(id);
			else void showStation(id);
		} else {
			if (dialog?.open) closeStation();
			if (pending) {
				pending = null;
				room?.cancelVisit();
			}
		}
	});
	let arrived = false;
	$effect(() => {
		if (status !== 'ready' || arrived) return;
		arrived = true;
		if (!stationId(route.url.hash.slice(1)) && document.activeElement === document.body)
			focusRoom();
	});
	function sheetKeys(event: KeyboardEvent) {
		if (
			event.isComposing ||
			(event.target as Element).closest('input, textarea, [contenteditable]')
		)
			return;
		if (
			(event.target as Element).closest('dialog') !== event.currentTarget ||
			event.altKey ||
			event.ctrlKey ||
			event.metaKey
		)
			return;
		const sheet = event.currentTarget as HTMLDialogElement;
		const key = event.key.toLowerCase();
		if (key === 'w' || key === 's') {
			event.preventDefault();
			sheet.scrollBy({
				top: key === 's' ? 120 : -120,
				behavior: reducedMotion ? 'instant' : 'smooth'
			});
		}
		if (key === 'e' && !event.repeat) {
			event.preventDefault();
			event.stopPropagation();
			if (sheet === dialog) dismissStation();
			else sheet.close();
		}
	}
	function sheetOpen() {
		return [
			...document.querySelectorAll<HTMLDialogElement>(
				'dialog[open]:not([aria-labelledby="welcome-title"])'
			)
		].at(-1);
	}
	function wheelToSheet(event: WheelEvent) {
		const sheet = sheetOpen();
		if (!sheet) return;
		const box = sheet.getBoundingClientRect();
		if (
			event.clientX >= box.left &&
			event.clientX <= box.right &&
			event.clientY >= box.top &&
			event.clientY <= box.bottom
		)
			return;
		sheet.scrollBy({ top: event.deltaMode === 1 ? event.deltaY * 40 : event.deltaY });
	}
	const roomKeys = new Set([
		'w',
		'a',
		's',
		'd',
		'e',
		'arrowup',
		'arrowleft',
		'arrowdown',
		'arrowright'
	]);
	function forwardRoomKeys(event: KeyboardEvent) {
		if (playing) return;
		if (welcoming) {
			if (event.key === 'Escape') {
				event.preventDefault();
				void enterRoom();
			} else if (
				status === 'ready' &&
				!event.altKey &&
				!event.ctrlKey &&
				!event.metaKey &&
				roomKeys.has(event.key.toLowerCase())
			) {
				// Preserve the first movement key rather than asking the visitor to press it twice.
				void enterRoom(undefined, false);
				if (event.target !== canvas) {
					event.preventDefault();
					focusRoom();
					canvas.dispatchEvent(
						new KeyboardEvent('keydown', { key: event.key, repeat: event.repeat, cancelable: true })
					);
				}
			}
			return;
		}
		if (playerRowOpen && event.key === 'Escape' && !event.defaultPrevented) {
			event.preventDefault();
			void togglePlayer(false);
			return;
		}
		if (
			status !== 'ready' ||
			welcoming ||
			playerRowOpen ||
			document.activeElement !== document.body ||
			sheetOpen() ||
			menu.matches(':popover-open') ||
			event.altKey ||
			event.ctrlKey ||
			event.metaKey ||
			!roomKeys.has(event.key.toLowerCase())
		)
			return;
		event.preventDefault();
		focusRoom();
		canvas.dispatchEvent(
			new KeyboardEvent('keydown', { key: event.key, repeat: event.repeat, cancelable: true })
		);
	}
	function changeRoomSetting(setting: 'view' | 'low_power' | 'less_motion', value = false) {
		if (setting === 'view') {
			wide = false;
			room?.reset();
		} else if (setting === 'low_power') room?.setLowQuality(value);
		else room?.setReducedMotion(value);
		trackEvent('room_setting_changed', {
			setting,
			value: setting === 'view' ? 'reset' : String(value)
		});
	}
	function menuToggled(event: ToggleEvent) {
		menuOpen = event.newState === 'open';
		if (menuOpen) {
			trackEvent('room_menu_opened', { section: 'room' });
			if (pending) room?.setMovement({ x: 0, y: 0 });
			else room?.cancelVisit();
		}
		if (
			event.newState === 'closed' &&
			status === 'ready' &&
			!sheetOpen() &&
			(document.activeElement === document.body ||
				document.activeElement === menuButton ||
				menu.contains(document.activeElement))
		)
			focusRoom();
	}
	function showPrint(id: string) {
		room?.cancelVisit();
		hover = null;
		// A tap while walking to another station replaces that pending visit.
		const replace = Boolean(pending);
		pending = null;
		setPanelEntry('', replace, {
			...panelEntry().state,
			roomPanel: null,
			roomPanelEntry: false,
			photo: { scope: 'room-prints', id: 'photo-' + id }
		});
	}
	function showCuriosity(id: CuriosityId) {
		const item = curiosities[id];
		if (item.poem) return void showPoem(id);
		if (item.music) return setMusic(!musicOn);
		trackEvent('room_curiosity_opened', { curiosity: id });
		if (id === 'switch' || id === 'suitcase') {
			room?.cancelVisit();
			if (id === 'switch') playing = true;
			else luggage = true;
			hover = null;
			return;
		}
		note = item;
		window.clearTimeout(noteTimer);
		noteTimer = window.setTimeout(() => (note = null), 5000);
	}
	async function showPoem(id: CuriosityId) {
		if (open || pending) {
			closeStation();
			closePanelEntry();
		}
		window.clearTimeout(noteTimer);
		note = null;
		panelSize = 0;
		poemOf = id;
		room?.look(id);
		hover = null;
		await tick();
		if (!poemDialog?.isConnected || poemOf !== id) return;
		if (!poemDialog.open) poemDialog.showModal();
		room?.setPaused(true);
		poemDialog.focus(quietFocus);
		poemDialog.scrollTop = 0;
		trackEvent('room_curiosity_opened', { curiosity: id });
		trackEvent('room_poem_viewed', { curiosity: id });
		measureLayout();
	}
	function readPoem(id: CuriosityId) {
		if (menu.matches(':popover-open')) menu.hidePopover();
		void showPoem(id);
	}
	function poemClosed() {
		if (!poemDialog.open && poemOf) closePoem();
	}
	function closePoem() {
		poemOf = null;
		room?.setPanel(null);
		room?.release();
		room?.setPaused(false);
		backToRoom();
		measureLayout();
	}
	function setMusic(value: boolean) {
		if (value === musicOn) return;
		musicOn = value;
		trackEvent('music_toggled', { state: value ? 'on' : 'off' });
		if (value) playerExpanded = true;
		musicNews = value
			? 'The record is on. Hide the player to keep listening while you explore, or stop the record.'
			: 'The record is off.';
	}
	function musicPlayback(playing: boolean) {
		if (playing !== recordPlaying && (playing || recordPlaying === true)) {
			trackEvent('music_playback_changed', { state: playing ? 'playing' : 'paused' });
		}
		recordPlaying = playing;
		room?.setRecord(playing);
	}
	function stopMusic() {
		setMusic(false);
		backToRoom();
	}
	function musicFromMenu() {
		if (menu.matches(':popover-open')) menu.hidePopover();
		if (!musicOn && touchControls && pending) {
			pending = null;
			room?.cancelVisit();
			closePanelEntry();
		}
		setMusic(!musicOn);
		backToRoom();
	}
	function roomAfterPlayer(event: PointerEvent) {
		if (
			event.pointerType === 'mouse' &&
			status === 'ready' &&
			document.activeElement instanceof HTMLIFrameElement &&
			document.activeElement.closest('.dock')
		)
			focusRoom();
	}
	function onHover(target: HoverTarget | null, x: number, y: number) {
		if (!target) {
			hover = null;
			return;
		}
		hover = {
			label:
				target.kind === 'station'
					? target.row === 'games'
						? 'Video games'
						: target.row === 'books'
							? 'Books'
							: `${stationById[target.id]?.area} · ${stationById[target.id]?.short}`
					: target.kind === 'print'
						? (prints.find((photo) => photo.id === 'photo-' + target.id)?.title ??
							'View photograph')
						: curiosities[target.id].label,
			x,
			y
		};
	}
	function measureLayout() {
		if (disposed || !room || !frameEl) return;
		const height = frameEl.clientHeight;
		const small = frameEl.clientWidth <= 820;
		const welcomeCard = welcoming
			? frameEl.querySelector('dialog[aria-labelledby="welcome-title"]')?.getBoundingClientRect()
			: null;
		const stacked = small && (height >= frameEl.clientWidth || Boolean(open) || Boolean(poemOf));
		const inspecting = Boolean(open || poemOf);
		const cornerTop = cornerEl.getBoundingClientRect().top;
		const cornerInset = `${Math.max(0, height - cornerTop)}px`;
		frameEl.style.setProperty('--corner', cornerInset);
		dialog.style.setProperty('--corner', cornerInset);
		frameEl.style.setProperty('--menu-top', `${menuButton.getBoundingClientRect().bottom + 12}px`);
		const headerBottom = topEl.getBoundingClientRect().bottom;
		frameEl.style.setProperty('--room-header-bottom', `${headerBottom}px`);
		room.setInsets(
			welcomeCard &&
				welcomeCard.bottom >= height - 1 &&
				welcomeCard.width >= Math.min(500, frameEl.clientWidth - 10)
				? { top: headerBottom + 4, bottom: height - welcomeCard.top + 6, units: 8.6 }
				: stacked
					? {
							top: inspecting ? 8 : headerBottom + 8,
							bottom: inspecting ? 16 : Math.max(24, height - cornerTop + 12),
							units: 9.4
						}
					: {
							top: inspecting ? 80 : headerBottom * 0.5,
							bottom: compactPlayer || playerRowOpen ? Math.max(24, height - cornerTop + 12) : 24,
							units: 8.6
						}
		);
		const sheet =
			dialog.open && inspecting ? dialog : poemDialog.open && inspecting ? poemDialog : null;
		// The sheet slides in using a CSS transform. Aim at its final layout bounds
		// from the start so the zoom doesn't restart when that animation ends.
		room.setPanel(
			sheet
				? {
						left: sheet.offsetLeft,
						top: sheet.offsetTop,
						width: sheet.offsetWidth,
						height: sheet.offsetHeight
					}
				: null
		);
	}
	$effect(() => {
		if (status === 'ready') {
			void open;
			void poemOf;
			void welcoming;
			void playerExpanded;
			void compactPlayer;
			void playerRowOpen;
			void pending;
			void tick().then(measureLayout);
		}
	});
	onMount(() => {
		let cancelled = false;
		keepsakes.load();
		hydrated = true;
		// Shared links are already a choice to visit a specific object, not an arrival.
		if (stationId(location.hash.slice(1))) welcoming = false;
		document.addEventListener('visibilitychange', visibility);
		saved = readJourney();
		lastStation = saved?.station ?? null;
		const motion = matchMedia('(prefers-reduced-motion: reduce)');
		const size = matchMedia('(max-width: 820px)');
		const pointer = matchMedia('(pointer: coarse)');
		reducedMotion = motion.matches;
		narrow = size.matches;
		coarse = pointer.matches;
		const updateMotion = () => {
			reducedMotion = motion.matches;
			room?.setReducedMotion(reducedMotion);
		};
		const updateSize = () => {
			narrow = size.matches;
			coarse = pointer.matches;
			void tick().then(measureLayout);
		};
		const params = new URLSearchParams(location.search);
		diagnostics = params.has('diagnostics');
		debugOpen = params.get('debug') === DEBUG_KEYWORD;
		debugOverrides = initialDebugOverrides(params);
		motion.addEventListener('change', updateMotion);
		size.addEventListener('change', updateSize);
		pointer.addEventListener('change', updateSize);
		window.addEventListener('keydown', debugKeys, true);
		window.addEventListener('keydown', forwardRoomKeys);
		window.addEventListener('wheel', wheelToSheet, { passive: true });
		window.addEventListener('pagehide', remember);
		const observer = new ResizeObserver(measureLayout);
		[frameEl, topEl, cornerEl, menuButton, dialog, poemDialog].forEach((el) =>
			observer.observe(el)
		);
		const welcomeCard = frameEl.querySelector('dialog[aria-labelledby="welcome-title"]');
		if (welcomeCard) observer.observe(welcomeCard);
		const timeout = window.setTimeout(() => {
			if (status === 'loading') status = 'error';
		}, 15000);
		void import('#lib/world/scene.ts')
			.then(({ createRoom }) => {
				if (cancelled) return;
				room = createRoom(canvas, {
					stations: stations.map((station) => station.id),
					reducedMotion,
					lowQuality,
					debug: debugOverrides,
					onSelect: selectStation,
					onInspect: (id, row) => void showStation(id, row),
					onPrint: showPrint,
					onCuriosity: showCuriosity,
					onHover,
					onState: (state) => {
						roomState = state;
						status = 'ready';
						window.clearTimeout(timeout);
					},
					onError: () => {
						status = 'error';
						room?.destroy();
						room = undefined;
						if (pending) void showStation(pending);
					}
				});
				// Register after the scene's own click handler. It uses the original canvas
				// coordinates to walk or inspect, before dismissing the welcome resizes it.
				canvas.addEventListener('click', enterViaCanvas);
				if (saved?.position) room.restore(saved.position);
				measureLayout();
				room.setRecord(recordPlaying === true);
				if (diagnostics) Reflect.set(window, '__room', room);
			})
			.catch(() => {
				if (!cancelled) status = 'error';
			});
		return () => {
			// beforeNavigate saved the live dialog. At teardown its scroll layout is gone.
			disposed = true;
			document.removeEventListener('visibilitychange', visibility);
			void audio?.close();
			cancelled = true;
			observer.disconnect();
			window.clearTimeout(timeout);
			window.clearTimeout(noteTimer);
			motion.removeEventListener('change', updateMotion);
			size.removeEventListener('change', updateSize);
			pointer.removeEventListener('change', updateSize);
			window.removeEventListener('keydown', debugKeys, true);
			window.removeEventListener('keydown', forwardRoomKeys);
			canvas.removeEventListener('click', enterViaCanvas);
			window.removeEventListener('wheel', wheelToSheet);
			window.removeEventListener('pagehide', remember);
			if (diagnostics) Reflect.deleteProperty(window, '__room');
			room?.destroy();
		};
	});
</script>

{#snippet roomMenu()}
	<button
		class="menu-button"
		popovertarget="room-menu"
		aria-label="Room menu"
		bind:this={menuButton}
	>
		<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
			<path
				d="M3 5h14M3 10h14M3 15h14"
				fill="none"
				stroke="currentColor"
				stroke-width="1.6"
				stroke-linecap="round"
			/>
		</svg>
		Menu
	</button>
{/snippet}

<section
	class="world"
	class:arriving={welcoming}
	class:row-panel={playerRowOpen}
	class:inspecting={Boolean(open || poemOf || luggage || playing || shooting)}
	aria-labelledby={welcoming ? undefined : 'world-title'}
	bind:this={frameEl}
>
	<!-- The welcome dialog holds the page heading until the visitor enters. -->
	{#if !welcoming}<h1 id="world-title" class="sr-only">Aditya Oberai’s room</h1>{/if}
	<canvas
		bind:this={canvas}
		tabindex={status === 'ready' ? 0 : -1}
		onpointermove={roomAfterPlayer}
		aria-label="Aditya's room. Tap the floor to move around, or use WASD and the arrow keys. Tap an object or press E nearby to look closer. All objects are also in the menu."
		aria-describedby="room-instructions"
		class:loaded={status === 'ready'}
		data-x={roomState?.x.toFixed(3)}
		data-z={roomState?.z.toFixed(3)}
		data-frames={roomState?.frames}
		data-holiday={roomState?.holiday ?? ''}
		data-sky={roomState?.sky ?? ''}
		data-rain={roomState?.rain ? 'true' : 'false'}
		data-near={roomState?.near ?? ''}
	>
		Explore Aditya's room through the object menu, or see it on paper.
	</canvas>
	{#if status !== 'ready'}
		<div class="fallback" class:welcoming role={welcoming ? undefined : 'status'}>
			<img
				class="still"
				src="/room-still.jpg"
				alt=""
				width="1440"
				height="1000"
				fetchpriority="high"
			/>
			{#if !welcoming}<div class="fallback-card">
					<h2>{status === 'loading' ? copy.loading.title : copy.failed.title}</h2>
					<p>{status === 'loading' ? copy.loading.text : copy.failed.text}</p>
					<div class="fallback-actions">
						<a href="/index">See it on paper →</a>{#if status === 'error'}<button
								onclick={() => location.reload()}>Try the room again</button
							>{/if}
					</div>
				</div>{/if}
		</div>
	{/if}
	{#if welcoming}<WelcomeDialog {status} {returning} ondone={enterRoom} />{/if}
	<noscript
		><p class="no-script">
			The interactive room needs JavaScript. <a href="/index">See it on paper →</a>
		</p></noscript
	>
	<div class="top" class:zoomed={status === 'ready' && roomState?.zoomed} bind:this={topEl}>
		<V3Header overlay menu={roomMenu} />
		{#if diagnostics && roomState}<output class="diagnostics"
				>{roomState.calls} draws · {roomState.triangles} triangles · DPR {roomState.dpr} · {roomState.frames}
				rendered frames · {roomState.moving ? 'moving' : 'idle'}</output
			>{/if}
	</div>
	{#if debugOpen && status === 'ready' && !welcoming && !open && !poemOf && !luggage && !playing && !shooting && !viewingPrint}
		<RoomDebugPanel
			value={debugOverrides}
			state={roomState}
			{diagnostics}
			onupdate={updateDebug}
			ontoggle={toggleDiagnostics}
			onclose={closeDebug}
		/>
	{/if}
	{#if hover}<span
			class="hover-label"
			style="left: {Math.min(hover.x, frameEl.clientWidth - 220)}px; top: {hover.y}px"
			aria-hidden="true">{hover.label}</span
		>{/if}
	{#if note}<p class="note">{note.line}</p>{/if}
	<div class="corner" class:compact-player={compactPlayer} bind:this={cornerEl}>
		{#if music}<MusicDock
				soundcloud={music.soundcloud}
				on={musicOn}
				expanded={playerExpanded}
				compact={compactPlayer}
				playing={recordPlaying === true}
				{reducedMotion}
				disabled={menuOpen || Boolean(pending)}
				bind:element={dockEl}
				bind:button={musicButton}
				ontoggle={togglePlayer}
				onstop={stopMusic}
				onplayback={musicPlayback}
			/>{/if}
		{#if status === 'ready'}<div class="movement" hidden={playerRowOpen}>
				<div
					class="room-hint"
					class:touch-hint={touchControls}
					class:idle={!selected && !near && !(nearThing && nearHint)}
					id="room-instructions"
					hidden={touchControls && musicOn && Boolean(nearThing?.music) && !selected}
				>
					{#if selected}<p role="status">Heading to <strong>{selected.area}</strong>…</p>
					{:else if near && touchControls}<p>
							<strong>{near.area}</strong><span>{near.short}</span>
						</p>
					{:else if near}<button onclick={() => visit(near.id)}
							>{near.area}<span>{coarse ? 'Tap to explore' : 'E to explore'}</span></button
						>
					{:else if nearThing && nearHint && touchControls}<p>
							<strong>{nearHint.title}</strong>
						</p>
					{:else if nearThing && nearHint}<button
							onclick={() => showCuriosity(roomState!.nearCuriosity!)}
							>{nearHint.title}<span>{coarse ? nearHint.touch : `Press E ${nearHint.keys}`}</span
							></button
						>
					{:else}<p>
							{coarse || narrow
								? 'Move with the stick or tap the floor.'
								: 'Take a wander. WASD or arrows to move, E to look closer.'}
						</p>{/if}
				</div>
				{#if touchControls}<div class="touch-controls">
						{#if joystickAvailable}<RoomJoystick
								disabled={menuOpen || Boolean(pending)}
								onmove={moveWithJoystick}
							/>{/if}
						{#if narrow && joystickAvailable && !compactPlayer && !reducedMotion && !lowQuality}
							<button
								class="zoom"
								onclick={() => {
									if (roomState?.following) {
										room?.overview();
										wide = true;
									} else {
										wide = false;
										room?.follow();
									}
								}}>{roomState?.following ? 'Overview' : wide ? 'Follow' : 'Closer'}</button
							>
						{/if}
						<div class="touch-actions" class:with-enter={joystickAvailable}>
							{#if joystickAvailable}<button
									class="enter-button"
									disabled={menuOpen || Boolean(pending)}
									aria-label={near
										? `${action} · ${near.area}`
										: nearThing
											? `${action} · ${nearThing.label}`
											: 'Explore the room'}
									onclick={() => (near || nearThing ? enterNearby() : menu.showPopover())}
									>{action}</button
								>{/if}
						</div>
					</div>{/if}
			</div>{/if}
	</div>
	<RoomMenu
		bind:element={menu}
		bind:lowQuality
		bind:reducedMotion
		near={roomState?.near}
		ready={status === 'ready'}
		{musicOn}
		onvisit={visit}
		oncuriosity={showCuriosity}
		onpoem={readPoem}
		onmusic={musicFromMenu}
		onsetting={changeRoomSetting}
		ontoggle={menuToggled}
	/>
	<p class="sr-only" aria-live="polite">
		{near
			? `Near the ${near.short}. ${coarse ? 'Tap the object or use Menu to explore.' : 'Press E while the room is focused to explore.'}`
			: ''}{note ? ` ${note.line}` : ''}
	</p>
	<p class="sr-only" aria-live="polite">{musicNews}</p>
</section>

{#if shooting && room && status === 'ready'}
	<Viewfinder {room} visit={keepsakes} direct onexit={dismissStation} ongallery={showGallery} />
{/if}
{#if playing}
	{#await import('./LastLight.svelte')}
		<button class="game-status" onclick={putAwayGame}>Loading Last Light… Cancel</button>
	{:then game}
		<game.default close={putAwayGame} />
	{:catch}
		<button class="game-status" onclick={putAwayGame}>Couldn’t load Last Light. Back to room</button
		>
	{/await}
{/if}
{#if luggage}<Luggage
		visit={keepsakes}
		close={() => {
			luggage = false;
			backToRoom();
		}}
	/>{/if}
{#if !open && prints.length}
	<PhotoGallery photos={prints} scope="room-prints" viewerOnly />
{/if}

{#snippet panelTools(close: () => void)}
	<div class="panel-tools">
		<button
			class="resize"
			aria-label="Show more text"
			aria-disabled={panelSize === 1}
			onclick={() => resizePanel(1)}
		>
			<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 15l6-6 6 6" /></svg>
		</button>
		<button
			class="resize"
			aria-label="Show more of the room"
			aria-disabled={panelSize === -1}
			onclick={() => resizePanel(-1)}
		>
			<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" /></svg>
		</button>
		<button class="close" onclick={close} aria-label="Close and return to the room">
			<span>Close ×</span>
			<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M6 18L18 6" /></svg>
		</button>
	</div>
{/snippet}
<dialog
	bind:this={dialog}
	class="sheet"
	class:compact={panelSize === -1}
	class:expanded={panelSize === 1}
	class:framed={open === 'corkboard' || open === 'shelf' || open === 'window'}
	data-contact-section={open === 'door' ? 'room' : undefined}
	data-analytics-section={open ? `room_${open}` : undefined}
	oncancel={(event) => {
		event.preventDefault();
		dismissStation();
	}}
	onkeydown={sheetKeys}
	aria-labelledby="station-title"
	aria-modal="true"
	tabindex="-1"
>
	{#if open}<div class="sheet-top" use:swipeHeader>
			{#if open === 'shelf'}
				<nav aria-label="On the shelf">
					<button onclick={() => (dialog.scrollTop = 0)}>Shelf</button>
					<button onclick={() => jumpToRow('books')}>Books</button>
					<button onclick={() => jumpToRow('games')}>Games</button>
				</nav>
			{:else if open === 'desk' || open === 'notebook'}
				<nav aria-label="At the desk" class="desk-tabs">
					<button aria-pressed={open === 'desk'} onclick={() => switchDesk('desk')}>Laptop</button>
					{#if open === 'desk'}<button onclick={() => jumpToRow('projects')}>Projects</button>{/if}
					<button aria-pressed={open === 'notebook'} onclick={() => switchDesk('notebook')}
						>Notebook</button
					>
				</nav>
			{:else}<span class="sheet-context">{stationById[open]?.area ?? 'In the room'}</span>{/if}
			{@render panelTools(dismissStation)}
		</div>
		<div class="sheet-content">
			<StationPanel
				id={open}
				{room}
				visit={keepsakes}
				reduced={reducedMotion}
				sound={Boolean(audio)}
				{toggleSound}
			/>
			{#if audioError && open === 'window'}<p role="alert">
					This browser couldn’t play the rain sounds.
				</p>{/if}
			<button class="back-button" onclick={dismissStation}>← Back to the room</button>
		</div>{/if}
</dialog>
<dialog
	bind:this={poemDialog}
	class="sheet poem"
	class:compact={panelSize === -1}
	class:expanded={panelSize === 1}
	onclose={poemClosed}
	onkeydown={sheetKeys}
	aria-labelledby="poem-title"
	aria-modal="true"
	tabindex="-1"
>
	{#if poemOf && poem}<div class="sheet-top" use:swipeHeader>
			<span class="sheet-context">{poem.author}</span>
			{@render panelTools(() => poemDialog.close())}
		</div>
		<div class="sheet-content">
			<h2 id="poem-title">{poem.title}</h2>
			<div class="verse">
				{#each poem.stanzas as stanza, s (s)}<p>
						{#each stanza as line, i (i)}{#if i}<br
								/>{/if}{#if poem.bold && line.startsWith(poem.bold)}<strong>{line}</strong
								>{:else}{line}{/if}{/each}
					</p>{/each}
			</div>
			<button class="back-button" onclick={() => poemDialog.close()}>← Back to the room</button>
		</div>{/if}
</dialog>

<style>
	.game-status {
		position: fixed;
		inset: 0;
		margin: auto;
		z-index: 99;
		width: fit-content;
		height: fit-content;
		background: #fff9ed;
		color: #222;
		padding: 16px;
		border-radius: 12px;
		cursor: pointer;
	}
	@media (min-width: 961px) {
		.arriving {
			--welcome-width: clamp(292px, 25vw, 350px);
			--welcome-left: max(24px, calc((100vw - 112dvh - var(--welcome-width) - 48px) / 2));
		}
		.arriving canvas,
		.arriving .fallback {
			left: calc(var(--welcome-left) + var(--welcome-width) + 12px);
			right: var(--welcome-left);
			width: calc(100% - var(--welcome-left) - var(--welcome-left) - var(--welcome-width) - 12px);
		}
	}
	@media (max-height: 500px) and (orientation: landscape) and (max-width: 960px) {
		.arriving canvas,
		.arriving .fallback {
			left: auto;
			width: 55%;
		}
	}
	.arriving .top :global(.header-actions) {
		visibility: hidden;
	}

	.arriving .corner,
	.arriving .menu-button {
		visibility: hidden;
	}
	.zoom {
		margin-inline: auto;
		align-self: center;
		pointer-events: auto;
		min-height: 44px;
		color: var(--color-accent);
		text-decoration: underline;
		text-underline-offset: 4px;
		cursor: pointer;
		font: 500 0.875rem var(--font-ui);
	}
	@media (max-width: 380px) {
		.sheet-top nav.desk-tabs button {
			padding-inline: 3px;
			font-size: 0.8125rem;
		}
	}
	.sheet-top nav button[aria-pressed='true'] {
		font-weight: 700;
		text-decoration: none;
	}
	@media (orientation: landscape) {
		.zoom {
			display: none;
		}
	}

	.world {
		position: fixed;
		inset: 0;
		overflow: hidden;
		background: #e9ebdf;
		view-transition-name: room-scene;
	}
	canvas {
		position: absolute;
		inset: 0;
		display: block;
		width: 100%;
		height: 100%;
		opacity: 0;
		touch-action: pinch-zoom;
	}
	canvas.loaded {
		opacity: 1;
	}
	canvas:focus-visible {
		outline: 3px solid var(--color-accent);
		outline-offset: -6px;
	}
	.top {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		z-index: 2;
		pointer-events: none;
	}
	.top :global(a),
	.top :global(button) {
		pointer-events: auto;
	}
	.top.zoomed :global(.identity),
	.inspecting .top :global(.identity),
	.inspecting .top :global(.surface) {
		visibility: hidden;
	}
	.inspecting .corner,
	.inspecting .menu-button {
		visibility: hidden;
	}
	.row-panel .menu-button {
		visibility: hidden;
	}
	.movement[hidden] {
		display: none;
	}
	.diagnostics {
		display: block;
		padding: 8px var(--gutter);
		font: 12px monospace;
	}
	.hover-label {
		position: absolute;
		z-index: 3;
		transform: translate(12px, -130%);
		padding: 8px 12px;
		max-width: 240px;
		background: var(--color-accent);
		color: #fffaf0;
		border-radius: 6px;
		font: 0.875rem/1.4 var(--font-ui);
		pointer-events: none;
	}
	.note {
		position: absolute;
		z-index: 3;
		right: var(--gutter);
		bottom: 104px;
		max-width: min(340px, calc(100% - 32px));
		padding: 14px 16px;
		background: var(--color-accent);
		color: #fffaf0;
		border-radius: 8px;
		font-size: 1.0625rem;
		line-height: 1.5;
	}
	.corner {
		position: absolute;
		z-index: 2;
		left: var(--gutter);
		bottom: max(24px, env(safe-area-inset-bottom));
		display: grid;
		gap: 10px;
		justify-items: start;
		max-width: min(420px, calc(100% - 32px));
		pointer-events: none;
	}
	.room-hint {
		background: #faf7edf2;
		border: 1px solid #c9c4b6;
		border-radius: 10px;
		font: 0.875rem/1.5 var(--font-ui);
		pointer-events: auto;
	}
	.movement {
		display: grid;
		gap: 8px;
		width: 100%;
	}
	.touch-controls {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		width: 100%;
	}
	.touch-actions {
		width: 80px;
		min-height: 44px;
		margin-left: auto;
		pointer-events: none;
	}
	.touch-actions.with-enter {
		min-height: 108px;
		padding-bottom: 52px;
	}
	.enter-button {
		display: grid;
		place-items: center;
		width: 80px;
		min-height: 56px;
		padding: 8px;
		border: 1px solid var(--color-accent);
		border-radius: 12px;
		font: 500 0.9375rem/1.4 var(--font-ui);
		background: var(--color-accent);
		color: var(--color-paper);
		pointer-events: auto;
		cursor: pointer;
	}
	.enter-button:disabled {
		background: #faf7edda;
		color: var(--color-secondary);
		border-color: var(--color-hairline-strong);
		opacity: 0.6;
		cursor: default;
	}
	.room-hint.touch-hint {
		background: transparent;
		border: 0;
		min-height: 42px;
	}
	.room-hint.touch-hint p {
		padding: 0;
	}
	.touch-hint strong {
		font-weight: 500;
		color: var(--color-ink);
	}
	.touch-hint p span {
		margin-left: 8px;
		color: var(--color-secondary);
	}
	.room-hint p {
		padding: 12px 16px;
	}
	.room-hint button {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 6px 16px;
		min-height: 48px;
		padding: 10px 16px;
		text-align: left;
		cursor: pointer;
	}
	.room-hint button span {
		color: var(--color-secondary);
	}
	.menu-button {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		padding: 8px 12px;
		border: 1px solid #b7bda5;
		border-radius: 8px;
		background: #faf7ed;
		color: var(--color-accent);
		font: 500 0.9375rem/1.4 var(--font-ui);
		cursor: pointer;
		white-space: nowrap;
	}
	.menu-button:hover {
		background: #eeeee2;
	}
	.fallback {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		padding: 24px;
	}
	.still {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: contain;
		opacity: 0.4;
		filter: saturate(0.6);
		pointer-events: none;
	}
	/* Behind the welcome, the still stands in for the room until the live view fades in. */
	.welcoming .still {
		opacity: 1;
		filter: none;
	}
	.fallback-card {
		position: relative;
		max-width: 380px;
		padding: 24px;
		text-align: center;
		background: #faf7ebed;
		border: 1px solid #d2cfbb;
		border-radius: 12px;
	}
	.fallback h2 {
		font-size: 1.625rem;
		line-height: 1.2;
	}
	.fallback p {
		margin-top: 12px;
		color: var(--color-secondary);
	}
	.fallback-actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 8px 16px;
		margin-top: 20px;
	}
	.fallback a {
		padding: 12px 20px;
		background: var(--color-accent);
		color: #fffaf0;
		border-radius: 100px;
	}
	.fallback button {
		min-height: 44px;
		text-decoration: underline;
		cursor: pointer;
	}
	.no-script {
		position: absolute;
		z-index: 2;
		left: 0;
		right: 0;
		bottom: 96px;
		padding: 12px;
		background: #e9ebdf;
		text-align: center;
	}
	.sheet {
		position: fixed;
		z-index: 5;
		inset: 0 0 0 auto;
		margin: 0;
		width: min(520px, 44vw);
		height: 100dvh;
		max-height: 100dvh;
		max-width: none;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0;
		background: #faf7ed;
		color: #283f33;
		border: 0;
		border-left: 1px solid #b7bda5;
		box-shadow: -18px 0 60px #25352926;
	}
	.sheet::backdrop {
		background: #263b3a30;
	}
	.sheet:focus {
		outline: none;
	}
	.sheet-top {
		position: sticky;
		top: 0;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: 72px;
		padding: 12px 24px;
		background: #faf7ed;
		border-bottom: 1px solid var(--color-hairline);
		font: 0.875rem/1.4 var(--font-ui);
	}
	.panel-tools {
		display: flex;
	}
	.panel-tools svg {
		display: none;
	}
	.sheet-top nav {
		display: flex;
		flex-wrap: wrap;
	}
	.sheet-top nav button {
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.sheet-context {
		color: var(--color-secondary);
	}
	.sheet-top button {
		min-height: 44px;
		padding: 8px;
		color: var(--color-accent);
		cursor: pointer;
	}
	.sheet-content {
		container-type: inline-size;
		padding: 28px clamp(24px, 3vw, 40px) max(32px, env(safe-area-inset-bottom));
	}
	.back-button {
		display: inline-flex;
		align-items: center;
		margin-top: 28px;
		min-height: 44px;
		padding: 10px 16px;
		background: var(--color-accent);
		color: #fffaf0;
		border-radius: 8px;
		font: 0.9375rem/1.4 var(--font-ui);
		cursor: pointer;
	}
	.poem .sheet-content h2 {
		font: 500 var(--type-panel) / 1.15 var(--font-serif);
		letter-spacing: -0.015em;
	}
	.verse {
		margin-top: 24px;
		font-size: 1.125rem;
		line-height: 1.65;
	}
	.verse p + p {
		margin-top: 20px;
	}
	@media (prefers-reduced-motion: no-preference) {
		.sheet[open] {
			animation: reveal 220ms ease-out;
		}
		@keyframes reveal {
			from {
				opacity: 0;
				transform: translateX(20px);
			}
		}
	}
	@media (min-width: 821px) {
		.panel-tools .resize {
			display: none;
		}
		.top :global(.identity) {
			font-size: 1.875rem;
		}
		.top :global(.v3-header .bar) {
			padding-block: 12px 4px;
		}
	}
	@media (max-width: 820px), (pointer: coarse) {
		.corner {
			left: 16px;
			right: 16px;
			bottom: max(20px, env(safe-area-inset-bottom));
			max-width: none;
			justify-items: stretch;
		}
		.compact-player {
			grid-template-columns: 96px minmax(0, 1fr) 80px;
			gap: 8px 10px;
			align-items: center;
		}
		.compact-player .movement,
		.compact-player .touch-controls {
			display: contents;
		}
		.compact-player .room-hint {
			grid-column: 1 / -1;
			grid-row: 1;
		}
		.compact-player :global(.joystick) {
			grid-column: 1;
			grid-row: 2;
		}
		.compact-player .touch-actions {
			grid-column: 3;
			grid-row: 2;
		}
		.room-hint {
			background: #faf7edeb;
		}
		.room-hint p {
			padding: 8px 12px;
		}
		.room-hint.idle {
			background: transparent;
			border: 0;
			color: var(--color-secondary);
		}
		.room-hint.idle p {
			padding: 0;
		}
		.note {
			left: 16px;
			right: 16px;
			bottom: calc(var(--corner, 160px) + 12px);
			max-width: none;
		}
		.menu-button {
			position: fixed;
			right: 16px;
			bottom: max(20px, env(safe-area-inset-bottom));
			width: 80px;
			justify-content: center;
		}
	}
	@media (max-height: 500px) and (min-aspect-ratio: 3/2) {
		.room-hint.touch-hint {
			position: fixed;
			top: calc(var(--room-header-bottom, 64px) + 8px);
			left: 16px;
			max-width: calc(26vw - 32px);
		}
	}
	@media (max-width: 820px) {
		.sheet {
			inset: auto 0 0;
			width: 100%;
			height: clamp(50dvh, 100dvh - 164px, 75dvh);
			max-height: 75dvh;
			border-left: 0;
			border-top: 1px solid #b7bda5;
			border-radius: 18px 18px 0 0;
			box-shadow: 0 -16px 48px #25352926;
		}
		.sheet.framed {
			/* Leave the seated character in view, including on short landscape screens. */
			height: clamp(50dvh, 100dvh - 164px, 66dvh);
		}
		.sheet.compact {
			height: clamp(172px, 34dvh, 320px);
		}
		.sheet.expanded {
			height: calc(100dvh - max(12px, env(safe-area-inset-top)));
			max-height: 100dvh;
		}
		.sheet-top {
			min-height: 64px;
			padding: 12px 8px 6px 14px;
			gap: 4px;
			touch-action: none;
			user-select: none;
		}
		.sheet-top::before {
			content: '';
			position: absolute;
			top: 7px;
			left: 50%;
			transform: translateX(-50%);
			width: 38px;
			height: 4px;
			border-radius: 4px;
			background: #b7bda5;
		}
		.panel-tools button {
			display: grid;
			place-items: center;
			width: 44px;
		}
		.panel-tools button[aria-disabled='true'] {
			opacity: 0.35;
		}
		.panel-tools svg {
			display: block;
			width: 21px;
			height: 21px;
			fill: none;
			stroke: currentColor;
			stroke-width: 1.8;
			stroke-linecap: round;
			stroke-linejoin: round;
		}
		.panel-tools .close span {
			display: none;
		}
		.panel-tools .close svg {
			box-sizing: content-box;
			background: #e9ebdf;
			border-radius: 50%;
			padding: 5px;
			width: 18px;
			height: 18px;
		}
		@media (max-width: 380px) {
			.sheet-top {
				padding-inline: 6px 2px;
			}
			.sheet-top nav button {
				padding-inline: 5px;
			}
		}
		.sheet-content {
			container-type: inline-size;
			padding: 24px 20px max(28px, calc(env(safe-area-inset-bottom) + 16px));
		}
		@media (prefers-reduced-motion: no-preference) {
			@keyframes reveal {
				from {
					opacity: 0;
					transform: translateY(20px);
				}
			}
		}
	}
</style>
