/** `comfortable` rows are the density's row height; `compact` rows are a step smaller. */
export type TableDensity = 'comfortable' | 'compact';

/** The sort state of a column, as `aria-sort` names it. */
export type TableSort = 'ascending' | 'descending' | 'none';

/** Inline alignment of a header or cell. `end` also sets tabular numerals. */
export type TableAlign = 'start' | 'center' | 'end';
