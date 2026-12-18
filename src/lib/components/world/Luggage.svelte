<script lang="ts">
	import { onMount } from 'svelte';
	import { talks } from '#lib/data/talks.ts';
	import { photographs, printSrc } from '#lib/data/photography.ts';
	import type { Visit } from '#lib/world/visit.svelte.ts';
	import { externalLinkAttrs } from '#lib/external-links.ts';
	let { visit, close }: { visit: Visit; close: () => void } = $props();
	const tags = [
		{ city: 'Toronto', code: 'YYZ', event: '' },
		{ city: 'Yokohama', code: 'YOK', event: 'DevRelCon Yokohama' },
		{ city: 'London', code: 'LON', event: 'DevRelCon London' },
		{ city: 'Atlanta', code: 'ATL', event: 'RenderATL' }
	];
	const tag = $derived(tags[visit.city % tags.length]);
	const talk = $derived(talks.find((t) => t.event === tag.event));
	const link = $derived(talk?.recording ?? talk?.slides);
	const photos = photographs.filter((p) => ['38499057', '38185278'].includes(p.id));
	let dialog: HTMLDialogElement;
	onMount(() => dialog.showModal());
</script>

<dialog bind:this={dialog} aria-label="Suitcase" onclose={close}>
	<header>
		<h2>Luggage tags</h2>
		<button onclick={() => dialog.close()}>Close ×</button>
	</header>
	<div class="tags">
		{#each tags as stop, i (stop.city)}
			<button aria-pressed={stop === tag} onclick={() => (visit.city = i)}>{stop.city}</button>
		{/each}
	</div>
	<article aria-live="polite">
		<div class="stub"><strong>{tag.code}</strong> {tag.city}</div>
		{#if talk}
			<small>{talk.event} · {talk.year}</small>
			<h3>{talk.title}</h3>
			<p>{talk.description}</p>
			{#if link}<a href={link} {...externalLinkAttrs(link)}
					>{talk.recording ? 'Watch the talk' : 'See the slides'} ↗</a
				>{/if}
			{#if tag.city === 'Atlanta'}<a href="/projects/relief-atl">Explore Relief ATL →</a>{/if}
		{:else}
			<p>Two frames from Toronto</p>
			<div class="prints">
				{#each photos as photo (photo.id)}
					<a href={photo.href} {...externalLinkAttrs(photo.href)}
						><img src={printSrc(photo.id)} alt={photo.title} /></a
					>
				{/each}
			</div>
			<a href="/photography">More photographs →</a>
		{/if}
	</article>
</dialog>

<style>
	dialog {
		width: min(92vw, 470px);
		margin: auto;
		max-height: 92dvh;
		padding: 20px;
		border-radius: 16px;
		border: 0;
		background: #ece7d9;
		color: var(--color-ink);
	}
	dialog::backdrop {
		background: #15221aba;
	}
	header,
	.tags,
	.prints,
	.stub {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 6px;
	}
	button,
	a {
		display: flex;
		align-items: center;
		min-height: 44px;
		font: 500 0.92rem var(--font-ui);
		cursor: pointer;
		color: var(--color-accent);
	}
	.tags {
		flex-wrap: wrap;
		margin-block: 14px;
	}
	.tags button {
		border: 1px solid #887e68;
		flex: 1;
		padding: 6px 9px;
		justify-content: center;
		border-radius: 6px;
	}
	button[aria-pressed='true'] {
		background: #28493d;
		color: white;
	}
	article {
		background: #fffdf5;
		padding: 18px;
		box-shadow: 0 6px 12px #3e251415;
		border-radius: 4px;
	}
	.stub {
		border-bottom: 2px dashed #c8b992;
		margin-bottom: 12px;
		padding-bottom: 10px;
		font: 1.1rem monospace;
	}
	strong {
		letter-spacing: 0.1em;
		font: bold 2rem monospace;
	}
	h3 {
		margin: 8px 0;
		font-size: 1.25rem;
	}
	.prints a {
		width: 49%;
		margin: 10px 0;
	}
	img {
		width: 100%;
		aspect-ratio: 2/3;
		object-fit: cover;
	}
</style>
