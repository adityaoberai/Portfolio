import type { ClientInit } from '@sveltejs/kit/hooks';
import { startTracking } from '#lib/analytics.ts';

// Runs once before SvelteKit starts the browser app, including direct visits to any route.
export const init: ClientInit = () => {
	startTracking();
};
