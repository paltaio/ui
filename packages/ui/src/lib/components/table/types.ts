/** `comfortable` rows are 36px tall; `compact` rows are `--palta-control-md` tall. */
export type TableDensity = 'comfortable' | 'compact';

/** The sort state of a column, as `aria-sort` names it. */
export type TableSort = 'ascending' | 'descending' | 'none';

/** Inline alignment of a header or cell. `end` also sets tabular numerals. */
export type TableAlign = 'start' | 'center' | 'end';

/** `card` gives the table its own surface; `plain` lays it on a surface that already frames it. */
export type TableVariant = 'card' | 'plain';
