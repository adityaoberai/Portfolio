<script lang="ts">
	import { contactVisibility } from '#lib/contact-visibility.ts';
	import PageMeta from '#lib/components/PageMeta.svelte';
	import StickyNote from '#lib/components/StickyNote.svelte';
	import PageIntro from '#lib/components/PageIntro.svelte';
	import Row from '#lib/components/Row.svelte';
	import { site } from '#lib/data/site.ts';
	import { socialLinks, sponsorLink } from '#lib/data/links.ts';
	import { pexelsProfile } from '#lib/data/photography.ts';
	import { collection } from '#lib/data/collection.ts';

	const domain = (url: string) => new URL(url).hostname.replace(/^www\./, '');
	const rows = [
		...socialLinks.map(({ name, handle, url }) => ({
			meta: name,
			title: `@${handle}`,
			subtitle: domain(url),
			href: url
		})),
		{
			meta: 'Writing',
			title: 'The newsletter',
			subtitle: 'oberai.blog',
			href: 'https://oberai.blog'
		},
		{ meta: 'Photos', title: 'Pexels archive', subtitle: 'pexels.com', href: pexelsProfile },
		{
			meta: 'Cards',
			title: 'Collectr showcase',
			subtitle: 'getcollectr.com',
			href: collection.showcaseUrl
		},
		{ meta: 'Support', title: 'GitHub Sponsors', subtitle: 'github.com', href: sponsorLink }
	];
</script>

<PageMeta
	title="Contact"
	description="Get in touch with Aditya Oberai for speaking invitations, consulting, and community collaborations."
	path="/contact"
/>

<div class="v3-page" data-contact-section="contact_page">
	<div class="hello">
		<div>
			<PageIntro title="Say hello." station="door">
				<p>
					Whether it's a speaking invitation, a consulting question, or a community collaboration,
					my inbox is open. And I actually read it.
				</p>
			</PageIntro>

			<p class="mail" use:contactVisibility={{ section: 'contact_page' }}>
				<a href="mailto:{site.email}">{site.email}</a>
			</p>
			<p class="also">
				<a href="mailto:{site.email}?subject=Speaking invitation">Speaking invitation ↗</a>
				<a href="/resume">Resume (PDF) →</a>
			</p>
		</div>
		<StickyNote />
	</div>
	<section class="v3-section" aria-labelledby="online-title">
		<h2 id="online-title"><span class="n">01</span>Find me online</h2>
		<div class="list">
			{#each rows as row (row.href)}
				<Row meta={row.meta} title={row.title} subtitle={row.subtitle} href={row.href} external />
			{/each}
		</div>
	</section>
</div>

<style>
	.hello {
		display: grid;
		align-items: center;
		padding-bottom: 36px;
	}
	@media (min-width: 880px) {
		.hello {
			grid-template-columns: minmax(0, 1fr) minmax(360px, 39%);
			column-gap: 6%;
			padding-top: 32px;
		}
	}
	.hello > div {
		min-width: 0;
	}
	.mail {
		overflow-wrap: anywhere;
		font-size: clamp(24px, 3vw, 32px);
	}
	.mail a,
	.also a {
		color: var(--color-accent);
		text-decoration: underline;
		text-underline-offset: 5px;
	}
	.also {
		display: flex;
		flex-wrap: wrap;
		gap: 0 28px;
		margin: 12px 0 40px;
	}
	.also a {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
	}
	.list {
		max-width: 760px;
		margin-top: 16px;
		border-top: 1px solid var(--color-hairline);
	}
</style>
