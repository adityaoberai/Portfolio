// One fixed city for the whole room. Never forward visitor coordinates or cookies.
const endpoint =
	'https://api.open-meteo.com/v1/forecast?latitude=12.9716&longitude=77.5946&current=precipitation,weather_code&timeformat=unixtime';
const minute = 60_000;
const interval = 15 * minute;
const wetCodes = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]);

export function createWeatherReader(request = fetch, now = Date.now) {
	type Reading = { raining: boolean | null; expires: number };
	let cached: Reading | undefined;
	let pending: Promise<Reading> | undefined;

	async function read(): Promise<Reading> {
		try {
			const response = await request(endpoint, { signal: AbortSignal.timeout(12_000) });
			if (!response.ok) throw new Error('Weather unavailable');
			const { current } = await response.json();
			const { time, precipitation, weather_code } = current;
			const age = now() - time * 1000;
			if (
				!Number.isSafeInteger(time) ||
				age < -minute ||
				age > 2 * interval ||
				!Number.isFinite(precipitation) ||
				precipitation < 0 ||
				!Number.isInteger(weather_code) ||
				weather_code < 0 ||
				weather_code > 99
			)
				throw new Error('Invalid weather reading');
			return {
				// The weather code also covers drizzle rounded down to zero millimetres.
				raining: precipitation > 0 || wetCodes.has(weather_code),
				expires: Math.max(now() + minute, time * 1000 + interval)
			};
		} catch {
			// Back off on failure without reporting a dry Bengaluru.
			return { raining: null, expires: now() + 2 * minute };
		}
	}

	// Share the in-flight lookup and the latest reading across this server instance.
	return async () => {
		if (!cached || cached.expires <= now()) {
			pending ??= read();
			cached = await pending;
			pending = undefined;
		}
		return { raining: cached.raining, refreshIn: Math.max(1000, cached.expires - now()) };
	};
}
