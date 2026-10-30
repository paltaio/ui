/** The colors of a count. `strong` is a solid pill over an icon, and plain text inline. */
export type CountBadgeTone = 'neutral' | 'strong' | 'info' | 'warning' | 'danger';

export type CountDotTone = Exclude<CountBadgeTone, 'strong'>;
