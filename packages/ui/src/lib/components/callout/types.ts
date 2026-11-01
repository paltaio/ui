import type { BadgeTone } from '../badge/types.js';

/**
 * The tone of a `Callout`: its icon and the icon's color, the word that starts its text, and on
 * danger the fill and ring.
 */
export type CalloutTone = Exclude<BadgeTone, 'disabled' | 'progress'>;
