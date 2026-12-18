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
		<span class="lead">{room.welcome.lead}</span>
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
		background: linear-gradient(0deg, #23372620, transparent 60%);
	}
	dialog {
		position: fixed;
		z-index: 11;
		inset: 0 auto 0 max(24px, 3vw);
		margin: auto 0;
		width: min(370px, 36vw);
		height: fit-content;
		max-height: calc(100dvh - 32px);
		padding: 22px;
		overflow: auto;
		border: 1px solid var(--color-hairline-strong);
		border-radius: 18px;
		background: var(--color-paper);
		color: var(--color-ink);
		box-shadow: 0 10px 38px #2337241a;
	}
	dialog::backdrop {
		background: transparent;
	}
	h1 {
		font-size: clamp(1.45rem, 2vw, 1.8rem);
		font-weight: 500;
		line-height: 1.1;
		letter-spacing: -0.02em;
		text-wrap: balance;
	}
	.how {
		font: 0.96rem/1.45 var(--font-ui);
		margin-top: 10px;
		color: var(--color-ink-soft);
	}
	.touch {
		display: none;
	}
	.enter,
	.places a,
	.paper a {
		display: inline-flex;
		min-height: 44px;
		align-items: center;
	}
	.enter {
		margin-top: 14px;
		font: 500 var(--type-ui) / 1.4 var(--font-ui);
	}
	.places {
		padding-top: 12px;
		margin-top: 14px;
		border-top: 1px solid var(--color-hairline);
	}
	.places p {
		color: var(--color-ink-soft);
		font: 500 0.8125rem/1.4 var(--font-ui);
	}
	.places ul {
		display: flex;
		flex-wrap: wrap;
		gap: 2px 14px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.places a {
		color: var(--color-accent);
		text-decoration: underline;
		text-underline-offset: 4px;
		font: 500 0.93rem/1.2 var(--font-ui);
	}
	.places a:hover {
		text-decoration-thickness: 2px;
	}
	.paper {
		font: var(--type-caption) / 1.4 var(--font-ui);
	}
	a[aria-disabled='true'] {
		cursor: progress;
	}
	@media (max-width: 820px), (pointer: coarse) {
		.keys {
			display: none;
		}
		.touch {
			display: inline;
		}
	}
	@media (max-width: 960px) {
		dialog {
			inset: auto 0 0;
			margin: auto;
			width: min(100%, 540px);
			max-width: 100%;
			max-height: 54dvh;
			padding: 14px 16px max(10px, env(safe-area-inset-bottom));
			border-radius: 18px 18px 0 0;
		}
		h1 {
			font-size: 1.38rem;
		}
		.how {
			font-size: 0.89rem;
			line-height: 1.35;
			margin-top: 6px;
		}
		dialog > div {
			display: flex;
			align-items: center;
			flex-wrap: wrap;
			gap: 0 12px;
			margin-top: 10px;
		}
		.enter {
			margin-top: 0;
			padding: 8px 12px;
			font-size: 0.92rem;
		}
		.paper {
			font-size: 0.88rem;
		}
		.places {
			order: 3;
			width: 100%;
			margin-top: 10px;
			padding-top: 6px;
		}
		.places p,
		.lead {
			position: absolute;
			clip-path: inset(50%);
			width: 1px;
			height: 1px;
			overflow: hidden;
		}
		.places ul {
			justify-content: center;
			gap: 0 12px;
		}
		.places a {
			font-size: 0.86rem;
		}
	}
	@media (max-width: 360px) {
		dialog {
			padding: 12px;
		}
		.enter,
		.paper,
		.places a {
			font-size: 0.8125rem;
		}
		.places ul {
			gap: 0 9px;
		}
	}
	@media (max-height: 500px) and (orientation: landscape) and (max-width: 960px) {
		dialog {
			inset: 0 auto 0 0;
			width: 45%;
			max-height: 100dvh;
			border-radius: 0 16px 16px 0;
		}
	}
</style>
