// ─────────────────────────────────────────────────────────────────────────────
// THE ROOM'S CONTENT. Edit this file to change what World says and shows.
//
// page        Title, welcome, hints, menu, loading and failure copy. The welcome
//             shows `keys` on desktop and `touch` where the joystick appears.
// stations    The objects you can inspect. Order here = order in the menu and
//             numbering (01, 02, …). `hidden: true` switches one off: it leaves
//             the menu and can't be clicked, but stays in the room as decor.
// panel       What opens when a station is inspected: a title, an optional
//             lead, then any number of `blocks`, stacked in order, then
//             `links`. Mix blocks freely; any station can use any block.
// curiosities One-line notes on the small objects. The ones you walk up to have
//             `use`, the hint shown while standing beside them. The bed opens a
//             `poem`; the gramophone plays `music`, a SoundCloud playlist.
//
// BLOCKS (see the `Block` type below for every option)
//   items    A list of artifacts. `style`: 'list' | 'pages' | 'pins' | 'badges'
//            | 'photos' | 'cards'. `items` takes artifact ids and/or queries such as
//            { type: 'photo', limit: 6 } or { type: 'talk', featured: true }.
//            `show` toggles description / date / context / link per item;
//            `linkLabel` sets the link text, `linkTo` where it goes ('external',
//            'page', or 'either'); `heading` adds a subheading.
//   feature  One artifact, as a highlighted 'card' or an inline 'aside'.
//   slab     A graded card slab for a collectible, showing its card image.
//            Cards themselves (names, sets, images) live in collection.ts.
//   profile  Portrait beside a paragraph.
//   text     A paragraph. `{time}` becomes the current time in Bengaluru.
//   tags     A row of small labels.
//   list     Titled points ({ title, text }).
//   facts    Label / value rows, optionally linked.
//   contact  An email address and a list of places.
//   links    A row of links, anywhere in the panel.
//
// Run `npm run content` to list every artifact id and query field. Facts
// (projects, talks, essays, photos, …) live in their own files in this folder;
// this file only chooses and frames them. A typo in an id or an empty query
// fails the build and `npm test` with a message naming the station and block.
// Positions and 3D objects live in src/lib/world/ (layout.ts, build.ts).
// ─────────────────────────────────────────────────────────────────────────────

import type { ArtifactType, World } from './artifacts';
import type { SectionId } from './sections';
import type { CuriosityId, StationId } from '../world/layout';
import { about } from './about';
import { books } from './books';
import { games, gameCover } from './games';
import { collection } from './collection';
import { socialLinks, sponsorLink } from './links';
import { now } from './now';
import { appwriteCareer } from './profile';
import { cameraBody, cameraLenses, cameraPhotos, pexelsProfile } from './photography';
import { site } from './site';
import { talks } from './talks';
import { workThemes } from './work';

/** An artifact id, or a query over artifacts (fields combine with AND). */
export type Pick =
	| string
	| {
			type?: ArtifactType;
			world?: World;
			/** Matches the artifact's context: a work theme, talk event, photo place, … */
			context?: string;
			featured?: boolean;
			/** Skip this many matches first. */
			offset?: number;
			limit?: number;
	  };

/** A link. Omit `href` to link to the station's section. */
export interface Link {
	label: string;
	href?: string;
}

export type ItemStyle = 'list' | 'pages' | 'pins' | 'badges' | 'photos' | 'cards';

/** Where an item's link goes: its external source, its page on this site, or whichever exists. */
export type LinkTo = 'external' | 'page' | 'either';

export type Block =
	| {
			type: 'items';
			style: ItemStyle;
			items: Pick[];
			heading?: string;
			/** Which parts of each item to show. Defaults suit each style. */
			show?: { description?: boolean; date?: boolean; context?: boolean; link?: boolean };
			/** Text for each item's link; defaults to the item's own label or "Take a look". */
			linkLabel?: string;
			/** Defaults: 'page' for pins, 'external' for list and badges, 'either' otherwise. */
			linkTo?: LinkTo;
	  }
	| {
			type: 'feature';
			item: string;
			style?: 'card' | 'aside';
			kicker?: string;
			linkLabel?: string;
			/** Defaults to 'external'. */
			linkTo?: LinkTo;
	  }
	| { type: 'slab'; item: string; caption?: string }
	| { type: 'profile'; text: string; portrait?: boolean }
	| { type: 'text'; text: string }
	| { type: 'tags'; tags: string[] }
	| {
			type: 'list';
			heading?: string;
			/** With images, the items show in a grid: book covers (2:3, cropped) or
			 * objects (square, whole image on a light ground). */
			items: { title: string; text: string; image?: string }[];
			images?: 'covers' | 'objects';
			row?: 'books' | 'games';
	  }
	| { type: 'facts'; heading?: string; rows: { label: string; text: string; href?: string }[] }
	| { type: 'contact'; email?: string; places: { label: string; detail: string; href: string }[] }
	| { type: 'links'; links: Link[] };

export interface Panel {
	/** Replaces the default "01 / Desk & computer · Work & build" line. */
	eyebrow?: string;
	title: string;
	/** Supports `{time}`. */
	lead?: string;
	blocks: Block[];
	/** Links at the bottom of the panel. */
	links?: Link[];
}

export interface StationConfig {
	id: StationId;
	/** Name of the object, e.g. "Desk & computer". */
	object: string;
	/** Used in "Inspect the …" and announcements. */
	short: string;
	/** What the object stands for, e.g. "Work & build". */
	area: string;
	world: World;
	/** One line in the menu. */
	summary: string;
	/** Deep page the station links to. */
	section: SectionId;
	hidden?: boolean;
	panel: Panel;
}

export interface WorldConfig {
	page: {
		description: string;
		eyebrow: string;
		title: string;
		// The welcome's how-to sentence and its links into the room. `places` are station ids,
		// labelled with each station's `area`; picking one enters the room and walks there.
		welcome: {
			lead: string;
			keys: string;
			touch: string;
			placesLabel: string;
			places: StationId[];
			// A quiet text link to On paper (`/index`) under the places.
			paper: string;
		};
		hint: {
			idleKicker: string;
			idleTitle: string;
			idleKeys: string;
			idleTouch: string;
			nearKeys: string;
			nearTouch: string;
		};
		menuTitle: string;
		menuFoot: string;
		indexLink: string;
		loading: { title: string; text: string };
		failed: { title: string; text: string };
	};
	stations: StationConfig[];
	curiosities: Record<CuriosityId, Curiosity>;
}

export interface Curiosity {
	label: string;
	line: string;
	// For something you walk up to (the bed, the gramophone): the hint card while
	// beside it, "Press E <keys>" or, on touch screens, `touch`.
	use?: Hint;
	// A poem that pops up instead of the note (the bed's). The menu's list of
	// little things shows `line` and a button to read it.
	poem?: Poem;
	// Music it plays instead of showing the note (the gramophone's): SoundCloud's player shows
	// over the hint card until it's used again, or Stop. The menu's list has a button too.
	music?: Music;
}

export interface Hint {
	title: string;
	keys: string;
	touch: string;
}

// What the gramophone plays: a public SoundCloud playlist link, and the hint shown beside it while the music is on.
export interface Music {
	soundcloud: string;
	stop: Hint;
}

export interface Poem {
	title: string;
	author: string;
	stanzas: string[][];
	// Lines starting with this are set in bold.
	bold?: string;
}

export const world: WorldConfig = {
	page: {
		description:
			"Come spend a minute in Aditya Oberai's world. A small, warm room to explore, with the same story on paper a click away.",
		eyebrow: "Aditya's room · Bengaluru",
		title: "Hi, I'm Aditya. Welcome to my world :)",
		welcome: {
			lead: 'Everything I do lives somewhere in this room.',
			keys: 'Click the floor to walk or an object to look closer. You can also use WASD or the arrow keys to move and E to interact.',
			touch: 'Tap the floor to walk around, and tap anything to look at it up close.',
			placesLabel: 'Or go straight to',
			places: ['desk', 'notebook', 'corkboard', 'camera', 'mirror', 'door'],
			paper: 'Or read it on paper'
		},
		hint: {
			idleKicker: 'Start anywhere',
			idleTitle: 'Walk up to something.',
			idleKeys: 'or arrows to walk, or open the menu.',
			idleTouch: 'Tap the floor to walk, or open the menu.',
			nearKeys: 'to look closer',
			nearTouch: 'Tap it to look closer'
		},
		menuTitle: 'In the room',
		menuFoot: 'A work in progress, just like the person who lives here.',
		indexLink: 'See it on paper →',
		loading: {
			title: 'Opening the room…',
			text: 'A small space for the things I make and care about.'
		},
		failed: {
			title: 'The room couldn’t open here.',
			text: 'You can still explore every object from the menu, or see the same story on paper.'
		}
	},

	stations: [
		{
			id: 'desk',
			object: 'Desk & computer',
			short: 'desk',
			area: 'Work & build',
			world: 'build',
			summary: 'Developer relations at Appwrite, launches, and things I’ve built.',
			section: 'work',
			panel: {
				title: site.role,
				lead: workThemes[0].summary,
				blocks: [
					{
						type: 'items',
						style: 'list',
						items: [
							'work-product-launches',
							'work-agent-first-content-workflows',
							'work-documentation-and-website-ownership'
						]
					},
					{ type: 'feature', item: 'project-relief-atl' }
				],
				links: [
					{ label: 'More about my work', href: '/work#developer-relations' },
					{ label: 'All projects', href: '/projects' }
				]
			}
		},
		{
			id: 'notebook',
			object: 'Notebook & fountain pen',
			short: 'notebook',
			area: 'Writing',
			world: 'write',
			summary: `Essays on home, friendship, and being human. Plus ${appwriteCareer.articles} technical articles.`,
			section: 'writing',
			panel: {
				title: 'Pages from the notebook',
				lead: 'The personal essays live on oberai.blog; the professional writing lives on the Appwrite blog.',
				blocks: [
					{ type: 'items', style: 'pages', items: [{ type: 'essay', limit: 3 }] },
					{
						type: 'items',
						style: 'pages',
						heading: 'Selected technical writing',
						items: [{ type: 'article', limit: 4 }]
					},
					{
						type: 'feature',
						style: 'aside',
						item: 'work-100-published-articles',
						linkLabel: 'On the Appwrite blog'
					}
				],
				links: [{ label: 'All my writing' }, { label: 'oberai.blog', href: 'https://oberai.blog' }]
			}
		},
		{
			id: 'camera',
			object: cameraBody,
			short: 'camera',
			area: 'Photography',
			world: 'photograph',
			summary: 'Street, travel, and the moments between conference sessions.',
			section: 'photography',
			panel: {
				title: cameraBody,
				lead: `I shoot with a ${cameraLenses}.`,
				blocks: [
					{
						type: 'items',
						style: 'photos',
						items: cameraPhotos.map((id) => `photo-${id}`)
					}
				],
				links: [
					{ label: 'All photographs' },
					{ label: 'The full archive on Pexels', href: pexelsProfile }
				]
			}
		},
		{
			id: 'shelf',
			object: 'Shelf of favourites',
			short: 'shelf',
			area: 'Collectibles',
			world: 'collect',
			summary: `Pokémon cards, Batman, Back to the Future, books, video games, and ${collection.favourite} on top.`,
			section: 'collection',
			panel: {
				title: `${collection.favourite} gets the top shelf.`,
				lead: 'Blastoise is my favourite Pokémon, so it gets pride of place. Below the cards are my Batman cowl, the DeLorean, a row of books and some of my favourite video games.',
				blocks: [
					{
						type: 'items',
						style: 'cards',
						items: ['collectible-blastoise', { type: 'collectible', featured: false }]
					},
					{
						type: 'links',
						links: [{ label: 'Open the binder on Collectr', href: collection.showcaseUrl }]
					},
					{
						type: 'list',
						heading: 'Other favourites',
						images: 'objects',
						items: [
							{
								title: 'Batman',
								text: 'My favourite DC character. The cowl on the second shelf is mine, and it fits.',
								image: '/favourites/batman-cowl.jpg'
							},
							{
								title: 'Back to the Future',
								text: 'The LEGO DeLorean time machine, antenna and all.',
								image: '/favourites/delorean.jpg'
							},
							{
								title: 'Manchester United',
								text: 'The flag above the desk and the scarf by the door. Glory, glory.',
								image: '/favourites/manutd-crest.png'
							}
						]
					},
					{
						type: 'list',
						heading: 'Books on the shelf',
						row: 'books',
						items: books.map((book) => ({
							title: book.title,
							text: book.author,
							image: book.cover
						}))
					},
					{
						type: 'list',
						heading: 'Favourite video games',
						row: 'games',
						items: games.map((game) => ({
							title: game.title,
							text: game.edition ? `${game.platform} · ${game.edition}` : game.platform,
							image: gameCover(game.id)
						}))
					}
				]
			}
		},
		{
			id: 'corkboard',
			object: 'Corkboard',
			short: 'corkboard',
			area: 'Community & speaking',
			world: 'gather',
			summary:
				'Notes from the communities I’ve helped build, and lanyards from the talks I’ve given.',
			section: 'community',
			panel: {
				title: 'Pinned to the corkboard',
				lead: 'Spaces I’ve helped build for people to write, walk, meet, and make things together. Who they’re for matters more than how big they got.',
				blocks: [
					{
						// The communities running now. Past events and Appwrite's programs
						// live on /community (and Appwrite's at the desk).
						type: 'items',
						style: 'pins',
						items: [
							'community-writers-room',
							'community-photo-walks',
							'community-doon-tech-community'
						],
						linkLabel: 'Read more'
					},
					{
						type: 'text',
						text: `${talks.length} talks and counting. A few of the lanyards I kept:`
					},
					{
						type: 'items',
						style: 'badges',
						heading: 'Lanyards from the road',
						items: [{ type: 'talk', featured: true }]
					}
				],
				links: [
					{ label: 'All community work' },
					{ label: 'Every talk and podcast', href: '/speaking' },
					{ label: 'Invite me to speak', href: `mailto:${site.email}?subject=Speaking invitation` }
				]
			}
		},
		{
			id: 'lanyards',
			// Combined with the corkboard (see above): still in the room, not its own stop.
			hidden: true,
			object: 'Conference wall',
			short: 'conference wall',
			area: 'Speaking',
			world: 'speak',
			summary: 'Lanyards and badges from DevRelCon, All Things Open, RenderATL, and more.',
			section: 'speaking',
			panel: {
				title: 'Lanyards from the road',
				lead: `${talks.length} talks and counting. A few of the badges I kept:`,
				blocks: [{ type: 'items', style: 'badges', items: [{ type: 'talk', featured: true }] }],
				links: [
					{ label: 'Every talk and podcast' },
					{ label: 'Invite me to speak', href: `mailto:${site.email}?subject=Speaking invitation` }
				]
			}
		},
		{
			id: 'mirror',
			object: 'Mirror',
			short: 'mirror',
			area: 'About',
			world: 'personal',
			summary: 'Who I am, how I got here, and what I care about.',
			section: 'about',
			panel: {
				title: about.headline,
				lead: about.standfirst,
				// What Aditya cares about is in the longer story (/about).
				blocks: [{ type: 'profile', text: about.intro }],
				links: [{ label: 'The longer story' }]
			}
		},
		{
			id: 'window',
			object: 'Window',
			short: 'window',
			area: 'Now',
			world: 'personal',
			summary: 'Bengaluru outside; what I’m up to right now.',
			section: 'now',
			panel: {
				title: 'Right now',
				lead: 'It’s {time} in Bengaluru.',
				blocks: [{ type: 'facts', rows: now.items }],
				links: [{ label: 'The Now page' }]
			}
		},
		{
			id: 'door',
			object: 'Door',
			short: 'door',
			area: 'Contact',
			world: 'personal',
			summary: 'Send me an email, leave a private note, or find me online.',
			section: 'contact',
			panel: {
				title: 'Contact',
				blocks: [
					{
						type: 'contact',
						email: site.email,
						places: [
							...socialLinks.map((link) => ({
								label: link.name,
								detail: `@${link.handle}`,
								href: link.url
							})),
							{ label: 'Newsletter', detail: 'oberai.blog', href: 'https://oberai.blog' },
							{ label: 'Photography', detail: 'Pexels', href: pexelsProfile },
							{ label: 'Pokémon', detail: 'Collectr', href: collection.showcaseUrl },
							{ label: 'Sponsor', detail: 'GitHub Sponsors', href: sponsorLink }
						]
					}
				],
				links: [{ label: 'Contact page' }]
			}
		}
	],

	curiosities: {
		plush: {
			label: 'Squirtle plush',
			line: 'A Squirtle plush by the pillow. Two evolutions from now, it gets the top shelf.'
		},
		cowl: {
			label: 'Batman cowl',
			line: 'My Batman cowl. Superman got an essay; Batman is still the favourite.'
		},
		delorean: {
			label: 'LEGO DeLorean',
			line: 'The Back to the Future time machine, in LEGO. Where we’re going, we don’t need roads.'
		},
		flag: {
			label: 'Manchester United flag',
			line: 'Manchester United, always. Glory, glory.'
		},
		switch: {
			label: 'Nintendo Switch OLED',
			line: 'The Switch on the table by the bed plays Last Light, a photo walk through Bengaluru, Jaipur and Toronto.',
			use: { title: 'Play Last Light?', keys: 'to play', touch: 'Tap the table to play' }
		},
		suitcase: {
			label: 'Suitcase',
			line: 'Luggage tags from Yokohama, London, Toronto, and Atlanta. Still room for more.'
		},
		football: {
			label: 'Football',
			line: 'A Premier League ball by the bed, a little scuffed. It has seen some games.'
		},
		// Using it plays Aditya's playlist, with SoundCloud's player over the hint card.
		gramophone: {
			label: 'Gramophone',
			line: 'A wind-up gramophone on the side table. It plays my playlist.',
			use: { title: 'Put a record on?', keys: 'to play', touch: 'Tap the gramophone to play' },
			music: {
				soundcloud: 'https://soundcloud.com/user-298651421/sets/adis-world',
				stop: { title: 'Lift the needle?', keys: 'to stop', touch: 'Tap the gramophone to stop' }
			}
		},
		// Trying to sleep turns the character away from the bed, and the poem pops
		// up. The poem is Robert Frost's (1923, public domain).
		bed: {
			label: 'Bed',
			line: 'Not yet: miles to go before I sleep.',
			use: { title: 'Time for a nap?', keys: 'to sleep', touch: 'Tap the bed to sleep' },
			poem: {
				title: 'Stopping by Woods on a Snowy Evening',
				author: 'Robert Frost',
				stanzas: [
					[
						'Whose woods these are I think I know.',
						'His house is in the village though;',
						'He will not see me stopping here',
						'To watch his woods fill up with snow.'
					],
					[
						'My little horse must think it queer',
						'To stop without a farmhouse near',
						'Between the woods and frozen lake',
						'The darkest evening of the year.'
					],
					[
						'He gives his harness bells a shake',
						'To ask if there is some mistake.',
						'The only other sound’s the sweep',
						'Of easy wind and downy flake.'
					],
					[
						'The woods are lovely, dark and deep,',
						'But I have promises to keep,',
						'And miles to go before I sleep,',
						'And miles to go before I sleep.'
					]
				],
				bold: 'And miles to go before I sleep'
			}
		}
	}
};
