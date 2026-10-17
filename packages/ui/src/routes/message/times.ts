/** Times in the gallery format in UTC, so the server and the browser show the same text. */
export const utc: Intl.DateTimeFormatOptions = {
	hour: 'numeric',
	minute: '2-digit',
	timeZone: 'UTC'
};

/** A time on the gallery's day, 2026-10-16, in UTC. */
export const at = (hour: number, minute: number) => Date.UTC(2026, 9, 16, hour, minute);
