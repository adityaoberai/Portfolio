<script lang="ts">
	import { projects, projectPagePath } from '#lib/data/projects.ts';
	import type { Visit } from '#lib/world/visit.svelte.ts';
	let { visit }: { visit: Visit } = $props();
	const current = $derived(projects[visit.project % projects.length]);
</script>

<div class="laptop">
	<div class="display">
		<label
			>Projects
			<select data-row="projects" aria-label="Project on the laptop" bind:value={visit.project}>
				{#each projects as project, i (project.slug)}<option value={i}>{project.name}</option
					>{/each}
			</select>
		</label>
		<div aria-live="polite" data-content-type="project" data-content-id={'project-' + current.slug}>
			<h3>{current.name}</h3>
			<small>{current.technologies.slice(0, 3).join(' · ')}</small>
			<p>{current.overview}</p>
			<p>{current.outcome}</p>
			<a href={current.detail ? projectPagePath(current.slug) : '/projects#' + current.slug}
				>Open project →</a
			>
		</div>
	</div>
</div>

<style>
	.laptop {
		border-radius: 13px 13px 3px 3px;
		border: 9px solid #343738;
		position: relative;
		margin: 22px 4px 28px;
		color: #fffcf0;
		background: #1a302b;
		box-shadow: 0 10px 16px #231c1324;
	}
	.laptop::after {
		content: '';
		position: absolute;
		height: 7px;
		bottom: -13px;
		left: -14px;
		right: -14px;
		border-radius: 2px 2px 12px 12px;
		background: linear-gradient(#b6b7b2, #80827b);
	}
	.display {
		padding: 10px 14px 6px;
	}
	label {
		display: flex;
		align-items: center;
		font: 0.9rem monospace;
		gap: 12px;
		border-bottom: 1px solid #8aa69880;
		margin-bottom: 12px;
	}
	select {
		font: 500 1rem var(--font-ui);
		color: #f3cf92;
		background: #1a302b;
		min-width: 0;
		flex: 1;
		min-height: 44px;
		border: 0;
	}
	h3 {
		font-size: 1.4rem;
		margin: 6px 0;
		color: inherit;
	}
	small {
		font: 0.81rem/1.4 monospace;
		color: #b1d8c5;
	}
	p {
		margin: 6px 0;
		font: 1rem/1.5 var(--font-ui);
	}
	a {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		color: #f3cf92;
		font: 500 1rem var(--font-ui);
	}
	select:focus-visible,
	a:focus-visible {
		outline: 2px solid #fff;
	}
</style>
