<script lang="ts">
	import { onMount } from 'svelte';
	import { FINDER_FRAME } from '#lib/world/layout.ts';
	import type { RoomController } from '#lib/world/scene.ts';
	import type { Visit } from '#lib/world/visit.svelte.ts';

	let {
		room,
		visit,
		direct = false,
		onexit,
		ongallery
	}: {
		room: RoomController;
		visit: Visit;
		direct?: boolean;
		onexit?: () => void;
		ongallery?: () => void;
	} = $props();
	onMount(() => {
		if (direct) launch();
	});
	function launch() {
		shot = '';
		failed = false;
		active = true;
		dialog.showModal();
	}
	function exit() {
		if (onexit) onexit();
		else dialog.close();
	}
	let dialog: HTMLDialogElement;
	let screen = $state<HTMLCanvasElement>(null!);
	let active = $state(false);
	let shot = $state('');
	let failed = $state(false);
	let mm = $derived(visit.prime ? 35 : visit.zoom);
	const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
	let start: { x: number; y: number; yaw: number; pitch: number } | undefined;
	function move(event: PointerEvent) {
		if (!start || !screen.hasPointerCapture(event.pointerId) || shot) return;
		const scale = 23.4 / mm / (screen.clientWidth * FINDER_FRAME);
		aim(
			start.yaw + (event.clientX - start.x) * scale,
			start.pitch + (event.clientY - start.y) * scale
		);
	}
	function aim(yaw: number, pitch: number) {
		visit.yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
		visit.pitch = clamp(pitch, -0.72, 0.16);
	}
	function render(canvas: HTMLCanvasElement, frameScale: number) {
		try {
			room.compose(canvas, { frameScale, mm, yaw: visit.yaw, pitch: visit.pitch });
			failed = false;
			return true;
		} catch {
			failed = true;
			return false;
		}
	}
	$effect(() => {
		if (!active) return;
		const controller = room;
		return () => controller.putAway();
	});
	$effect(() => {
		if (!active || shot) return;
		void mm;
		void visit.yaw;
		void visit.pitch;
		const frame = requestAnimationFrame(() => render(screen, FINDER_FRAME));
		return () => cancelAnimationFrame(frame);
	});
	function shutter() {
		const photo = document.createElement('canvas');
		photo.width = 1440;
		photo.height = 960;
		if (!render(photo, 1)) return;
		shot = photo.toDataURL('image/jpeg', 0.92);
	}
</script>

{#if !direct}<button class="launch" onclick={launch}
		>Take a photo in the room <span aria-hidden="true">↗</span></button
	>{/if}
<dialog
	class:direct
	oncancel={(event) => {
		event.preventDefault();
		exit();
	}}
	bind:this={dialog}
	aria-label="Camera viewfinder"
	onclose={() => {
		active = false;
		start = undefined;
		shot = '';
	}}
>
	<div class="bar">
		<strong>X-T30 II</strong><span>{mm} mm</span>
		{#if ongallery}<button onclick={ongallery}>Gallery</button>{/if}
		<button onclick={exit}>Close ×</button>
	</div>
	{#if active}<div class="view" style:--inset={((1 - FINDER_FRAME) / 2) * 100 + '%'}>
			<canvas
				bind:this={screen}
				width="720"
				height="480"
				aria-label="Room view. Drag to compose or use the arrow buttons."
				onpointerdown={(e) => {
					screen.setPointerCapture(e.pointerId);
					start = { x: e.clientX, y: e.clientY, pitch: visit.pitch, yaw: visit.yaw };
				}}
				onpointermove={move}
				onlostpointercapture={() => (start = undefined)}
			></canvas>
			{#if shot}<img src={shot} alt="Your photograph of the room" />
			{:else}<div class="capture-frame" aria-hidden="true"></div>{/if}
		</div>
	{/if}
	<div class="controls">
		{#if failed}<p role="alert">
				The viewfinder couldn’t render. {direct
					? 'Choose Gallery to see photographs.'
					: 'Close it to return to the photo gallery.'}
			</p>
		{:else if shot}
			<p role="status">
				{visit.pin === shot
					? 'Pinned to the corkboard for this tab.'
					: 'Your photo stays in this tab unless you download it.'}
			</p>
			<div class="tools">
				<button onclick={() => (shot = '')}>Retake</button>
				<button class="light" onclick={() => (visit.pin = shot)} disabled={visit.pin === shot}
					>{visit.pin === shot ? 'Pinned' : visit.pin ? 'Replace pin' : 'Pin to corkboard'}</button
				>
				<a href={shot} download="adityas-room-{mm}mm.jpg">Download</a>
			</div>
		{:else}
			<div class="tools">
				<button aria-pressed={!visit.prime} onclick={() => (visit.prime = false)}
					>Fuji 18–55 mm</button
				>
				<button aria-pressed={visit.prime} onclick={() => (visit.prime = true)}
					>Viltrox 35 mm</button
				>
			</div>
			{#if visit.prime}<p>35 mm · f/1.7 · Fixed focal length</p>
			{:else}<label
					>18<input
						type="range"
						aria-label="Focal length in millimetres"
						min="18"
						max="55"
						step="1"
						bind:value={visit.zoom}
					/>55</label
				>{/if}
			<p>Drag to compose inside the frame</p>
			<div class="tools">
				<button aria-label="Pan left" onclick={() => aim(visit.yaw + 0.13, visit.pitch)}>←</button>
				<button aria-label="Tilt up" onclick={() => aim(visit.yaw, visit.pitch + 0.08)}>↑</button>
				<button class="shutter" aria-label="Take photo" onclick={shutter}></button>
				<button aria-label="Tilt down" onclick={() => aim(visit.yaw, visit.pitch - 0.08)}>↓</button>
				<button aria-label="Pan right" onclick={() => aim(visit.yaw - 0.13, visit.pitch)}>→</button>
			</div>
		{/if}
	</div>
</dialog>

<style>
	dialog {
		background: #1e2524;
		color: #fffbee;
		width: min(94vw, 740px);
		max-height: 94dvh;
		margin: auto;
		padding: 12px;
		border: 1px solid #606863;
		border-radius: 18px;
		font: 0.94rem/1.5 var(--font-ui);
		text-align: center;
	}
	dialog::backdrop {
		background: #121610c9;
	}
	.bar,
	.tools,
	label {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		flex-wrap: wrap;
	}
	.bar {
		justify-content: space-between;
		padding: 0 5px 8px;
		font-family: monospace;
		letter-spacing: 0.06em;
	}
	button,
	a {
		display: inline-flex;
		justify-content: center;
		align-items: center;
		padding: 6px 11px;
		min-width: 44px;
		min-height: 44px;
		border: 1px solid #89968e;
		border-radius: 8px;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}
	button:hover,
	a:hover {
		border-color: white;
	}
	button:focus-visible,
	a:focus-visible,
	input:focus-visible {
		outline: 3px solid #ffcc73;
	}
	button[aria-pressed='true'],
	.light {
		background: #faf7ed;
		color: #212722;
	}
	.launch {
		background: var(--color-accent);
		color: var(--color-paper);
		margin: 16px 0 0;
		gap: 16px;
		font: 500 1rem var(--font-ui);
		padding-inline: 18px;
	}
	.view {
		position: relative;
		margin: 0 auto 14px;
		max-width: min(100%, 78dvh);
		overflow: hidden;
		border-radius: 5px;
	}
	.capture-frame {
		position: absolute;
		inset: var(--inset);
		box-shadow:
			0 0 0 1px #fffbee,
			0 0 0 100vmax rgb(6 12 14 / 64%);
		outline: 1px solid rgb(15 22 20 / 60%);
		outline-offset: 1px;
		pointer-events: none;
	}
	canvas,
	img {
		width: 100%;
		display: block;
		touch-action: none;
		cursor: grab;
	}
	img {
		position: absolute;
		inset: 0;
		cursor: default;
	}
	p,
	label {
		margin: 10px auto;
		min-height: 28px;
		font-size: 0.875rem;
		color: #e1e6df;
	}
	input {
		width: 70%;
		accent-color: #ecd4a8;
		min-height: 36px;
	}
	.shutter {
		background: #e25447;
		border-radius: 50%;
		width: 56px;
		height: 56px;
		border: 3px solid #ede8de;
		box-shadow: inset 0 0 0 3px #272725;
	}
	@media (max-width: 380px) {
		dialog {
			font-size: 0.82rem;
			padding: 9px;
		}
		button,
		a {
			padding-inline: 7px;
		}
	}

	dialog.direct[open] {
		position: fixed;
		inset: 0;
		display: grid;
		align-items: center;
		grid-template-rows: auto 1fr auto;
		gap: 10px;
		width: 100%;
		height: 100dvh;
		max-width: none;
		max-height: none;
		border: 0;
		border-radius: 0;
		margin: 0;
		padding: max(10px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right))
			max(14px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left));
	}
	.direct .bar {
		justify-content: flex-end;
		gap: 10px;
		flex-wrap: nowrap;
		padding: 0;
		letter-spacing: 0;
	}
	.direct .bar strong {
		margin-right: auto;
	}
	.direct .view {
		margin: 0 auto;
		width: 100%;
		max-width: min(100%, calc((100dvh - 310px) * 1.5));
	}
	.direct .controls {
		width: 100%;
		max-width: 580px;
		justify-self: center;
	}
	@media (orientation: landscape) {
		dialog.direct[open] {
			grid-template-columns: 1fr clamp(275px, 38%, 375px);
			grid-template-rows: auto 1fr;
		}
		.direct .bar {
			grid-column: 1/-1;
		}
		.direct .view {
			max-width: min(100%, calc((100dvh - 88px) * 1.5));
		}
		.direct .controls {
			font-size: 0.82rem;
		}
		.direct .controls button {
			padding-inline: 7px;
		}
	}
	@media (max-height: 400px) {
		.direct p,
		.direct label {
			margin: 4px auto;
		}
	}
</style>
