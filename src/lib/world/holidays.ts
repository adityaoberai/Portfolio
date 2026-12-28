// The room follows Bengaluru's civil date rather than the visitor's timezone.
export const HOLIDAYS = [
	'new-year',
	'republic-day',
	'holi',
	'easter',
	'independence-day',
	'onam',
	'ganesh-chaturthi',
	'navratri',
	'halloween',
	'diwali',
	'birthday',
	'christmas'
] as const;
export type Holiday = (typeof HOLIDAYS)[number];
export type HolidayPreview = Holiday | 'none' | null;
export interface HolidayTheme {
	id: Holiday;
	year: number;
}
export const HOLIDAY_NAMES: Record<Holiday, string> = {
	'new-year': 'New Year',
	'republic-day': 'Republic Day',
	holi: 'Holi',
	easter: 'Easter',
	'independence-day': 'Independence Day',
	onam: 'Onam',
	'ganesh-chaturthi': 'Ganesh Chaturthi',
	navratri: 'Navratri / Dussehra',
	halloween: 'Halloween',
	diwali: 'Diwali',
	birthday: 'Birthday (23 Dec)',
	christmas: 'Christmas'
};
const calendar = new Intl.DateTimeFormat('en-GB', {
	timeZone: 'Asia/Kolkata',
	year: 'numeric',
	month: '2-digit',
	day: '2-digit'
});
export function localDate(date = new Date()) {
	const parts = calendar.formatToParts(date);
	const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
	return { year: part('year'), month: part('month'), day: part('day') };
}
type Dates = Record<'holi' | 'onam' | 'ganesh' | 'navratri' | 'dussehra' | 'diwali', string>;
// Indian observance dates, not Gregorian approximations. Extend this table when
// calendars are published. Sources: timeanddate.com/holidays/india/2026 through /2030;
// 2027 Holi follows the Indian government holiday list (23 March).
const moving: Partial<Record<number, Dates>> = {
	2026: {
		holi: '03-04',
		onam: '08-26',
		ganesh: '09-14',
		navratri: '10-11',
		dussehra: '10-20',
		diwali: '11-08'
	},
	2027: {
		holi: '03-23',
		onam: '09-12',
		ganesh: '09-04',
		navratri: '09-30',
		dussehra: '10-09',
		diwali: '10-29'
	},
	2028: {
		holi: '03-11',
		onam: '09-01',
		ganesh: '08-23',
		navratri: '09-19',
		dussehra: '09-27',
		diwali: '10-17'
	},
	2029: {
		holi: '03-01',
		onam: '08-22',
		ganesh: '09-11',
		navratri: '10-08',
		dussehra: '10-16',
		diwali: '11-05'
	},
	2030: {
		holi: '03-20',
		onam: '09-09',
		ganesh: '09-01',
		navratri: '09-28',
		dussehra: '10-06',
		diwali: '10-26'
	}
};
const DAY = 86_400_000;
const ordinal = (year: number, month: number, day: number) => Date.UTC(year, month - 1, day) / DAY;
function festivalDay(year: number, date: string) {
	const [month, day] = date.split('-').map(Number);
	return ordinal(year, month, day);
}
// Gregorian Easter (Meeus/Jones/Butcher computus).
export function easterDay(year: number) {
	const a = year % 19;
	const b = Math.floor(year / 100);
	const c = year % 100;
	const d = Math.floor(b / 4);
	const e = b % 4;
	const f = Math.floor((b + 8) / 25);
	const g = Math.floor((b - f + 1) / 3);
	const h = (19 * a + b - d - g + 15) % 30;
	const i = Math.floor(c / 4);
	const k = c % 4;
	const l = (32 + 2 * e + 2 * i - h - k) % 7;
	const m = Math.floor((a + 11 * h + 22 * l) / 451);
	const n = h + l - 7 * m + 114;
	return ordinal(year, Math.floor(n / 31), (n % 31) + 1);
}
export function parseHolidayPreview(value: string | null): HolidayPreview {
	return value === 'none' || HOLIDAYS.some((id) => id === value) ? (value as HolidayPreview) : null;
}
export function holidayAt(date = new Date(), preview?: string | null): HolidayTheme | null {
	const { year, month, day } = localDate(date);
	const today = ordinal(year, month, day);
	const theme = (id: Holiday): HolidayTheme => ({
		id,
		year: id === 'new-year' && month === 12 ? year + 1 : year
	});
	if (preview === 'none') return null;
	if (HOLIDAYS.some((id) => id === preview)) return theme(preview as Holiday);
	if (month === 12 && day === 23) return theme('birthday');
	if (month === 1 && day === 26) return theme('republic-day');
	if (month === 8 && day === 15) return theme('independence-day');
	if (month === 10 && day === 31) return theme('halloween');
	const dates = moving[year];
	if (dates) {
		const entries = [
			['holi', dates.holi],
			['onam', dates.onam],
			['ganesh-chaturthi', dates.ganesh],
			['diwali', dates.diwali]
		] as const;
		for (const [id, value] of entries) if (today === festivalDay(year, value)) return theme(id);
		for (const [id, value] of entries)
			if (Math.abs(today - festivalDay(year, value)) <= 1) return theme(id);
		if (today >= festivalDay(year, dates.navratri) && today <= festivalDay(year, dates.dussehra))
			return theme('navratri');
	}
	if (today >= easterDay(year) - 1 && today <= easterDay(year)) return theme('easter');
	if (month === 10 && day >= 29) return theme('halloween');
	if ((month === 12 && day >= 28) || (month === 1 && day <= 2)) return theme('new-year');
	if (month === 12 && day >= 20 && day <= 26) return theme('christmas');
	return null;
}
