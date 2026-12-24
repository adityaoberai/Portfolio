<script lang="ts">
	import { externalLinkAttrs, linkDestinationId } from '#lib/external-links.ts';
	// Renders a station's panel from src/lib/data/world.ts: title, lead, then its
	// blocks in order, then links. No copy lives here.
	import type { StationId } from '#lib/world/layout.ts';
	import { panels, stationById } from '#lib/data/room.ts';
	import PhotoGallery from '#lib/components/PhotoGallery.svelte';
	import BengaluruTime from '#lib/components/BengaluruTime.svelte';
	import { CARD_IMAGE_HEIGHT, CARD_IMAGE_WIDTH } from '#lib/data/collection.ts';
	import type { Artifact } from '#lib/data/artifacts.ts';
	import Slab from './Slab.svelte';
	import Portrait from '#lib/components/Portrait.svelte';

	import type { RoomController } from '#lib/world/scene.ts';
	import type { Visit } from '#lib/world/visit.svelte.ts';
	import Viewfinder from './Viewfinder.svelte';
	import Laptop from './Laptop.svelte';
	import NotebookNote from './NotebookNote.svelte';
	import Inspection from './Inspection.svelte';
	let {
		id,
		room,
		visit,
		reduced,
		sound,
		toggleSound
	}: {
		id: StationId;
		room?: RoomController;
		visit: Visit;
		reduced: boolean;
		sound: boolean;
		toggleSound: () => void;
	} = $props();
	let inspecting = $state<{ title: string; caption: string; image: string; game: boolean }>();
	function inspect(title: string, image: string, caption: string, game = false) {
		if (game) visit.lastGame = title;
		else visit.lastCard = title;
		inspecting = { title, image, caption, game };
	}
	const station = $derived(stationById[id]);
	const panel = $derived(panels[id]);
	const blocks = $derived(panel?.blocks ?? []);
	const external = (href: string) => /^(https?:|mailto:)/.test(href);
</script>

{#snippet fill(text: string)}
	{#each text.split('{time}') as part, i (i)}{#if i}<BengaluruTime />{/if}{part}{/each}
{/snippet}

{#snippet itemLink(href: string | undefined, label: string)}
	{#if href}<a class="item-link" {href} {...externalLinkAttrs(href)}
			>{label} {external(href) ? '↗' : '→'}</a
		>{/if}
{/snippet}

{#snippet cardImage(card: Artifact)}
	<img
		src={card.image}
		alt={card.imageAlt ?? card.title}
		loading="lazy"
		decoding="async"
		width={CARD_IMAGE_WIDTH}
		height={CARD_IMAGE_HEIGHT}
	/>
{/snippet}

{#if station && panel}
	<h2 id="station-title">{panel.title}</h2>
	{#if panel.lead}<p class="lead">
			{@render fill(panel.lead)}
		</p>{/if}

	{#if id === 'camera' && room}
		<Viewfinder {room} {visit} />
	{:else if id === 'window' && room}
		<div class="weather">
			{#if visit.rainOverride === null}
				<p class="conditions" role="status">
					{#if visit.localRain === undefined}Checking Bengaluru weather…
					{:else if visit.localRain === null}Bengaluru weather unavailable. You can still set the
						rain.
					{:else}
						{visit.localRain ? 'Rain' : 'No rain'} in Bengaluru ·
						<a href="https://open-meteo.com/" {...externalLinkAttrs('https://open-meteo.com/')}
							>Open-Meteo</a
						>
					{/if}
				</p>
			{:else}
				<button class="automatic" onclick={() => (visit.rainOverride = null)}
					>Use Bengaluru weather</button
				>
			{/if}
			<button aria-pressed={visit.rain} onclick={() => (visit.rainOverride = !visit.rain)}
				>Rain on the glass · {visit.rain ? 'On' : 'Off'}</button
			>
			<button aria-pressed={sound} onclick={toggleSound}
				>Rain sounds · {sound ? 'On' : 'Off'}</button
			>
		</div>
	{:else if id === 'corkboard' && visit.pin}
		<figure class="postcard">
			<img alt="Your photograph of the room" src={visit.pin} />
			<figcaption>
				Your pinned photo
				<a href={visit.pin} download="adityas-room.jpg">Download</a>
				<button onclick={() => (visit.pin = '')}>Unpin</button>
			</figcaption>
		</figure>
	{/if}
	{#if inspecting}<Inspection
			item={inspecting}
			{reduced}
			close={() => (inspecting = undefined)}
		/>{/if}
	{#each blocks as block, b (b)}
		{#if block.type === 'items'}
			{#if block.heading}<h3 class="subhead">{block.heading}</h3>{/if}
			{#if block.style === 'list'}
				<ul class="entries">
					{#each block.artifacts as item (item.id)}
						<li data-content-type={item.type} data-content-id={item.id}>
							{#if block.show.date && item.date}<span class="date">{item.date}</span>{/if}
							<h3>{item.title}</h3>
							{#if block.show.context && item.context}<p class="kicker">{item.context}</p>{/if}
							{#if block.show.description && item.description}<p>{item.description}</p>{/if}
							{#if block.show.link}{@render itemLink(
									item.link,
									block.linkLabel ?? item.externalLabel ?? 'Take a look'
								)}{/if}
						</li>
					{/each}
				</ul>
			{:else if block.style === 'pages'}
				{#if block.artifacts[0]?.type === 'essay'}
					{@const count = block.artifacts.length}
					{@const index = visit.essay % count}
					{@const entry = block.artifacts[index]}
					<div class="notebook" class:still={reduced}>
						<div class="turn">
							<button
								aria-label="Previous essay"
								onclick={() => (visit.essay = (index + count - 1) % count)}>←</button
							>
							<span>Essay {index + 1} / {count}</span>
							<button aria-label="Next essay" onclick={() => (visit.essay = (index + 1) % count)}
								>→</button
							>
						</div>
						<div aria-live="polite">
							{#key entry.id}
								<div class="leaf" data-content-type={entry.type} data-content-id={entry.id}>
									<span class="date">{entry.date}</span>
									<h3>{entry.title}</h3>
									<p>{entry.description}</p>
									{@render itemLink(entry.link, 'Read essay')}
								</div>
							{/key}
						</div>
						<NotebookNote />
					</div>
				{:else}<ol class="pages">
						{#each block.artifacts as item (item.id)}
							<li data-content-type={item.type} data-content-id={item.id}>
								{#if block.show.date && item.date}<span class="date">{item.date}</span>{/if}
								{#if block.show.link && item.link}<a
										href={item.link}
										{...externalLinkAttrs(item.link)}><h3>{item.title}</h3></a
									>{:else}<h3>{item.title}</h3>{/if}
								{#if block.show.context && item.context}<p class="kicker">{item.context}</p>{/if}
								{#if block.show.description && item.description}<p>{item.description}</p>{/if}
							</li>
						{/each}
					</ol>{/if}
			{:else if block.style === 'pins'}
				<ul class="pins">
					{#each block.artifacts as item (item.id)}
						<li data-content-type={item.type} data-content-id={item.id}>
							{#if block.show.date && item.date}<span class="date">{item.date}</span>{/if}
							<h3>{item.title}</h3>
							{#if block.show.description && item.description}<p>{item.description}</p>{/if}
							{#if block.show.context && item.context}<p class="who">
									{item.type === 'community' ? `For: ${item.context}` : item.context}
								</p>{/if}
							{#if block.show.link}{@render itemLink(
									item.link,
									block.linkLabel ?? 'Read more'
								)}{/if}
						</li>
					{/each}
				</ul>
			{:else if block.style === 'badges'}
				<ul class="badges">
					{#each block.artifacts as item (item.id)}
						<li data-content-type={item.type} data-content-id={item.id}>
							<span class="badge-head"
								>{[block.show.context && item.context, block.show.date && item.date]
									.filter(Boolean)
									.join(' · ') || item.type}</span
							>
							<h3>{item.title}</h3>
							{#if block.show.description && item.description}<p>{item.description}</p>{/if}
							{#if block.show.link}{@render itemLink(
									item.link,
									block.linkLabel ?? item.externalLabel ?? 'Take a look'
								)}{/if}
						</li>
					{/each}
				</ul>
			{:else if block.style === 'photos'}
				<PhotoGallery photos={block.artifacts} scope={`station-${id}`} panel />
			{:else if block.style === 'cards'}
				<ul class="cards">
					{#each block.artifacts as card (card.id)}
						<li data-content-type={card.type} data-content-id={card.id}>
							<figure>
								{#if card.image}
									<button
										class="pick"
										class:last={visit.lastCard === card.title}
										aria-label={'Inspect ' + card.title}
										onclick={() => inspect(card.title, card.image!, card.context ?? card.title)}
									>
										{@render cardImage(card)}
									</button>
								{:else}{@render cardImage(card)}{/if}
								<figcaption>
									<strong>{card.title}</strong>
									{#if block.show.context && card.context}<span>{card.context}</span>{/if}
									{#if block.show.description && card.description}<span>{card.description}</span
										>{/if}
								</figcaption>
							</figure>
						</li>
					{/each}
				</ul>
			{/if}
		{:else if block.type === 'feature'}
			{#if id === 'desk' && block.artifact.type === 'project'}
				<Laptop {visit} />
			{:else if block.style === 'aside'}
				<p
					class="aside"
					data-content-type={block.artifact.type}
					data-content-id={block.artifact.id}
				>
					<strong>{block.artifact.title}</strong>{#if block.artifact.description}: {block.artifact
							.description}{/if}
					{@render itemLink(
						block.link,
						block.linkLabel ?? block.artifact.externalLabel ?? 'Take a look'
					)}
				</p>
			{:else}
				<div
					class="feature"
					data-content-type={block.artifact.type}
					data-content-id={block.artifact.id}
				>
					{#if block.kicker}<p class="kicker">{block.kicker}</p>{/if}
					<h3>{block.artifact.title}</h3>
					<p>{block.artifact.description} {block.artifact.context ?? ''}</p>
					{#if block.linkLabel}{@render itemLink(block.link, block.linkLabel)}{/if}
				</div>
			{/if}
		{:else if block.type === 'slab'}
			<div class="slab-row">
				<Slab
					name={block.artifact.title}
					caption={block.caption ?? block.artifact.context}
					image={block.artifact.image}
					alt={block.artifact.imageAlt}
				/>
			</div>
		{:else if block.type === 'profile'}
			<div class="reflection">
				{#if block.portrait !== false}<Portrait width={120} />{/if}
				<p>{@render fill(block.text)}</p>
			</div>
		{:else if block.type === 'text'}
			<p class="text">{@render fill(block.text)}</p>
		{:else if block.type === 'tags'}
			<p class="exif">
				{#each block.tags as tag (tag)}<span>{tag}</span>{/each}
			</p>
		{:else if block.type === 'list'}
			{#if block.heading}<h3 class="subhead" data-row={block.row} tabindex="-1">
					{block.heading}
				</h3>{/if}
			{#if block.items.every((item) => item.image)}
				<ul
					class="cards covers"
					class:games={block.row === 'games'}
					class:objects={block.images === 'objects'}
				>
					{#each block.items as item (item.title)}
						<li>
							<figure>
								{#if block.row === 'games'}
									<button
										class="pick"
										class:last={visit.lastGame === item.title}
										aria-label={'Inspect ' + item.title}
										onclick={() => inspect(item.title, item.image!, item.text, true)}
									>
										<img src={item.image} alt="" loading="lazy" />
									</button>
								{:else}
									<img
										src={item.image}
										alt={block.images === 'objects' ? item.title : 'Cover of ' + item.title}
										loading="lazy"
									/>
								{/if}
								<figcaption><strong>{item.title}</strong><span>{item.text}</span></figcaption>
							</figure>
						</li>
					{/each}
				</ul>
			{:else}
				<ul class="entries">
					{#each block.items as item (item.title)}
						<li><p><strong>{item.title}</strong>: {item.text}</p></li>
					{/each}
				</ul>
			{/if}
		{:else if block.type === 'facts'}
			{#if block.heading}<h3 class="subhead">{block.heading}</h3>{/if}
			<dl class="now">
				{#each block.rows as row (row.label)}
					<div>
						<dt>{row.label}</dt>
						<dd>
							{#if row.href}<a href={row.href} {...externalLinkAttrs(row.href)}>{row.text}</a
								>{:else}{row.text}{/if}
						</dd>
					</div>
				{/each}
			</dl>
		{:else if block.type === 'contact'}
			{#if block.email}<p class="mail"><a href="mailto:{block.email}">{block.email}</a></p>{/if}
			<ul class="elsewhere">
				{#each block.places as place (place.label)}
					<li>
						<a href={place.href} {...externalLinkAttrs(place.href)}
							><span>{place.label}</span><span class="detail">{place.detail} ↗</span></a
						>
					</li>
				{/each}
			</ul>
		{:else if block.type === 'links'}
			<div class="links inline">
				{#each block.links as link (link.href + link.label)}
					<a href={link.href} {...externalLinkAttrs(link.href)}
						>{link.label} {link.external ? '↗' : '→'}</a
					>
				{/each}
			</div>
		{/if}
	{/each}

	{#if panel.links.length}
		<div class="links">
			{#each panel.links as link (link.href + link.label)}
				<a
					href={link.href}
					{...externalLinkAttrs(link.href)}
					data-content-type={id === 'door' ? undefined : 'section'}
					data-content-id={id === 'door' ? undefined : linkDestinationId(link.href)}
					data-content-action="open_section"
					data-contact-method={link.href === 'https://oberai.blog' ? 'newsletter' : undefined}
					>{link.label} {link.external ? '↗' : '→'}</a
				>
			{/each}
		</div>
	{/if}
{/if}

<style>
	.weather,
	.turn,
	.postcard figcaption {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 8px;
		font: 500 0.92rem var(--font-ui);
	}
	.weather {
		margin-top: 18px;
		justify-content: start;
	}
	.weather button,
	.turn button,
	.postcard button,
	.postcard a {
		display: inline-grid;
		place-items: center;
		min-height: 44px;
		min-width: 44px;
		cursor: pointer;
		color: var(--color-accent);
	}
	.weather button {
		padding: 6px 12px;
		border: 1px solid #8c9a90;
		border-radius: 10px;
	}
	.weather .conditions,
	.weather .automatic {
		min-height: 44px;
		align-content: center;
		width: 100%;
		color: var(--color-secondary);
		line-height: 1.5;
	}
	.weather .conditions a,
	.weather .automatic {
		color: var(--color-accent);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.weather .automatic {
		justify-items: start;
		border: none;
		padding: 0;
	}
	.weather button[aria-pressed='true'] {
		background: var(--color-accent);
		color: white;
	}
	.postcard {
		background: #fffdf6;
		padding: 12px;
		margin: 24px 2px 12px;
		box-shadow: 0 5px 18px #3b301d29;
		transform: rotate(-1deg);
	}
	.postcard img {
		width: 100%;
		aspect-ratio: 3/2;
	}
	.notebook {
		margin-top: 20px;
		background:
			linear-gradient(90deg, #bd745d80 1px, transparent 1px) 16px 0/100% 100% no-repeat,
			repeating-linear-gradient(#fffdf5 0 27px, #c8d6ce 27px 28px);
		border-radius: 2px 8px 8px 2px;
		border-left: 5px solid #3d6959;
		box-shadow:
			0 3px #e0d9c4,
			0 5px #f6f3de,
			0 10px 20px #32250a21;
		padding: 6px 14px 16px 28px;
	}
	.turn button {
		font-size: 1.35rem;
	}
	.leaf {
		padding-top: 10px;
		transform-origin: left;
	}
	.leaf h3 {
		font-size: 1.45rem;
		margin: 4px 0 0;
		line-height: 28px;
	}
	.leaf p {
		line-height: 28px;
		margin-top: 0;
	}
	.pick {
		display: block;
		width: 100%;
		cursor: zoom-in;
		border-radius: 5px;
	}
	.pick.last {
		outline: 2px solid var(--color-accent);
		outline-offset: 3px;
	}
	.pick:focus-visible {
		outline: 3px solid #9d3930;
		outline-offset: 4px;
	}
	@media (prefers-reduced-motion: no-preference) {
		.notebook:not(.still) .leaf {
			animation: turn 0.3s ease-out;
		}
	}
	@keyframes turn {
		from {
			transform: perspective(640px) rotateY(-32deg);
			opacity: 0.2;
		}
	}

	h2 {
		margin-top: 0;
		font-size: var(--type-panel);
		font-weight: 500;
		letter-spacing: -0.015em;
		line-height: 1.18;
	}
	.lead {
		margin: 16px 0 8px;
		font-size: var(--type-lead);
		line-height: 1.6;
		color: #525a48;
	}
	h3 {
		font-size: 20px;
		line-height: 1.3;
	}
	.entries,
	.pages {
		margin: 20px 0 0;
		padding: 0;
		list-style: none;
		border-top: 1px solid #dedbcf;
	}
	.entries li,
	.pages li {
		padding: 16px 0;
		border-bottom: 1px solid #dedbcf;
	}
	.entries p,
	.pages p {
		margin-top: 6px;
		font-size: var(--type-body);
		line-height: 1.55;
		color: #5a604f;
	}
	.kicker,
	.date {
		display: block;
		font:
			var(--type-meta) / 1.5 var(--font-ui),
			sans-serif;
		letter-spacing: normal;
		text-transform: none;
		color: #69705d;
	}
	.pages li {
		background: repeating-linear-gradient(transparent 0 27px, #e7e1cf 27px 28px);
		padding-left: 12px;
		border-left: 2px solid #d9a88f;
	}
	.pages a:hover h3,
	.entries a:hover {
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.entries a,
	.aside a {
		display: inline-block;
		margin-top: 6px;
		color: #304e42;
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.aside {
		margin-top: 18px;
		font-size: var(--type-caption);
		line-height: 1.55;
		color: #5a604f;
	}
	.exif {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 14px;
	}
	.exif span {
		padding: 4px 8px;
		border: 1px solid #cfd2c1;
		border-radius: 3px;
		font: var(--type-meta) / 1.4 var(--font-ui);
		color: #4d5645;
	}
	.pins {
		display: grid;
		gap: 14px;
		margin: 20px 0 0;
		padding: 0;
		list-style: none;
	}
	.pins li {
		position: relative;
		padding: 16px 16px 14px;
		background: #fbf3d9;
		border: 1px solid #e6d9ae;
		box-shadow: 0 2px 0 #d9c99b;
		transform: rotate(-0.6deg);
	}
	.pins li:nth-child(even) {
		transform: rotate(0.5deg);
		background: #f3f5e8;
		border-color: #d9dfc3;
	}
	.pins li::before {
		content: '';
		position: absolute;
		top: -5px;
		left: 50%;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: #c23b3b;
	}
	.pins p {
		margin-top: 6px;
		font-size: var(--type-caption);
		line-height: 1.5;
		color: #5a604f;
	}
	.pins .who {
		font-style: italic;
	}
	.pins a,
	.badges a {
		display: inline-block;
		margin-top: 8px;
		color: #304e42;
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.badges {
		display: grid;
		gap: 12px;
		margin: 20px 0 0;
		padding: 0;
		list-style: none;
	}
	.badges li {
		padding: 0 16px 14px;
		background: #fffdf6;
		border: 1px solid #d8d4c2;
		border-radius: 8px;
		overflow: hidden;
	}
	.badge-head {
		display: block;
		margin: 0 -16px 12px;
		padding: 8px 16px;
		background: #304e42;
		color: #fffaf0;
		font:
			var(--type-meta) / 1.5 var(--font-ui),
			sans-serif;
		letter-spacing: normal;
		text-transform: none;
	}
	.reflection {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 16px;
		align-items: start;
		margin-top: 20px;
	}
	.reflection :global(img) {
		width: 120px;
		height: 120px;
		object-fit: cover;
		filter: saturate(0.8);
	}
	.reflection p {
		font-size: var(--type-body);
		line-height: 1.6;
		color: #4f5746;
	}
	.subhead {
		margin-top: 24px;
		font-size: var(--type-lead);
	}
	.now {
		margin: 18px 0 0;
		border-top: 1px solid #dedbcf;
	}
	.now div {
		display: grid;
		grid-template-columns: 120px 1fr;
		gap: 12px;
		padding: 12px 0;
		border-bottom: 1px solid #dedbcf;
	}
	.now dt {
		padding-top: 3px;
		font:
			var(--type-meta) / 1.5 var(--font-ui),
			sans-serif;
		letter-spacing: normal;
		text-transform: none;
		color: #69705d;
	}
	.now dd {
		margin: 0;
		font-size: var(--type-body);
		line-height: 1.5;
	}
	.now a {
		color: inherit;
		text-decoration: underline;
		text-decoration-color: #b9bda8;
		text-underline-offset: 4px;
	}
	.mail {
		margin-top: 14px;
		font-size: 22px;
	}
	.mail a {
		color: #304e42;
		text-decoration: underline;
		text-underline-offset: 5px;
	}
	.elsewhere {
		margin: 18px 0 0;
		padding: 0;
		list-style: none;
		border-top: 1px solid #dedbcf;
	}
	.elsewhere a {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		min-height: 44px;
		align-items: center;
		border-bottom: 1px solid #dedbcf;
	}
	.elsewhere a:hover span:first-child {
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.detail {
		font:
			13px system-ui,
			sans-serif;
		color: #606456;
	}
	@media (max-width: 420px) {
		.now div {
			grid-template-columns: 1fr;
			gap: 4px;
		}
	}
	.feature {
		margin-top: 24px;
		padding: 20px 0;
		border-top: 1px solid #dedbcf;
		border-bottom: 1px solid #dedbcf;
	}
	.entries + .feature {
		margin-top: 0;
		border-top: 0;
	}
	.feature h3 {
		font-size: var(--type-item);
	}
	.feature p {
		margin-top: 10px;
		font-size: var(--type-body);
		line-height: 1.6;
		color: #5a604f;
	}
	.text {
		margin-top: 16px;
		font-size: var(--type-body);
		line-height: 1.6;
		color: #4f5746;
	}
	.item-link {
		display: inline-block;
		margin-top: 6px;
		color: #304e42;
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.links.inline {
		flex-direction: row;
		flex-wrap: wrap;
		gap: 4px 20px;
		margin-top: 12px;
	}
	.slab-row {
		display: flex;
		justify-content: center;
		margin: 24px 0 8px;
	}
	.cards {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		max-width: 360px;
		gap: 16px;
		margin: 14px 0 0;
		padding: 0;
		list-style: none;
	}
	.cards figure {
		margin: 0;
	}
	.cards img {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 63 / 88;
		object-fit: cover;
		border-radius: 4.5% / 3.2%;
		background: #e8e2cc;
		box-shadow: 0 6px 14px #2a3f3a26;
	}
	.cards figcaption {
		margin-top: 8px;
		font-size: var(--type-caption);
		line-height: 1.4;
		color: #5a604f;
	}
	.cards figcaption {
		font-family: var(--font-ui);
	}
	.cards strong {
		display: block;
		font-size: var(--type-caption);
		font-weight: 600;
		color: #2c3328;
	}
	.cards span {
		display: block;
	}
	.cards.covers {
		grid-template-columns: repeat(3, minmax(0, 1fr));
		max-width: none;
	}
	.objects img {
		aspect-ratio: 1;
		object-fit: contain;
		padding: 8%;
		background: #fffdf6;
		border-radius: 4px;
	}
	.covers:not(.objects) img {
		aspect-ratio: 2 / 3;
		border-radius: 2px;
	}
	.covers.games img {
		aspect-ratio: auto 7 / 10;
		object-fit: contain;
		border-radius: 4px;
		box-shadow:
			-2px 1px 0 #292c32,
			0 5px 10px #2a3f3a29;
	}
	.links {
		display: flex;
		flex-direction: column;
		gap: 10px;
		margin-top: 22px;
	}
	.links a {
		padding: 6px 0;
		color: #304e42;
		text-decoration: underline;
		text-underline-offset: 5px;
	}
	@media (max-width: 520px) {
		.cards.covers {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
