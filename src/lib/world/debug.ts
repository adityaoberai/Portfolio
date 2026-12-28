import { parseHolidayPreview, type HolidayPreview } from './holidays';
import type { SkyPhase } from './time';

export const DEBUG_KEYWORD = 'roomdebug';
export interface RoomDebugOverrides {
	holiday: HolidayPreview;
	weather: 'clear' | 'rain' | null;
	lighting: SkyPhase | null;
}
export const defaultDebugOverrides = (): RoomDebugOverrides => ({
	holiday: null,
	weather: null,
	lighting: null
});
export function initialDebugOverrides(params: URLSearchParams): RoomDebugOverrides {
	return {
		...defaultDebugOverrides(),
		holiday: params.has('diagnostics') ? parseHolidayPreview(params.get('holiday')) : null
	};
}
export const LIGHTING_HOURS: Record<SkyPhase, number> = {
	dawn: 6,
	day: 12,
	golden: 17.5,
	dusk: 19,
	night: 22
};
// Capture only the exact secret sequence. A wrong key or a typing pause resets
// the prefix, and unrelated movement shortcuts keep their normal behavior.
export function debugKeyword() {
	let prefix = '';
	let last = 0;
	return (key: string, now: number) => {
		if (now - last > 1500) prefix = '';
		last = now;
		const candidate = prefix + key.toLowerCase();
		prefix = DEBUG_KEYWORD.startsWith(candidate)
			? candidate
			: key.toLowerCase() === DEBUG_KEYWORD[0]
				? key.toLowerCase()
				: '';
		const matched = prefix === DEBUG_KEYWORD;
		const captured = prefix.length > 0;
		if (matched) prefix = '';
		return { captured, matched };
	};
}
