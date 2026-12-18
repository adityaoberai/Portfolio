<script lang="ts">
	import { onMount } from 'svelte';
	import { games } from '#lib/data/games.ts';
	import Slab from './Slab.svelte';

	let {
		item,
		close,
		reduced
	}: {
		item: { title: string; image: string; caption: string; game: boolean };
		close: () => void;
		reduced: boolean;
	} = $props();
	let dialog: HTMLDialogElement;
	const game = $derived(games.find((g) => g.title === item.title));
	let back = $state(false);
	onMount(() => dialog.showModal());
</script>

<dialog bind:this={dialog} class:still={reduced} aria-label={item.title} onclose={close}>
	<button class="close" onclick={() => dialog.close()}>Put back ×</button>
	{#if item.game && game}
		<button
			class="jacket"
			class:handheld={game.platform === 'Nintendo Switch'}
			class:back
			aria-label={back ? 'Show front cover' : 'Show back cover'}
			onclick={() => (back = !back)}
		>
			{#if back}
				<span style:border-color={game.spine}>
					<small>{item.caption}</small>
					<strong>{item.title}</strong>
					{game.note}
				</span>
			{:else}<img src={item.image} alt={item.title} />{/if}
		</button>
		<button onclick={() => (back = !back)}>Turn over ↻</button>
	{:else}
		<Slab name={item.title} image={item.image} caption={item.caption} inspect {reduced} />
	{/if}
</dialog>

<style>
	dialog {
		margin: auto;
		max-height: 94dvh;
		width: min(92vw, 390px);
		background: #faf7ed;
		color: var(--color-ink);
		border: 1px solid #d2cec2;
		border-radius: 16px;
		padding: 12px 20px 20px;
		text-align: center;
	}
	dialog::backdrop {
		background: #101810ac;
	}
	button {
		display: block;
		cursor: pointer;
		min-height: 44px;
		color: var(--color-accent);
		font: 500 1rem var(--font-ui);
		margin: auto;
	}
	.close {
		margin-right: 0;
	}
	.jacket {
		width: min(95%, 38dvh);
		aspect-ratio: 2/3;
		display: grid;
		box-shadow:
			-5px 1px 0 #25282a,
			0 14px 38px #31271738;
		margin: 12px auto 18px;
		border-radius: 6px;
		background: #212624;
		overflow: hidden;
	}
	.jacket.handheld {
		aspect-ratio: 8 / 13;
	}
	.jacket span {
		display: flex;
		flex-direction: column;
		text-align: left;
		gap: 14px;
		border-block: 14px solid;
		padding: 8% 10%;
		color: #fffcf1;
		font: 1rem/1.45 var(--font-ui);
	}
	.jacket strong {
		font:
			500 1.65rem/1.12 Georgia,
			serif;
	}
	.jacket img {
		min-height: 0;
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	@media (prefers-reduced-motion: no-preference) {
		dialog:not(.still) .jacket img,
		dialog:not(.still) .jacket span {
			animation: pull 0.25s ease-out;
		}
	}
	@keyframes pull {
		from {
			transform: perspective(700px) rotateY(-45deg) scale(0.9);
			opacity: 0.6;
		}
	}
	@media (max-height: 600px) {
		.jacket {
			width: min(100%, 260px);
		}
	}
</style>
