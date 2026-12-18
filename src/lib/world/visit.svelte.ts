// Per-tab keepsakes, independent of the visitor's navigation history or preferred site mode.
export class Visit {
	pin = $state('');
	prime = $state(false);
	zoom = $state(23);
	yaw = $state(0.88);
	pitch = $state(-0.1);
	essay = $state(0);
	project = $state(0);
	city = $state(0);
	rainOverride = $state<boolean | null>(null);
	localRain = $state<boolean | null>();
	rain = $derived(this.rainOverride ?? this.localRain ?? false);
	lastGame = $state('');
	lastCard = $state('');

	load() {
		try {
			const data = JSON.parse(sessionStorage.getItem('room-visit') || '{}');
			for (const key of ['project', 'essay', 'city'] as const) {
				if (Number.isSafeInteger(data[key]) && data[key] >= 0) this[key] = data[key];
			}
			for (const key of ['zoom', 'yaw', 'pitch'] as const) {
				if (
					Number.isFinite(data[key]) &&
					(key === 'zoom'
						? data[key] >= 18 && data[key] <= 55
						: key === 'yaw'
							? Math.abs(data[key]) <= Math.PI
							: data[key] >= -0.72 && data[key] <= 0.16)
				)
					this[key] = data[key];
			}
			for (const key of ['lastGame', 'lastCard'] as const)
				if (typeof data[key] === 'string') this[key] = data[key];
			if (typeof data.pin === 'string' && data.pin.startsWith('data:image/jpeg;base64,'))
				this.pin = data.pin;
			this.rainOverride = typeof data.rainOverride === 'boolean' ? data.rainOverride : null;
			this.prime = data.prime === true;
		} catch {
			/* Private browsing can block storage. */
		}
	}
	save() {
		const { pin, prime, zoom, yaw, pitch, essay, project, city, rainOverride, lastGame, lastCard } =
			this;
		const data = {
			pin,
			prime,
			zoom,
			yaw,
			pitch,
			essay,
			project,
			city,
			rainOverride,
			lastGame,
			lastCard
		};
		try {
			sessionStorage.setItem('room-visit', JSON.stringify(data));
		} catch {
			/* Keep the current visit usable in memory. */
		}
	}
}
