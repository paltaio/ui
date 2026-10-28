import type { PageServerLoad } from './$types.js';

export const load: PageServerLoad = () => ({ now: Date.now() });
