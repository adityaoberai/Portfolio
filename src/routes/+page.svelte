<script lang="ts">
	import { afterNavigate, goto } from '$app/navigation';
	import PageMeta from '#lib/components/PageMeta.svelte';
	import WorldView from '#lib/components/world/WorldView.svelte';
	import IndexView from '#lib/components/index/IndexView.svelte';
	import { stationId } from '#lib/world/journey.ts';

	let { data } = $props();

	afterNavigate(({ to, shallow, type }) => {
		// Opening a room panel is a shallow navigation, not a visit to a station link.
		if (shallow && type === 'goto') return;
		// World already handles station fragments when it is the saved view.
		if (!to || data.mode === 'world' || !stationId(to.url.hash.slice(1))) return;
		const room = new URL(to.url);
		room.pathname = '/world';
		room.searchParams.set('keep-mode', '1');
		void goto(room, { replace: true });
	});
</script>

<PageMeta path="/" />
{#if data.mode === 'index'}
	<IndexView />
{:else}
	<!-- Every homepage arrival in room mode gets a welcome; explicit station links bypass it. -->
	<WorldView welcome returning={data.mode === 'world'} />
{/if}
