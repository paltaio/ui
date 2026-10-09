import { hostsCookie } from './cookie.js';
import type { PageServerLoad } from './$types.js';

export const load: PageServerLoad = ({ cookies }) => {
	const size = Number(cookies.get(hostsCookie) ?? NaN);
	return { hostsSize: Number.isFinite(size) ? size : undefined };
};
