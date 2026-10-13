import { expect, test } from 'vitest';
import { isComposing } from './composition.js';

test('a key with keyCode 229 belongs to the composition, though isComposing is false', () => {
	expect(isComposing({ isComposing: false, keyCode: 229 })).toBe(true);
});
