import { modifiers } from '@paltaio/ui-tokens/appearance';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { forcedColors, outline } from '../style.test.utils.js';
import { transparent } from '../table/table.test.utils.js';
import CardFrameHarness from './CardFrameHarness.test.svelte';

const element = (id: string) => page.getByTestId(id).element() as HTMLElement;

/** The element of a part that draws its edge and fill: the bubble's body, the Prose's `pre`. */
function edgeOf(id: string) {
	const root = element(id);
	if (id === 'bubble') return root.querySelector<HTMLElement>('[data-slot="message-body"]')!;
	if (id === 'prose') return root.querySelector<HTMLElement>('pre')!;
	return root;
}

/** The computed background color of an element. */
const fill = (node: Element) => getComputedStyle(node).backgroundColor;

/** Whether an element paints a fill of its own: a color, or an image such as a gradient. */
function filled(node: Element) {
	const { backgroundColor, backgroundImage } = getComputedStyle(node);
	return backgroundColor !== transparent || backgroundImage !== 'none';
}

test.for(['callout', 'code-block', 'bubble', 'prose'] as const)(
	'a %s inside a surface Card is a well: framed, no edge of its own, its fill kept',
	async (id) => {
		await render(CardFrameHarness, { place: 'surface' });
		const edge = edgeOf(id);

		expect(element(id).hasAttribute('data-framed'), 'data-framed').toBe(true);
		expect(getComputedStyle(edge).boxShadow, 'no edge').toBe('none');
		expect(filled(edge), 'a fill').toBe(true);
	}
);

test('in every theme a bubble inside a surface Card is a well in the fill a CodeBlock there takes, a step from the card', async () => {
	for (const theme of modifiers.theme.contexts) {
		const screen = await render(CardFrameHarness, { place: 'surface', theme });
		const bubble = fill(edgeOf('bubble'));

		expect(bubble, `${theme}: a step from the card`).not.toBe(fill(element('card')));
		expect(bubble, `${theme}: the CodeBlock's well`).toBe(fill(edgeOf('code-block')));
		await screen.unmount();
	}
});

test('a Callout after a surface Card, and a Callout in a flat Card on the page, keep their edge', async () => {
	for (const [place, id] of [
		['surface', 'beside'],
		['flat', 'callout']
	] as const) {
		const screen = await render(CardFrameHarness, { place });
		expect(element(id).hasAttribute('data-framed'), place).toBe(false);
		expect(getComputedStyle(element(id)).boxShadow, place).not.toBe('none');
		await screen.unmount();
	}
});

test('in forced colors a Callout, a CodeBlock and a bubble inside a surface Card draw no outline, and on the page a 1px CanvasText one', async (context) => {
	const system = await forcedColors(context);
	for (const place of ['surface', 'page'] as const) {
		const screen = await render(CardFrameHarness, { place });
		for (const id of ['callout', 'code-block', 'bubble'] as const) {
			const drawn = outline(edgeOf(id));
			if (place === 'surface') expect(drawn[0], `${id} framed`).toBe('none');
			else
				expect(drawn, `${id} on the page`).toEqual(['solid', '1px', '-1px', system('CanvasText')]);
		}
		await screen.unmount();
	}
});
