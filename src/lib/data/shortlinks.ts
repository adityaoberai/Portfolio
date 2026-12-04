// src/params.ts loads this file with Node during the build: keep import extensions.
import { site } from './site.ts';
import { socialLinks, sponsorLink } from './links.ts';

// Short, guessable paths for what visitors come looking for, such as adityaoberai.com/cv.
// Each one redirects. Paths are lowercase; requests match regardless of case and a
// trailing slash. Don't reuse a page's path: the page would win, and the unit test fails.
export type ShortLink = { to: string; permanent?: boolean };

const profile = (name: string) => {
	const link = socialLinks.find((social) => social.name === name);
	if (!link) throw new Error(`Short link to unknown profile: ${name}`);
	return link.url;
};

export const shortLinks: Readonly<Record<string, ShortLink>> = {
	// Resume and contact
	resume: { to: site.resume },
	cv: { to: site.resume },
	'resume/docx': { to: '/resume.docx' },
	email: { to: '/contact' },
	mail: { to: '/contact' },
	meet: { to: 'https://meet.google.com/erv-qmct-yvc' },
	pic: { to: site.portrait, permanent: true },
	// Profiles
	linkedin: { to: profile('LinkedIn') },
	github: { to: profile('GitHub') },
	x: { to: profile('X') },
	twitter: { to: profile('X') },
	instagram: { to: profile('Instagram') },
	newsletter: { to: 'https://oberai.blog' },
	sponsor: { to: sponsorLink },
	// Other names for sections
	blog: { to: '/writing' },
	talks: { to: '/speaking' },
	photos: { to: '/photography' }
};

export function findShortLink(path: string): ShortLink | undefined {
	const key = path.replace(/\/+$/, '').toLowerCase();
	return Object.hasOwn(shortLinks, key) ? shortLinks[key] : undefined;
}
