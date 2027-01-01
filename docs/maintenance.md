# Dependency maintenance

Last reviewed: 1 January 2027, using a clean npm cache and `package-lock.json`.

## 1 January 2027 updates

CI's dependency audit reported new advisories affecting minimatch, its glob-matching dependency, js-yaml, and ws. The lockfile now uses minimatch 11.0.33, @isaacs/nonrecursive-glob-match 1.1.15, brace-expansion 5.1.6 (required by minimatch), js-yaml 4.3.3, and ws 8.23.4. All updates stay within the existing dependency ranges; no overrides or audit exceptions are needed.

## 5 December updates

The audit had failed CI since 31 October, first on a minimatch advisory in the lint toolchain and then on newer SvelteKit, adapter-node, cross-spawn, and ws advisories. Updates within the version ranges at the time fixed most of them: SvelteKit 2.70.4, adapter-node 5.5.8, typescript-eslint 8.74.0 with a patched minimatch, cross-spawn 7.1.2, and ws 8.23.1. The `deepmerge` exception was removed because GitHub withdrew [GHSA-gcqx-w48m-w2h4](https://github.com/advisories/GHSA-gcqx-w48m-w2h4) on 16 November.

Four SvelteKit 2 advisories had no 2.x fix and were kept as exceptions until the [SvelteKit 3 migration](#framework-migration) later the same day. That migration removed them and the `cookie` override. `npm run audit` now reports no advisories.

## Audit policy

CI runs `npm run audit` at the strictest level: a finding of any severity fails the check, including low and informational ones, unless its advisory is one of the exceptions below. [`scripts/audit.mjs`](../scripts/audit.mjs) holds the same list and enforces it:

- An exception holds only at the severity it was triaged at. If GitHub re-scores the advisory, CI fails until it is triaged again. CI audits with an empty npm cache for this reason: npm keeps an advisory's cached severity until its affected version range changes, so a local `npm run audit` can still show the old severity.
- CI also fails when `npm audit` no longer reports an exception. Remove it from the script and from this page in the change that fixes it.
- Fix a finding when a compatible patch exists, with an `overrides` entry if a dependency has not adopted the patch yet. Add an exception only when there is no fix, together with an exposure note.

## Exceptions

None. The SvelteKit 3 migration cleared the last four: [GHSA-pfhg-q3qv-9q6r](https://github.com/advisories/GHSA-pfhg-q3qv-9q6r), [GHSA-27mw-82g8-phjj](https://github.com/advisories/GHSA-27mw-82g8-phjj), [GHSA-3r8g-jcqq-3p5j](https://github.com/advisories/GHSA-3r8g-jcqq-3p5j), and [GHSA-6cf5-gc4q-fm3x](https://github.com/advisories/GHSA-6cf5-gc4q-fm3x).

To add one, list the advisory here in a table with the affected dependency, its exposure in this repository, and the follow-up, and add its id and triaged severity to `scripts/audit.mjs`. Packages that depend on an affected package can also appear in audit output under the same advisory. Revisit exposure notes when adding form actions, remote functions, dynamic headers, cookies, or build plugins.

## Overrides

None. The `cookie@<0.7.0` override for [GHSA-pxg6-pf52-xh8x](https://github.com/advisories/GHSA-pxg6-pf52-xh8x) was only needed while SvelteKit 2 requested `cookie` 0.6. SvelteKit 3 depends on `cookie` 2 (2.0.2 in the lockfile), which includes that fix, so the override was removed with the migration.

## Framework migration

Done on 5 December 2026. The site runs SvelteKit 3.5.0 with Svelte 5.60.2, Vite 8.4.1, `@sveltejs/vite-plugin-svelte` 7.3.3, TypeScript 6.0.3, svelte-check 4.7.9, and adapter-node 6.0.6 (pinned exactly). SvelteKit 3.5.0 is past 3.1.0, the last release affected by the two remote-function advisories. Peer ranges checked with `npm view`: SvelteKit 3.5.0 requires Vite ^8.0.12, Svelte ^5.57.1, the Svelte Vite plugin ^7.0.0, TypeScript ^6.0.0 or ^7.1.0, and Node 22.17 or later.

- TypeScript stays on 6.0. SvelteKit accepts 7.1, but svelte-check 4.7.9 supports TypeScript 5 and 6 only and typescript-eslint 8.74.0 supports versions below 6.1.
- The production build imports `src/params.ts` with Node, without Vite. That file and the modules it imports (`src/lib/data/shortlinks.ts`, `site.ts`, `links.ts`) need file extensions on their imports, and the build host needs Node 22.18 or later to load TypeScript. The repository's minimum is already 22.18; confirm the Appwrite Sites build runtime meets it.
- adapter-node 6 still reads `ORIGIN`, `HOST`, `PORT`, and the proxy header variables. `paths.origin` is not set, so preview deployments keep deriving their own origin.
- Vite 8 raises the default browser target to Chrome and Edge 111, Firefox 114, and Safari 16.4.

Still to check before merging: the Appwrite Sites preview deployment (build, mode cookie over HTTPS, redirect status codes, WebGL fallback) and the physical-device checks in [room.md](room.md#real-phone-test-not-yet-passed).

Do not run `npm audit fix --force` as a cleanup shortcut: it proposes major framework changes that need deployment and browser validation.
