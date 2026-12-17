import { json } from '@sveltejs/kit';
import { createWeatherReader } from '#lib/server/weather.ts';

export const prerender = false;
const currentWeather = createWeatherReader();

export async function GET() {
	return json(await currentWeather(), { headers: { 'cache-control': 'no-store' } });
}
