const numberFormats = new Map<string, Intl.NumberFormat>();
const dateFormats = new Map<string, Intl.DateTimeFormat>();
const relativeFormats = new Map<string, Intl.RelativeTimeFormat>();
const listFormats = new Map<string, Intl.ListFormat>();

function cached<T>(cache: Map<string, T>, key: string, create: () => T): T {
	let format = cache.get(key);
	if (!format) {
		// Options that vary without end, such as one time zone per row, would grow it forever.
		if (cache.size >= 256) cache.clear();
		format = create();
		cache.set(key, format);
	}
	return format;
}

export const numberFormat = (locale: string, options: Intl.NumberFormatOptions = {}) =>
	cached(numberFormats, `${locale} ${JSON.stringify(options)}`, () => {
		return new Intl.NumberFormat(locale, options);
	});

export const dateFormat = (locale: string, options: Intl.DateTimeFormatOptions = {}) =>
	cached(dateFormats, `${locale} ${JSON.stringify(options)}`, () => {
		return new Intl.DateTimeFormat(locale, options);
	});

export const relativeFormat = (
	locale: string,
	style: Intl.RelativeTimeFormatStyle,
	numeric: Intl.RelativeTimeFormatNumeric = 'auto'
) =>
	cached(relativeFormats, `${locale} ${style} ${numeric}`, () => {
		return new Intl.RelativeTimeFormat(locale, { style, numeric });
	});

export const listFormat = (locale: string, options: Intl.ListFormatOptions) =>
	cached(listFormats, `${locale} ${JSON.stringify(options)}`, () => {
		return new Intl.ListFormat(locale, options);
	});

/** Epoch milliseconds of a `Date` or a number, `NaN` for an invalid date or one out of range. */
export const epoch = (value: Date | number) => new Date(value).getTime();
