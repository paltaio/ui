/**
 * Dispatches the keydown of a key that ends an input method composition, as Safari reports it
 * (`isComposing` false, `keyCode` 229) or as other engines do (`isComposing` true), and returns
 * the event. `init` adds modifiers and other fields.
 */
export function composingKeydown(
	target: Element,
	key: string,
	as: 'safari' | 'composing',
	init: KeyboardEventInit = {}
) {
	const event = new KeyboardEvent('keydown', {
		...init,
		key,
		bubbles: true,
		cancelable: true,
		isComposing: as === 'composing'
	});
	// Not every engine reads keyCode from the init dictionary.
	Object.defineProperty(event, 'keyCode', { value: as === 'safari' ? 229 : 0 });
	target.dispatchEvent(event);
	return event;
}
