// Keep browser tests independent of live weather. Rain would keep otherwise
// idle room frames animating during navigation tests.
const request = globalThis.fetch;
globalThis.fetch = (input, init) => {
	if (typeof input === 'string' && input.startsWith('https://api.open-meteo.com/')) {
		return Promise.resolve(
			Response.json({
				current: { time: Math.floor(Date.now() / 1000), precipitation: 0, weather_code: 0 }
			})
		);
	}
	return request(input, init);
};
