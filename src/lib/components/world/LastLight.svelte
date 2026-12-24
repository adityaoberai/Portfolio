<script lang="ts">
	import { onMount } from 'svelte';
	import { begin, draw, step, walks } from '#lib/world/last-light.ts';
	import { printSrc } from '#lib/data/photography.ts';
	let { close }: { close: () => void } = $props();
	let dialog: HTMLDialogElement;
	let canvas: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D;
	let level = $state(0);
	let mode = $state<'ready' | 'playing' | 'paused' | 'photo'>('ready');
	let score = $state(0);
	let run = begin(0);
	let frame = 0;
	let last = 0;
	const held = new Map<string, number>();
	function loop(now: number) {
		if (mode !== 'playing') return;
		const direction = Math.sign([...held.values()].reduce((a, b) => a + b, 0));
		let elapsed = Math.min((now - last) / 1000, 0.065);
		last = now;
		while (elapsed > 0) {
			const dt = Math.min(elapsed, 1 / 120);
			elapsed -= dt;
			if (step(run, direction, dt)) {
				mode = 'photo';
				held.clear();
				break;
			}
		}
		score = run.shots.size;
		draw(ctx, run);
		if (mode === 'playing') frame = requestAnimationFrame(loop);
	}
	function pause() {
		held.clear();
		cancelAnimationFrame(frame);
		if (mode === 'playing') mode = 'paused';
	}
	function play() {
		if (mode === 'playing') return;
		if (mode === 'photo') {
			level = (level + 1) % walks.length;
			run = begin(level);
			score = 0;
		}
		mode = 'playing';
		dialog.focus({ preventScroll: true });
		last = performance.now();
		frame = requestAnimationFrame(loop);
	}
	function press(id: string, dir: number) {
		if (mode === 'photo') return;
		if (mode !== 'playing') play();
		if (!dir) run.buffer = 0.14;
		else held.set(id, dir);
	}
	const controls = [
		['←', 'Move left', -1],
		['→', 'Move right', 1],
		['A', 'Jump', 0]
	] as const;
	const keys: Record<string, number> = {
		ArrowLeft: -1,
		KeyA: -1,
		ArrowRight: 1,
		KeyD: 1,
		ArrowUp: 0,
		KeyW: 0,
		Space: 0
	};
	function keydown(e: KeyboardEvent) {
		if (e.ctrlKey || e.altKey || e.metaKey) return;
		if (e.code === 'KeyP') {
			if (!e.repeat) {
				if (mode === 'playing') pause();
				else if (mode === 'paused') play();
			}
			return;
		}
		if (e.code === 'Enter' && e.target === dialog) {
			if (!e.repeat) play();
			return;
		}
		if (!(e.code in keys)) return;
		if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return;
		e.preventDefault();
		if (e.repeat) return;
		if (mode === 'photo' && e.code === 'Space') play();
		else press(e.code, keys[e.code]);
	}
	onMount(() => {
		dialog.showModal();
		dialog.focus();
		ctx = canvas.getContext('2d')!;
		draw(ctx, run);
		window.addEventListener('blur', pause);
		document.addEventListener('visibilitychange', pause);
		return () => {
			pause();
			window.removeEventListener('blur', pause);
			document.removeEventListener('visibilitychange', pause);
		};
	});
</script>

<dialog
	aria-label="Last Light"
	bind:this={dialog}
	tabindex="-1"
	onclose={close}
	onkeydown={keydown}
	onkeyup={(e) => held.delete(e.code)}
>
	<header>
		<button onclick={() => dialog.close()}>← Room</button><strong>LAST LIGHT</strong>
		<button
			disabled={mode === 'ready' || mode === 'photo'}
			onclick={() => (mode === 'playing' ? pause() : play())}
			>{mode === 'paused' ? 'Resume' : 'Pause'}</button
		>
	</header>
	<div class="console">
		<div class="grip left" aria-hidden="true"><i></i><b>✚</b></div>
		<div class="screen">
			<canvas
				width="384"
				height="216"
				bind:this={canvas}
				aria-label="Jump across the rooftops to the camera sign. Collect gold frames along the way."
			></canvas>
			{#if mode === 'photo'}
				<section class="reward" aria-live="polite">
					<img src={printSrc(walks[level].photo)} alt={walks[level].caption} />
					<div>
						<small>{level === 2 ? 'WALK COMPLETE' : 'PHOTO ' + (level + 1) + ' / 3'}</small>
						<h2>{walks[level].caption}</h2>
						<button onclick={play}>{level === 2 ? 'Play again' : 'Next walk →'}</button>
					</div>
				</section>
			{:else if mode !== 'playing'}
				<section class="title">
					<small>BENGALURU &nbsp; / &nbsp; 3 PHOTO WALKS</small>
					<h2>{mode === 'ready' ? 'Last Light' : 'Paused'}</h2>
					<button onclick={play}>{mode === 'ready' ? 'Start walk →' : 'Resume walk'}</button>
				</section>
			{:else}
				<div class="hud">
					<span>0{level + 1} · {walks[level].name}</span><span
						>▣ {score}/{Math.floor(walks[level].roofs.length / 2)}</span
					>
				</div>
			{/if}
		</div>
		<div class="grip right" aria-hidden="true"><b>✤</b><i></i></div>
	</div>
	<footer>
		{#each controls as [symbol, label, dir] (label)}
			<button
				aria-label={label}
				disabled={mode === 'photo'}
				onpointerdown={(e) => {
					e.preventDefault();
					e.currentTarget.setPointerCapture(e.pointerId);
					press(String(e.pointerId), dir);
				}}
				onlostpointercapture={(e) => held.delete(String(e.pointerId))}
				onclick={(e) => {
					if (e.detail === 0) press(label, dir);
				}}
				onblur={() => held.delete(label)}
				onkeyup={() => held.delete(label)}>{symbol}{dir === 0 ? ' · Jump' : ''}</button
			>
		{/each}
	</footer>
	<p>Reach the camera sign. Gold frames are a bonus.</p>
	<p class="keys">← → to move · Space to jump · P to pause</p>
</dialog>

<style>
	dialog {
		width: min(96vw, 106dvh, 910px);
		max-width: none;
		max-height: 98dvh;
		margin: auto;
		padding: 0 0 8px;
		border: 0;
		background: transparent;
		color: #fff9ec;
		outline: none;
		font: 600 15px system-ui;
		user-select: none;
	}
	dialog::backdrop {
		background: #12171ce8;
		backdrop-filter: blur(5px);
	}
	header,
	footer,
	.console,
	.hud {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	header {
		margin-bottom: 10px;
	}
	strong,
	small {
		letter-spacing: 0.14em;
	}
	button {
		cursor: pointer;
		color: inherit;
		border: 0;
		background: #ffffff17;
		border-radius: 30px;
		font: inherit;
		padding: 0 16px;
		min-height: 44px;
		touch-action: none;
	}
	button:focus-visible {
		outline: 3px solid #fc4;
		outline-offset: 2px;
	}
	button:disabled {
		opacity: 0.42;
		cursor: default;
	}
	.console {
		background: #131319;
		padding: 1.4% 0;
		border-radius: 6% / 12%;
		box-shadow:
			0 7px 0 #09090b,
			0 19px 32px #0007;
		align-items: stretch;
		container-type: inline-size;
	}
	.grip {
		width: 12%;
		margin: -1.4% 0;
		display: flex;
		align-items: center;
		justify-content: space-evenly;
		flex-direction: column;
		color: #23232c;
		font: 700 6cqw/1 system-ui;
		box-shadow: inset 1px -5px 3px #0003;
	}
	.left {
		background: linear-gradient(115deg, #34daef, #00c3e3 45%, #009dc8);
		border-radius: 50% 2% 2% 50% / 14% 2% 2% 14%;
	}
	.right {
		background: linear-gradient(115deg, #ff6261, #ff4554 45%, #ec3145);
		border-radius: 2% 50% 50% 2% / 2% 14% 14% 2%;
	}
	i {
		width: 59%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: #303038;
		box-shadow:
			0 3px 2px #0006,
			inset 0 0 0 4px #181820,
			inset 0 5px 2px #777;
	}
	.screen {
		position: relative;
		width: 73%;
		overflow: hidden;
		border-radius: 5px;
		container-type: inline-size;
	}
	canvas {
		width: 100%;
		height: auto;
		display: block;
		image-rendering: pixelated;
	}
	section,
	.hud {
		position: absolute;
		inset: 0;
	}
	section {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 3cqw;
		text-align: center;
		background: #19143162;
		text-shadow: 0 2px 4px #191532;
	}
	.title {
		flex-direction: column;
	}
	h2 {
		margin: 0;
		color: #fff6da;
		font:
			bold italic 14cqw/1 Georgia,
			serif;
		letter-spacing: -0.06em;
		text-shadow:
			0 0.7cqw #9c4037,
			0 1.2cqw #262039;
	}
	small {
		font: bold 3cqw monospace;
	}
	section button {
		background: #ffdc7a;
		color: #282037;
		box-shadow: 0 4px #a24b39;
		min-height: clamp(40px, 8cqw, 50px);
		font-size: clamp(14px, 3.1cqw, 21px);
	}
	.reward {
		background: #232137;
		padding: 4%;
		gap: 5%;
		text-align: left;
	}
	.reward img {
		width: 49%;
		max-height: 94%;
		object-fit: contain;
		border: 1.3cqw solid #fffae3;
		transform: rotate(-4deg);
	}
	.reward h2 {
		font-size: 5cqw;
		text-shadow: none;
		letter-spacing: -0.025em;
		margin: 2cqw 0 4cqw;
	}
	.hud {
		align-items: start;
		padding: 2%;
		font: bold 3.15cqw monospace;
	}
	.hud span {
		background: #1c1c32eb;
		border-radius: 4px;
		padding: 1% 2%;
	}
	footer {
		margin: 24px 0 12px;
		gap: 12px;
		justify-content: flex-start;
	}
	footer button {
		font-size: 1.3rem;
		min-height: 56px;
		min-width: 68px;
		background: #41444a;
		box-shadow: 0 4px #151624;
	}
	footer button:last-child {
		margin-left: auto;
		background: #ffda78;
		color: #271e30;
		font-size: 1rem;
	}
	button:active {
		transform: translateY(2px);
	}
	p {
		text-align: center;
		margin: 8px 0;
		font-size: 14px;
		font-weight: 500;
	}
	.keys {
		opacity: 0.8;
	}
	@media (pointer: fine) and (min-width: 761px) {
		footer {
			display: none;
		}
		.console {
			margin-bottom: 28px;
		}
	}
	@media (max-width: 650px) and (orientation: portrait) {
		dialog {
			width: 96vw;
		}
		.grip {
			display: none;
		}
		.screen {
			width: 97%;
			margin: auto;
		}
		.console {
			border-radius: 10px;
		}
		.keys {
			display: none;
		}
	}
	@media (orientation: landscape) and (max-height: 550px) {
		dialog {
			width: min(98vw, 161dvh);
		}
		header {
			margin: 0 0 4px;
		}
		p,
		.keys {
			display: none;
		}
		.grip {
			visibility: hidden;
		}
		.console {
			background: none;
			box-shadow: none;
		}
		.screen {
			border: 3px solid #17151b;
		}
		footer {
			position: absolute;
			inset: auto 0 12px;
			pointer-events: none;
			flex-direction: column;
			align-items: start;
			gap: 8px;
			margin: 0;
		}
		footer button {
			pointer-events: auto;
			min-width: 11%;
			min-height: 46px;
			padding: 0 8px;
		}
		footer button:last-child {
			position: absolute;
			right: 0;
			bottom: 0;
			font-size: 13px;
		}
	}
</style>
