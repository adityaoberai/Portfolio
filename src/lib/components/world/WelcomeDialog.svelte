<script lang="ts">
	import { onMount } from 'svelte';
	import { page as room, stationById } from '#lib/data/room.ts';
	import type { StationId } from '#lib/world/layout.ts';

	// The room loads behind the welcome, so the welcome is also its loading screen.
	let {
		status,
		ondone
	}: {
		status: 'loading' | 'ready' | 'error';
		ondone: (station?: StationId) => void;
	} = $props();

	const places = room.welcome.places.flatMap((id) => stationById[id] ?? []);

	let dialog: HTMLDialogElement;
	let entering = $state(false);
	let target: StationId | undefined;
	let saved = false;

	onMount(() => {
		// The server renders the open dialog. Upgrade it to a native modal for keyboard focus.
		dialog.close();
		dialog.showModal();
	});

	// Stay in the loaded room and save it as the visitor's view, as the /world link would.
	function save() {
		if (saved) return;
		saved = true;
		void fetch('/mode', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify('world'),
			keepalive: true
		}).catch(() => {});
	}

	function enter(station?: StationId) {
		if (entering) return;
		save();
		target = station;
		entering = true;
	}

	// An early entry waits here until the room can be used or has failed.
	$effect(() => {
		if (entering && status !== 'loading' && dialog.open) dialog.close();
	});

	function follow(event: MouseEvent, station?: StationId) {
		// Modified clicks still open the room in a new tab or window.
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
			return;
		event.preventDefault();
		enter(station);
	}

	function cancel(event: Event) {
		event.preventDefault();
		enter();
	}

	function closed() {
		// The hydration upgrade closes and reopens the dialog, and leaving the page removes it.
		if (dialog.open || !dialog.isConnected) return;
		save();
		ondone(target);
	}
</script>

<div class="shade" aria-hidden="true"></div>
<dialog
	bind:this={dialog}
	open
	aria-labelledby="welcome-title"
	aria-describedby="welcome-how"
	oncancel={cancel}
	onclose={closed}
>
	<h1 id="welcome-title">{room.title}</h1>
	<p id="welcome-how" class="how">
		{room.welcome.lead}
		<span class="keys">{room.welcome.keys}</span><span class="touch">{room.welcome.touch}</span>
	</p>
	<div data-sveltekit-preload-data="false">
		<a
			class="btn-primary enter"
			href="/world"
			aria-disabled={entering || undefined}
			onclick={(event) => follow(event)}
			>{#if entering}{room.loading.title}{:else}Enter the room <span aria-hidden="true">→</span
				>{/if}</a
		>
		<nav class="places" aria-labelledby="welcome-places">
			<p id="welcome-places">{room.welcome.placesLabel}</p>
			<ul>
				{#each places as place (place.id)}
					<li>
						<a
							href="/world#{place.id}"
							aria-disabled={entering || undefined}
							onclick={(event) => follow(event, place.id)}>{place.area}</a
						>
					</li>
				{/each}
			</ul>
		</nav>
		<p class="paper">
			<a class="prose-link" href="/index" data-sveltekit-replacestate>{room.welcome.paper}</a>
		</p>
	</div>
	<p class="sr-only" role="status">
		{entering && status === 'loading' ? room.loading.title : ''}
	</p>
</dialog>

<style>
	.shade {
		position: fixed;
		z-index: 10;
		inset: 0;
		background: #1f262050;
	}
	dialog {
		position: fixed;
		z-index: 11;
		inset: 0;
		width: min(calc(100% - 32px), 560px);
		height: fit-content;
		max-height: calc(100dvh - 32px);
		margin: auto;
		padding: clamp(24px, 6vw, 40px);
		overflow: auto;
		border: 1px solid var(--color-hairline-strong);
		border-radius: 12px;
		background: var(--color-paper);
		color: var(--color-ink);
		box-shadow: 0 20px 80px #1f262040;
	}
	dialog::backdrop {
		background: transparent;
	}
	h1 {
		font-size: clamp(1.75rem, 3vw, 2.5rem);
		font-weight: 500;
		line-height: 1.1;
		letter-spacing: -0.02em;
		text-wrap: balance;
	}
	.how {
		margin-top: 16px;
		color: var(--color-ink-soft);
	}
	/* Match the room: the joystick appears on narrow and touch screens. */
	.touch {
		display: none;
	}
	@media (max-width: 820px), (pointer: coarse) {
		.keys {
			display: none;
		}
		.touch {
			display: inline;
		}
	}
	.enter {
		display: inline-flex;
		min-height: 44px;
		align-items: center;
		margin-top: 24px;
		font: 500 var(--type-ui) / 1.4 var(--font-ui);
	}
	.places {
		margin-top: 24px;
		padding-top: 20px;
		border-top: 1px solid var(--color-hairline);
	}
	.places p {
		color: var(--color-ink-soft);
		font: 500 0.8125rem / 1.4 var(--font-ui);
	}
	.places ul {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 10px;
		padding: 0;
		list-style: none;
	}
	.places a {
		display: inline-flex;
		min-height: 44px;
		align-items: center;
		padding: 0 16px;
		border: 1px solid var(--color-hairline-strong);
		border-radius: 100px;
		background: #fffdf6;
		color: var(--color-ink);
		font: 500 var(--type-ui) / 1.2 var(--font-ui);
		text-decoration: none;
	}
	.places a:hover {
		border-color: var(--color-accent);
		color: var(--color-accent);
	}
	.paper {
		margin-top: 16px;
		font: var(--type-caption) / 1.4 var(--font-ui);
	}
	.paper a {
		display: inline-flex;
		min-height: 44px;
		align-items: center;
	}
	a[aria-disabled='true'] {
		cursor: progress;
	}
</style>
