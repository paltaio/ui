/**
 * Whether the key belongs to an input method composition, so a component leaves it to the input
 * method. Safari fires `compositionend` before the keydown of the Enter or Escape that ends the
 * composition, so that keydown has `isComposing` false; its deprecated `keyCode` of 229 is the
 * only sign of it.
 */
export function isComposing(event: Pick<KeyboardEvent, 'isComposing' | 'keyCode'>): boolean {
	return event.isComposing || event.keyCode === 229;
}
