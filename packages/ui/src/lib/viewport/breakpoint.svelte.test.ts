import { breakpoints } from '@paltaio/ui-tokens/breakpoints';
import { expect, onTestFinished, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import BreakpointGetterProbe from './BreakpointGetterProbe.test.svelte';
import BreakpointProbe from './BreakpointProbe.test.svelte';

/** A probe: its text is `below` now; the getter probe's `data-first` is what `below` read at creation. */
const below = (width: string) => page.getByTestId(width);

/** Sets the viewport's width for one test. */
async function viewport(width: number) {
	const size = { width: innerWidth, height: innerHeight };
	onTestFinished(() => page.viewport(size.width, size.height));
	await page.viewport(width, 600);
}

test('a narrow viewport is below a token width once mounted, and a resize to the width updates it in place', async () => {
	await viewport(390);
	await render(BreakpointProbe, { width: 'compact' });
	await expect.element(below('compact')).toHaveTextContent('true');
	const element = below('compact').element();

	await viewport(parseFloat(breakpoints.compact));
	await expect.element(below('compact')).toHaveTextContent('false');
	expect(below('compact').element()).toBe(element);
});

test('built from a getter, it follows the width after mount and reads false before mount', async () => {
	await viewport(700);
	const { rerender } = await render(BreakpointGetterProbe, { width: 'panel' });
	const getter = below('getter');
	await expect.element(getter).toHaveTextContent('true');
	await expect.element(getter).toHaveAttribute('data-first', 'false');

	await rerender({ width: 'compact' });
	await expect.element(getter).toHaveTextContent('false');
	await rerender({ width: '50rem' });
	await expect.element(getter).toHaveTextContent('true');
});
