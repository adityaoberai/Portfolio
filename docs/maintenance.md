# Dependency maintenance

Last reviewed: 5 December 2026, using a clean npm cache and `package-lock.json`.

## 5 December audit update

The audit had failed CI since 31 October, first on a minimatch advisory in the lint toolchain and then on newer SvelteKit, adapter-node, cross-spawn, and ws advisories. Updates within the current version ranges fix most of them: SvelteKit 2.70.4, adapter-node 5.5.8 (still pinned exactly), typescript-eslint 8.74.0 with a patched minimatch, cross-spawn 7.1.2, and ws 8.23.1. The `deepmerge` exception is removed because GitHub withdrew [GHSA-gcqx-w48m-w2h4](https://github.com/advisories/GHSA-gcqx-w48m-w2h4) on 16 November. Two new SvelteKit advisories affect only remote functions, which the site does not use, and have no SvelteKit 2 fix, so they are exceptions below.

## Audit policy

CI runs `npm run audit` at the strictest level: a finding of any severity fails the check, including low and informational ones, unless its advisory is one of the exceptions below. [`scripts/audit.mjs`](../scripts/audit.mjs) holds the same list and enforces it:

- An exception holds only at the severity it was triaged at. If GitHub re-scores the advisory, CI fails until it is triaged again. CI audits with an empty npm cache for this reason: npm keeps an advisory's cached severity until its affected version range changes, so a local `npm run audit` can still show the old severity.
- CI also fails when `npm audit` no longer reports an exception. Remove it from the script and from this page in the change that fixes it.
- Fix a finding when a compatible patch exists, with an `overrides` entry if a dependency has not adopted the patch yet. Add an exception only when there is no fix, together with an exposure note.

## Exceptions

The table lists the four triaged exceptions. Packages that depend on an affected package can also appear in audit output under the same advisory.

| Advisory                                                                 | Dependency                     | Exposure in this repository                                                                                                                        | Follow-up                                                                     |
| ------------------------------------------------------------------------ | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [GHSA-pfhg-q3qv-9q6r](https://github.com/advisories/GHSA-pfhg-q3qv-9q6r) | SvelteKit 2                    | The site has no form actions and does not use `use:enhance`.                                                                                       | Fixed in SvelteKit 3; see [Framework migration](#framework-migration).        |
| [GHSA-27mw-82g8-phjj](https://github.com/advisories/GHSA-27mw-82g8-phjj) | SvelteKit 2                    | No prerendered page sets a cache-control header. The only explicit value is fixed, on the server-rendered home page.                               | Fixed in SvelteKit 3.                                                         |
| [GHSA-3r8g-jcqq-3p5j](https://github.com/advisories/GHSA-3r8g-jcqq-3p5j) | SvelteKit 2 (2.42.0 and later) | Remote functions only. The site has no `.remote.ts` files, does not enable `experimental.remoteFunctions`, and imports nothing from `$app/server`. | Fixed after SvelteKit 3.1.0; see [Framework migration](#framework-migration). |
| [GHSA-6cf5-gc4q-fm3x](https://github.com/advisories/GHSA-6cf5-gc4q-fm3x) | SvelteKit 2 (2.60.1 and later) | Remote functions only (`query.batch`), as above.                                                                                                   | Fixed after SvelteKit 3.1.0.                                                  |

The exposure notes describe the current code. Revisit them when adding form actions, remote functions, dynamic headers, cookies, or build plugins.

## Fixed with an override

[GHSA-pxg6-pf52-xh8x](https://github.com/advisories/GHSA-pxg6-pf52-xh8x) affects `cookie` before 0.7.0. SvelteKit 2 still requests `cookie` 0.6, so `package.json` overrides `cookie@<0.7.0` to 0.7.2. That release adds the advisory's name, path, and domain validation and keeps the `parse` and `serialize` API SvelteKit uses; the mode cookie (`mode`, path `/`, no domain) passes the new validation. The override only matches `cookie` below 0.7, so it has no effect on SvelteKit 3, which uses `cookie` 2. Remove it during that migration.

## Framework migration

SvelteKit 3 fixes all four SvelteKit advisories; the two remote-function advisories affect 3.1.0 and earlier, so migrate to a later 3.x release. Version 3.1.0 needs Vite 8, TypeScript 6, the Svelte Vite plugin 7, and Svelte 5.57.1 or later; adapter-node 6 is the matching adapter. The repository's Node 22.18 minimum already meets its requirement. Prepare and validate these as one change. Rerun the complete CI suite, then check the Appwrite Sites preview, mode-cookie behavior, redirect status codes, WebGL fallback, and the physical-device checks in [room.md](room.md). Afterwards, remove the four SvelteKit exceptions and the `cookie` override.

Do not run `npm audit fix --force` as a cleanup shortcut: it proposes major framework changes that need deployment and browser validation.
