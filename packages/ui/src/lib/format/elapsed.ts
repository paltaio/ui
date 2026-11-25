import { listFormat, numberFormat } from './intl.js';

type Unit = 'day' | 'hour' | 'minute' | 'second';

export interface ElapsedOptions {
	/** Defaults to `'narrow'`, "4m 12s". */
	style?: 'narrow' | 'short' | 'long';
}

/** Whole days, hours, minutes and seconds of a span, truncated; a negative span is 0. */
function units(ms: number): [number, Unit][] {
	const total = Math.floor(Math.max(0, ms) / 1000);
	return [
		[Math.floor(total / 86_400), 'day'],
		[Math.floor(total / 3_600) % 24, 'hour'],
		[Math.floor(total / 60) % 60, 'minute'],
		[total % 60, 'second']
	];
}

/**
 * A span in milliseconds as two whole units, the largest first: seconds under a minute, "42s";
 * minutes and seconds under an hour, "4m 12s"; hours and minutes under a day, "1h 03m"; then days
 * and hours, "2d 4h". Both units show when the second is 0. In the narrow style a second unit of
 * minutes or seconds has two digits. A negative span reads as 0, a non-finite one as `''`.
 */
export function formatElapsed(
	ms: number,
	locale: string,
	{ style = 'narrow' }: ElapsedOptions = {}
): string {
	if (!Number.isFinite(ms)) return '';
	const all = units(ms);
	const found = all.findIndex(([value]) => value > 0);
	const first = found === -1 ? all.length - 1 : found;
	const parts = all.slice(first, first + 2);
	return listFormat(locale, { type: 'unit', style }).format(
		parts.map(([value, unit], index) =>
			numberFormat(locale, {
				style: 'unit',
				unit,
				unitDisplay: style,
				minimumIntegerDigits: style === 'narrow' && index === 1 && unit !== 'hour' ? 2 : 1
			}).format(value)
		)
	);
}

/**
 * The span as an HTML duration string, whole seconds truncated: "PT4M12S", "P2DT4H", "P1D", and
 * "PT0S" for a span under a second or a negative one.
 */
export function durationString(ms: number): string {
	const [[days], ...time] = units(ms);
	const clock = time
		.filter(([value]) => value > 0)
		.map(([value, unit]) => `${value}${unit.charAt(0).toUpperCase()}`)
		.join('');
	if (!days && !clock) return 'PT0S';
	return `P${days ? `${days}D` : ''}${clock ? `T${clock}` : ''}`;
}
