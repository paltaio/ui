import tokens from '@paltaio/ui-tokens/tokens.json';
import { expect, onTestFinished, test } from 'vitest';
import { resolve } from '../components/style.test.utils.js';

/** The action color `tokens.json` gives a theme and accent. */
function action(theme: string, accent: string) {
	const found = tokens.permutations.find(
		({ input }) => input.theme === theme && input.accent === accent
	);
	if (!found) throw new Error(`no permutation for ${theme} ${accent}`);
	return found.tokens['color.action'].css.value;
}

/** An element filled with the action color, in `parent`, with the given attributes. */
function swatch(parent: Element, attributes: Record<string, string>) {
	const element = document.createElement('div');
	for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
	element.style.backgroundColor = 'var(--palta-color-action)';
	parent.append(element);
	onTestFinished(() => element.remove());
	return element;
}

const expectAction = (element: Element, theme: string, accent: string) =>
	expect(getComputedStyle(element).backgroundColor, `${theme} ${accent}`).toBe(
		resolve(action(theme, accent), element)
	);

test('the action color is the one tokens.json gives the nearest theme and accent, on one element and nested', () => {
	const root = document.documentElement;
	expectAction(swatch(document.body, { 'data-accent': 'blue' }), 'carbon', 'blue');

	root.dataset.theme = 'paper';
	onTestFinished(() => root.removeAttribute('data-theme'));
	const both = swatch(document.body, { 'data-theme': 'paper', 'data-accent': 'indigo' });
	expectAction(both, 'paper', 'indigo');
	expectAction(swatch(both, { 'data-accent': 'blue' }), 'paper', 'blue');
	expectAction(swatch(document.body, { 'data-theme': 'carbon' }), 'carbon', 'neutral');
	const blue = swatch(document.body, { 'data-accent': 'blue' });
	expectAction(
		swatch(blue, { 'data-accent': 'neutral', 'data-theme': 'carbon' }),
		'carbon',
		'neutral'
	);
});
