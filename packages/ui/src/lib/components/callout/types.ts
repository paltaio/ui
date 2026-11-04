import type { BadgeTone } from '../badge/types.js';

/**
 * The tone of a `Callout`: its icon and the icon's color, the word that starts its text, and the
 * colors its variant takes from the tone.
 */
export type CalloutTone = Exclude<BadgeTone, 'disabled' | 'progress'>;

/** How a `Callout` draws the colors of the box: the tone's tint, or a card with an edge. */
export type CalloutVariant = 'soft' | 'surface';
