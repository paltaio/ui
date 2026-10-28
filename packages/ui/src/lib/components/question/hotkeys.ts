import { defineHotkey, type HotkeyDefinition } from '../../keys/shortcut.js';

/**
 * The shortcuts that pick option 1 to 9 of a question, ids `question.option.1` to
 * `question.option.9`, for a list of shortcuts or a remap in `Config`. The `label` is English; for
 * the app's locale, use `getConfig().messages.questionPickOption` with `{n}` set to the number.
 */
export const questionHotkeys: readonly HotkeyDefinition[] = Object.freeze(
	Array.from({ length: 9 }, (_, index) =>
		defineHotkey({
			id: `question.option.${index + 1}`,
			keys: String(index + 1),
			label: `Pick option ${index + 1}`
		})
	)
);
