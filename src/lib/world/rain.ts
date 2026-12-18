// The server supplies the time remaining to the next Bengaluru update, so a
// late arrival doesn't keep a nearly expired reading for another 15 minutes.
export function followRain(update: (raining: boolean | null) => void) {
	let timer: number;
	let due = 0;
	const controller = new AbortController();

	async function check() {
		if (document.hidden || Date.now() < due) return;
		window.clearTimeout(timer);
		due = Infinity;
		let delay = 120_000;
		let raining: boolean | null = null;
		try {
			const response = await fetch('/world/weather', {
				signal: AbortSignal.any([controller.signal, AbortSignal.timeout(16_000)])
			});
			if (response.ok) {
				const data = await response.json();
				if (typeof data.raining === 'boolean') raining = data.raining;
				if (Number.isFinite(data.refreshIn))
					delay = Math.min(900_000, Math.max(1000, data.refreshIn));
			}
		} catch {
			// Leave the manual controls available while offline.
		}
		if (controller.signal.aborted) return;
		update(raining);
		due = Date.now() + delay;
		timer = window.setTimeout(() => {
			due = 0;
			void check();
		}, delay);
	}

	void check();
	document.addEventListener('visibilitychange', check);
	return () => {
		controller.abort();
		window.clearTimeout(timer);
		document.removeEventListener('visibilitychange', check);
	};
}
