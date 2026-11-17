/** `surface` draws a raised surface; `flat` a heading and space, with no surface. */
export type CardVariant = 'surface' | 'flat';

/** `md` is the card's inset, `list` a 4px inset for a `ListRowList`, `none` no inset. */
export type CardSectionPadding = 'md' | 'list' | 'none';

/** The heading level of `Card.Title`. */
export type CardTitleLevel = 2 | 3 | 4 | 5 | 6;

/** What the `control` snippet of `Card.Row` spreads onto a `Switch`, `Select.Trigger` or `Checkbox`. */
export interface CardRowControlProps {
	id: string;
	'aria-labelledby': string;
	'aria-describedby': string | undefined;
}

/** What the `group` snippet of `Card.Row` spreads onto a `RadioGroup.Root` or a `ToggleGroup`. */
export interface CardRowGroupProps {
	'aria-labelledby': string;
	'aria-describedby': string | undefined;
}

/** What the `action` snippet of `Card.Row` spreads onto its `Button`. */
export interface CardRowActionProps {
	'aria-describedby': string | undefined;
}
