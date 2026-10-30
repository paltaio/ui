import type { BadgeTone } from '../badge/types.js';

/** The tone of a `Callout`: its icon, fill and edge, and the word that starts its text. */
export type CalloutTone = Exclude<BadgeTone, 'disabled'>;
