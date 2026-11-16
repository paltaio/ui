import type { Attachment } from 'svelte/attachments';
import type { Align, Side } from '../../overlay/floating.svelte.js';

export type ComboboxSide = Side;
export type ComboboxAlign = Align;

/**
 * Whether the list shows an item for the text the user typed into the field. `keywords` is empty
 * when the item has none.
 */
export type ComboboxFilter = (
	item: { value: string; label: string; keywords: readonly string[] },
	inputValue: string
) => boolean;

/** What the `child` snippet of `Combobox.Input` spreads onto its `<input>`. */
export interface ComboboxInputChildProps {
	id: string;
	type: 'text';
	role: 'combobox';
	value: string;
	defaultValue: string;
	autocomplete: 'off';
	spellcheck: 'false';
	'aria-autocomplete': 'list';
	'aria-expanded': 'true' | 'false';
	'aria-controls': string | undefined;
	'aria-activedescendant': string | undefined;
	'aria-required': 'true' | undefined;
	disabled: boolean;
	'data-state': 'open' | 'closed';
	[key: symbol]: Attachment<HTMLInputElement>;
}
