/**
 * The regions whose week does not start on Monday, by first day (0 is Sunday), from CLDR 48
 * `supplemental/weekData.json` `firstDay`. Every other region takes the `001` default, Monday.
 */
const firstDays: Record<string, number> = {};
for (const [first, regions] of [
	[
		0,
		'AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN IS JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW'
	],
	[5, 'MV'],
	[6, 'AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY']
] as const) {
	for (const region of regions.split(' ')) firstDays[region] = first;
}

const keywordDays: readonly string[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const isWeekInfo = (value: unknown): value is { firstDay: number } =>
	typeof value === 'object' &&
	value !== null &&
	'firstDay' in value &&
	typeof value.firstDay === 'number';

/** The engine's week info: `getWeekInfo()`, or the `weekInfo` accessor, where it has one. */
function weekInfo(locale: Intl.Locale): { firstDay: number } | undefined {
	const getter: unknown = Reflect.get(locale, 'getWeekInfo');
	const info: unknown =
		typeof getter === 'function'
			? Reflect.apply(getter, locale, [])
			: Reflect.get(locale, 'weekInfo');
	return isWeekInfo(info) ? info : undefined;
}

/** The `fw` keyword of the tag's `-u-` extension, such as `en-US-u-fw-mon`, as 0 to 6. */
function keyword(tag: string): number | undefined {
	const all = tag.toLowerCase().split('-');
	const privateUse = all.indexOf('x');
	// Subtags after `x` are private use, where a `u` starts no extension.
	const subtags = privateUse === -1 ? all : all.slice(0, privateUse);
	const start = subtags.indexOf('u');
	if (start === -1) return undefined;
	for (let index = start + 1; index < subtags.length; index++) {
		// A single letter starts the next extension.
		if (subtags[index].length === 1) return undefined;
		if (subtags[index] !== 'fw') continue;
		const day = keywordDays.indexOf(subtags[index + 1] ?? '');
		return day === -1 ? undefined : day;
	}
	return undefined;
}

function resolve(tag: string): number {
	const locale = new Intl.Locale(tag);
	const info = weekInfo(locale);
	// Week info counts from 1, Monday, to 7, Sunday.
	if (info) return info.firstDay % 7;
	const fromKeyword = keyword(tag);
	if (fromKeyword !== undefined) return fromKeyword;
	const region = locale.maximize().region;
	return region === undefined ? 1 : (firstDays[region] ?? 1);
}

const cache = new Map<string, number>();

/** The first day of the week in a locale, 0 (Sunday) to 6. */
export function weekStart(locale: string): number {
	let day = cache.get(locale);
	if (day === undefined) {
		day = resolve(locale);
		cache.set(locale, day);
	}
	return day;
}
