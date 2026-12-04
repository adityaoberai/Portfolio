<script lang="ts">
	import { onMount } from 'svelte';
	import { page as room } from '#lib/data/room.ts';
	import { site } from '#lib/data/site.ts';

	// The room loads behind the welcome, so the welcome is also its loading screen.
	let { status, ondone }: { status: 'loading' | 'ready' | 'error'; ondone: () => void } = $props();

	let dialog: HTMLDialogElement;
	let entering = $state(false);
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

	function enter() {
		save();
		entering = true;
	}

	// An early entry waits here until the room can be used or has failed.
	$effect(() => {
		if (entering && status !== 'loading' && dialog.open) dialog.close();
	});

	function follow(event: MouseEvent) {
		// Modified clicks still open /world in a new tab or window.
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
			return;
		event.preventDefault();
		enter();
	}

	function cancel(event: Event) {
		event.preventDefault();
		enter();
	}

	function closed() {
		// The hydration upgrade closes and reopens the dialog, and leaving for /index removes it.
		if (dialog.open || !dialog.isConnected) return;
		save();
		ondone();
	}
</script>

<div class="shade" aria-hidden="true"></div>
<dialog
	bind:this={dialog}
	open
	aria-labelledby="welcome-title"
	aria-describedby="welcome-intro welcome-how"
	oncancel={cancel}
	onclose={closed}
>
	<h1 id="welcome-title">{room.title}</h1>
	<p id="welcome-intro">
		I'm {site.name}, {site.role}. I work on product launches, developer docs, and community
		programs.
	</p>
	<p id="welcome-how" class="how">
		{room.welcome.lead}
		<span class="keys">{room.welcome.keys}</span><span class="touch">{room.welcome.touch}</span>
	</p>
	<div class="actions" data-sveltekit-preload-data="false" data-sveltekit-replacestate="true">
		<a class="btn-primary" href="/world" aria-disabled={entering || undefined} onclick={follow}
			>{#if entering}{room.loading.title}{:else}Enter the room <span aria-hidden="true">→</span
				>{/if}</a
		>
		<a class="prose-link" href="/index">See it on paper</a>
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
		width: min(calc(100% - 32px), 540px);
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
		max-width: 19ch;
		font-size: var(--type-page);
		font-weight: 500;
		line-height: 1.08;
		letter-spacing: -0.02em;
		text-wrap: balance;
	}
	p {
		margin-top: 16px;
		color: var(--color-ink-soft);
	}
	.how {
		padding-top: 16px;
		border-top: 1px solid var(--color-hairline);
		color: var(--color-ink);
		font: var(--type-ui) / 1.5 var(--font-ui);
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
	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 20px;
		margin-top: 24px;
	}
	.actions a {
		display: inline-flex;
		min-height: 44px;
		align-items: center;
		font: 500 var(--type-ui) / 1.4 var(--font-ui);
	}
	.actions a[aria-disabled='true'] {
		cursor: progress;
	}
</style>
