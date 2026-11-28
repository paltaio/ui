import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { iconAttach } from '../../icons/index.js';
import type { ComposerValue, LabelValue } from '../../index.js';
import { tab } from '../shared.test.utils.js';
import { forcedColors, line as edge, lines, outline, ringBox } from '../style.test.utils.js';
import LabelHarness from './LabelHarness.test.svelte';

const mention: LabelValue = { type: 'label', id: 'm1', kind: 'mention', text: '@ana' };
const link: LabelValue = {
	type: 'label',
	id: 'k1',
	kind: 'link',
	text: 'the guide',
	href: 'https://example.com/guide'
};
const file: LabelValue = { type: 'label', id: 'f1', kind: 'file', text: 'notes.txt' };

const value = (...pieces: ComposerValue['pieces']): ComposerValue => ({ version: 1, pieces });
const line = (index: number) => page.getByTestId(`line-${index}`).element() as HTMLElement;
const text = (index: number) => line(index).querySelector<HTMLElement>('[data-slot="label-text"]')!;

test('LabelText reads as its plain text, with a link for a label with href and no images', async () => {
	await render(LabelHarness, { values: [value('Hi ', mention, ', read ', link, ' or ', file)] });

	expect(text(0).textContent).toBe('Hi @ana, read the guide or notes.txt');
	await expect
		.element(page.getByRole('link', { name: 'the guide', exact: true }))
		.toHaveAttribute('href', 'https://example.com/guide');
	expect(page.getByRole('link').elements()).toHaveLength(1);
	expect(page.getByRole('img').elements()).toHaveLength(0);
});

test('LabelText hands a label whose href is not http, https or mailto to the snippet without it', async () => {
	const unsafe = { ...link, id: 'k2', href: 'javascript:alert(1)' };
	await render(LabelHarness, { values: [value('Open ', unsafe, ' or ', link)], custom: true });

	expect(
		page
			.getByTestId('custom')
			.elements()
			.map((el) => el.getAttribute('data-href'))
	).toEqual(['none', 'https://example.com/guide']);
});

test('LabelText breaks lines at line breaks and keeps runs of spaces', async () => {
	await render(LabelHarness, { values: [value('one\ntwo'), value('a b'), value('a    b')] });

	// Chromium adds a zero-width rect at each forced break, so lines are counted by their tops.
	const tops = [...text(0).getClientRects()]
		.filter((rect) => rect.width > 0)
		.map((rect) => Math.round(rect.top));
	expect(new Set(tops).size).toBe(2);
	expect(text(2).getBoundingClientRect().width).toBeGreaterThan(
		text(1).getBoundingClientRect().width
	);
});

test('LabelText renders each label through the label snippet', async () => {
	await render(LabelHarness, { values: [value('Hi ', mention, ' ', file)], custom: true });

	expect(
		page
			.getByTestId('custom')
			.elements()
			.map((el) => el.textContent)
	).toEqual(['mention:m1', 'file:f1']);
	expect(text(0).textContent).toBe('Hi mention:m1 file:f1');
});

test('a line with a label is as tall as a line of text', async () => {
	await render(LabelHarness, { values: [value('ab'), value('ab ', file, ' cd')] });

	expect(line(1).getBoundingClientRect().height).toBeCloseTo(
		line(0).getBoundingClientRect().height,
		0
	);
});

test('a Label with href is a link named by its text', async () => {
	await render(LabelHarness, { href: 'https://example.com/notes', icon: iconAttach });

	const anchor = page.getByRole('link', { name: 'notes.txt', exact: true });
	await expect.element(anchor).toHaveAttribute('href', 'https://example.com/notes');
	expect(page.getByRole('img').elements()).toHaveLength(0);
});

test('long text ends in an ellipsis at --palta-label-max, with the full text in title', async () => {
	const long = 'quarterly-capacity-review-for-every-region-and-every-host-in-the-fleet.pdf';
	await render(LabelHarness, { text: long, width: 900, style: '--palta-label-max: 10rem' });

	const root = page.getByText(long).element().closest<HTMLElement>('[data-slot="label"]')!;
	expect(root.getBoundingClientRect().width).toBeLessThanOrEqual(160.5);
	const titled = root.querySelector<HTMLElement>(`[title="${long}"]`) ?? root;
	expect(titled.getAttribute('title')).toBe(long);
	expect(titled.scrollWidth).toBeGreaterThan(titled.clientWidth);
});

test('actions add a button named for the label that opens its menu', async () => {
	await render(LabelHarness, { actions: true });

	const more = page.getByRole('button', { name: 'Actions for notes.txt', exact: true });
	await expect.element(more).toHaveAttribute('aria-haspopup', 'menu');
	await userEvent.click(more);
	await expect.element(page.getByRole('menuitem', { name: 'Rename' })).toBeVisible();
	await expect.element(page.getByRole('menuitem', { name: 'Remove' })).toBeVisible();
});

test('the focus ring of the menu button keeps 1px clear of the name', async () => {
	await render(LabelHarness, { actions: true });
	const more = page.getByRole('button', { name: 'Actions for notes.txt', exact: true });
	const name = document.querySelector('.palta-label-name')!;

	await tab(more);
	expect(more.element().matches(':focus-visible')).toBe(true);
	const gap = ringBox(more.element()).left - name.getBoundingClientRect().right;
	expect(gap).toBeGreaterThanOrEqual(1);
});

test('an uploading Label is a progressbar named for the file, with a value once progress is known', async () => {
	const { rerender } = await render(LabelHarness, { status: 'uploading' });
	const bar = page.getByRole('progressbar', { name: 'Uploading notes.txt', exact: true });
	await expect.element(bar).toBeInTheDocument();
	await expect.element(bar).not.toHaveAttribute('aria-valuenow');

	await rerender({ status: 'uploading', progress: 0.4 });
	await expect.element(bar).toHaveAttribute('aria-valuenow', '40');

	await rerender({ status: 'ready' });
	expect(page.getByRole('progressbar').elements()).toHaveLength(0);
});

test('a failed Label has the failure in its text', async () => {
	await render(LabelHarness, { status: 'error' });
	const root = page.getByText('notes.txt').element().closest('[data-slot="label"]')!;
	expect(root.textContent).toContain('Upload failed');
});

test('in forced colors a label has a 1px CanvasText edge inside its box', async (context) => {
	const system = await forcedColors(context);
	await render(LabelHarness);
	const label = document.querySelector('[data-slot="label"]');
	if (!label) throw new Error('no label');

	expect(outline(label)).toEqual(edge(system('CanvasText')));
});

test('in forced colors the upload progress bar of a label is CanvasText', async (context) => {
	const system = await forcedColors(context);
	await render(LabelHarness, { status: 'uploading', progress: 0.4 });
	const bar = document.querySelector('.palta-label-bar');
	if (!bar) throw new Error('the label has no progress bar');

	expect(getComputedStyle(bar).backgroundColor).toBe(system('CanvasText'));
});

test('in forced colors a hovered menu button has a 1px Highlight line inside its box', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(LabelHarness, { actions: true });
	const more = page.getByRole('button', { name: 'Actions for notes.txt', exact: true });

	await userEvent.hover(more);
	expect(more.element().matches(':hover')).toBe(true);
	expect(lines(more.element())).toContainEqual(edge(system('Highlight')));
});

test('in forced colors an open menu button has a 1px Highlight line inside its box', async (context) => {
	const system = await forcedColors(context);
	await render(LabelHarness, { actions: true });
	const more = page.getByRole('button', { name: 'Actions for notes.txt', exact: true });

	await tab(more);
	await userEvent.keyboard('{Enter}');
	await expect.element(page.getByRole('menuitem', { name: 'Rename' })).toHaveFocus();
	await expect.element(more).toHaveAttribute('data-state', 'open');
	expect(more.element().matches(':hover')).toBe(false);
	expect(outline(more.element())).toEqual(edge(system('Highlight')));
});
