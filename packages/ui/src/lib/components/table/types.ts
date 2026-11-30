/**
 * `comfortable` rows are 36px tall; `compact` rows are `--palta-control-md` tall; `two-line` rows
 * are 52px tall, for a second line of text under a cell's text.
 */
export type TableDensity = 'comfortable' | 'compact' | 'two-line';

/** The sort state of a column, as `aria-sort` names it. */
export type TableSort = 'ascending' | 'descending' | 'none';

/** Inline alignment of a header or cell. `end` also sets tabular numerals. */
export type TableAlign = 'start' | 'center' | 'end';

/** `card` gives the table its own surface; `plain` lays it on the surface around it. */
export type TableVariant = 'card' | 'plain';

/** `full` fills the container; `content` is as wide as the table's content, up to the container. */
export type TableWidth = 'full' | 'content';

/**
 * The kind of value in a column. `number`, `time` and `id` set the text at the end edge in tabular
 * numerals, and `id` also in the mono font.
 */
export type TableColumnType = 'text' | 'number' | 'time' | 'id';

/**
 * Where a cell goes in the stacked layout of a `stack` table: `title` on the first line, `state`
 * and up to two `fact`s on the line under it, and each `line`, and any `fact` after the second, on
 * a line of its own.
 */
export type TableStackRole = 'title' | 'state' | 'fact' | 'line';

/**
 * `true` keeps the header at the top of the container while the rows scroll; `viewport` also
 * bounds the container to the viewport, less `--palta-table-sticky-top`.
 */
export type TableStickyHeader = boolean | 'viewport';
