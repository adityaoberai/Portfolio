<script lang="ts">
	import { onMount, tick } from 'svelte';
	import {
		begin,
		draw,
		step,
		walks,
		FRAME_POINTS,
		WALK_POINTS,
		MAX_LIVES
	} from '#lib/world/last-light.ts';
	import { printSrc } from '#lib/data/photography.ts';
	let { close }: { close: () => void } = $props();
	let dialog: HTMLDialogElement;
	let canvas: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D;
	let level = $state(0);
	let mode = $state<'ready' | 'playing' | 'paused' | 'photo' | 'complete' | 'over'>('ready');
	let backToRoom = $state<HTMLButtonElement>();
	let score = $state(0);
	let lives = $state(MAX_LIVES);
	let frames = $state(0);
	let recovering = $state(false);
	const frameCount = $derived(Math.floor(walks[level].roofs.length / 2));
	const finalWalk = $derived(level === walks.length - 1);
	const ended = $derived(mode === 'photo' || mode === 'complete' || mode === 'over');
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
				mode = run.complete ? 'photo' : 'over';
				held.clear();
				break;
			}
		}
		score = run.score;
		frames = run.shots.size;
		lives = run.lives;
		recovering = run.respawn > 0;
		if (recovering) held.clear();
		draw(ctx, run);
		if (mode === 'playing') frame = requestAnimationFrame(loop);
	}
	// The native close event arrives a frame after focus returns. Resume the
	// room in the same turn so a quick second E reaches the console.
	function exitGame() {
		dialog.close();
		close();
	}
	function pause() {
		held.clear();
		cancelAnimationFrame(frame);
		if (mode === 'playing') mode = 'paused';
	}
	function play() {
		if (mode === 'playing') return;
		if (mode === 'photo' && finalWalk) {
			mode = 'complete';
			void tick().then(() => backToRoom?.focus({ preventScroll: true }));
			return;
		}
		if (ended) {
			const restart = mode === 'over' || mode === 'complete';
			level = restart ? 0 : level + 1;
			run = restart ? begin(0) : begin(level, score, lives);
			score = run.score;
			lives = run.lives;
			frames = 0;
			recovering = false;
			draw(ctx, run);
		}
		mode = 'playing';
		dialog.focus({ preventScroll: true });
		last = performance.now();
		frame = requestAnimationFrame(loop);
	}
	function press(id: string, dir: number) {
		if (ended || recovering) return;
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
			if (!e.repeat) {
				if (mode === 'complete') exitGame();
				else play();
			}
			return;
		}
		if (!(e.code in keys)) return;
		if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return;
		e.preventDefault();
		if (e.repeat) return;
		if (ended && e.code === 'Space') {
			if (mode === 'complete') exitGame();
			else play();
		} else press(e.code, keys[e.code]);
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
	oncancel={(event) => {
		event.preventDefault();
		exitGame();
	}}
	onkeydown={keydown}
	onkeyup={(e) => held.delete(e.code)}
>
	<header>
		<button onclick={exitGame}>← Room</button><strong>LAST LIGHT</strong>
		<button
			disabled={mode === 'ready' || ended}
			onclick={() => (mode === 'playing' ? pause() : play())}
			>{mode === 'paused' ? 'Resume' : 'Pause'}</button
		>
	</header>
	<div class="console">
		<div class="grip left" aria-hidden="true">
			<span class="minus"></span><i></i>
			<div class="cluster arrows"><b></b><b></b><b></b><b></b></div>
			<span class="capture"></span>
		</div>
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
						<small>PHOTO {level + 1} / {walks.length}</small>
						<h2>{walks[level].caption}</h2>
						<div class="tally">{score} pts · {frames}/{frameCount} frames</div>
						<button onclick={play}>{finalWalk ? 'Finish →' : 'Next walk →'}</button>
					</div>
				</section>
			{:else if mode === 'complete'}
				<section class="title completion" aria-live="polite">
					<small>ALL {walks.length} WALKS COMPLETE</small>
					<h2>Thank you for playing!</h2>
					<div class="final-score">Final score: {score} pts</div>
					<div class="finish-actions">
						<button bind:this={backToRoom} onclick={exitGame}>Back to room</button>
						<button class="replay" onclick={play}>Play again</button>
					</div>
				</section>
			{:else if mode === 'over'}
				<section class="title" aria-live="polite">
					<small>WALK {level + 1} / {walks.length} · {score} POINTS</small>
					<h2>Game over</h2>
					<button onclick={play}>Restart from walk 1</button>
				</section>
			{:else if mode !== 'playing'}
				<section class="title">
					<small
						>{mode === 'ready'
							? walks.length + ' PHOTO WALKS · ' + MAX_LIVES + ' LIVES'
							: walks[level].name.toUpperCase() + ' · ' + score + ' PTS'}</small
					>
					<h2>{mode === 'ready' ? 'Last Light' : 'Paused'}</h2>
					<button onclick={play}>{mode === 'ready' ? 'Start walk →' : 'Resume walk'}</button>
				</section>
			{:else}
				<div class="hud">
					<span>0{level + 1} · {walks[level].name}</span>
					<span>{score} pts &nbsp; ▣ {frames}/{frameCount}</span>
					<span aria-label={lives + ' lives'} class="lives"
						>{'♥'.repeat(lives)}{'♡'.repeat(MAX_LIVES - lives)}</span
					>
				</div>
				{#if recovering}<div class="lost" role="status">Life lost · {lives} left</div>{/if}
			{/if}
		</div>
		<div class="grip right" aria-hidden="true">
			<span class="plus"></span>
			<div class="cluster"><b>X</b><b>Y</b><b>A</b><b>B</b></div>
			<i></i><span class="home"></span>
		</div>
	</div>
	{#if mode !== 'complete'}
		<footer>
			{#each controls as [symbol, label, dir] (label)}
				<button
					aria-label={label}
					disabled={ended}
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
		<p>
			{#if mode === 'photo'}{frames === frameCount
					? 'All frames collected. ' + (lives === MAX_LIVES ? 'Full lives!' : 'One life restored!')
					: 'Collect every frame in a walk to recover a life.'}
			{:else if mode === 'over'}You finished {level} of {walks.length} walks.
			{:else if mode === 'playing' && level >= 3}Time your jumps on the moving yellow platforms.
			{:else}Reach the camera for {WALK_POINTS} pts. Each gold frame adds {FRAME_POINTS}.{/if}
		</p>
		<p class="keys">← → to move · Space to jump · P to pause</p>
	{/if}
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
		position: relative;
		justify-content: space-evenly;
		flex-direction: column;
		padding-block: 2% 5%;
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
	.cluster {
		width: 81%;
		aspect-ratio: 1;
		position: relative;
	}
	.cluster b {
		display: grid;
		place-items: center;
		position: absolute;
		width: 34%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: linear-gradient(145deg, #45454b, #212126);
		color: #f9f7f5;
		border: 1px solid #15151b;
		box-shadow:
			inset 0 1px 1px #fff3,
			0 0.25cqw 0.2cqw #0007;
		font: 600 1.65cqw/1 system-ui;
	}
	.cluster b:first-child {
		left: 33%;
		top: 0;
	}
	.cluster b:nth-child(2) {
		left: 0;
		top: 33%;
	}
	.cluster b:nth-child(3) {
		right: 0;
		top: 33%;
	}
	.cluster b:last-child {
		bottom: 0;
		left: 33%;
	}
	.arrows b::before {
		content: '';
		width: 42%;
		aspect-ratio: 1;
		background: #b2b1b5;
		clip-path: polygon(50% 8%, 100% 92%, 0 92%);
	}
	.arrows b:nth-child(2)::before {
		transform: rotate(-90deg);
	}
	.arrows b:nth-child(3)::before {
		transform: rotate(90deg);
	}
	.arrows b:last-child::before {
		transform: rotate(180deg);
	}
	.grip span {
		position: absolute;
		background: #22222a;
		box-shadow: 0 0.12cqw 0.15cqw #0005;
	}
	.minus,
	.plus {
		width: 19%;
		height: 1.45%;
		top: 7%;
		right: 12%;
		border-radius: 1px;
	}
	.plus {
		left: 12%;
	}
	.plus::after {
		content: '';
		position: absolute;
		background: inherit;
		inset: 0;
		transform: rotate(90deg);
	}
	.home,
	.capture {
		width: 21%;
		aspect-ratio: 1;
		bottom: 10%;
	}
	.home {
		left: 16%;
		border-radius: 50%;
		border: 0.29cqw solid #808087;
	}
	.capture {
		right: 16%;
		border-radius: 15%;
	}
	.capture::after {
		content: '';
		position: absolute;
		inset: 17%;
		border-radius: 50%;
		background: #121217;
	}
	i {
		width: 57%;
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
	.completion {
		background: linear-gradient(180deg, #241d3ad9, #191632ef);
		gap: 2.5cqw;
		padding: 4cqw;
	}
	.completion h2 {
		font-size: 9cqw;
		line-height: 1.04;
	}
	.final-score {
		color: #ffdd8c;
		font: 600 3.5cqw/1.4 monospace;
	}
	.finish-actions {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 2.5cqw;
		margin-top: 1cqw;
	}
	.finish-actions button {
		padding-inline: 3.5cqw;
		white-space: nowrap;
	}
	.finish-actions .replay {
		background: #ffffff18;
		color: #fff6da;
		box-shadow: none;
	}
	.reward {
		background: #232137;
		padding: 4%;
		gap: 5%;
		text-align: left;
	}
	.reward img {
		max-width: 48%;
		max-height: 94%;
		width: auto;
		height: auto;
		object-fit: contain;
		border: 1.3cqw solid #fffae3;
		transform: rotate(-4deg);
	}
	.reward h2 {
		font-size: 5cqw;
		text-shadow: none;
		letter-spacing: -0.025em;
		margin: 1.5cqw 0;
	}
	.reward > div {
		width: 47%;
	}
	.tally {
		font: 600 3.1cqw/1.4 monospace;
		color: #ffdd8c;
		margin-bottom: 2.3cqw;
	}
	.hud .lives {
		color: #ff8886;
		letter-spacing: 0.2em;
		font-family: system-ui;
		line-height: 1;
	}
	.lost {
		position: absolute;
		top: 40%;
		left: 50%;
		transform: translate(-50%, -50%);
		font-size: 3.6cqw;
		color: #fff6dd;
		background: #251e35;
		padding: 2% 4%;
		border-radius: 5px;
		white-space: nowrap;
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
