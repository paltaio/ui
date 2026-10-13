import axe from 'axe-core';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { composingKeydown } from '../../keys/composition.test.utils.js';
import { resolve } from '../style.test.utils.js';
import TreeHarness from './TreeHarness.test.svelte';

const tree = () => page.getByRole('tree', { name: 'Files' });
const item = (name: string) => page.getByRole('treeitem', { name, exact: true });
const state = () => page.getByTestId('state');

function part(name: string, slot: string) {
	const node = item(name).element().querySelector<HTMLElement>(`[data-slot="${slot}"]`);
	if (!node) throw new Error(`${name} renders no ${slot}`);
	return node;
}

const row = (name: string) => part(name, 'tree-row');
const chevron = (name: string) => part(name, 'tree-chevron');
const collapse = (name: string) => part(name, 'tree-group').parentElement as HTMLElement;
const tabStops = () => [...tree().element().querySelectorAll('[role="treeitem"][tabindex="0"]')];
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Moves focus into the tree from the field before it. */
async function tabIn() {
	await page.getByRole('textbox', { name: 'Start' }).click();
	await userEvent.tab();
}

async function expectFocus(name: string) {
	await expect.element(item(name)).toHaveFocus();
}

// Parks the mouse away from the tree, so no row starts the next test hovered.
afterEach(async () => {
	const start = page.getByRole('textbox', { name: 'Start' });
	if (start.query()) await start.hover({ force: true });
});

test('wires roles, levels, sizes, positions, and open state, with data-slot on each part', async () => {
	await render(TreeHarness, { expanded: ['src', 'src/lib'] });

	await expect.element(tree()).toHaveAttribute('data-slot', 'tree');
	await expect.element(item('src')).toHaveAttribute('data-slot', 'tree-item');
	for (const [name, level, size, position] of [
		['docs', 1, 6, 1],
		['src', 1, 6, 2],
		['README.md', 1, 6, 6],
		['lib', 2, 3, 1],
		['assets', 2, 3, 3],
		['index.ts', 3, 1, 1]
	] as const) {
		await expect.element(item(name)).toHaveAttribute('aria-level', String(level));
		await expect.element(item(name)).toHaveAttribute('aria-setsize', String(size));
		await expect.element(item(name)).toHaveAttribute('aria-posinset', String(position));
	}

	await expect.element(item('src')).toHaveAttribute('aria-expanded', 'true');
	await expect.element(item('docs')).toHaveAttribute('aria-expanded', 'false');
	// A lazy parent with no children yet is a parent too.
	await expect.element(item('remote')).toHaveAttribute('aria-expanded', 'false');
	for (const leaf of ['index.ts', 'app.ts', 'README.md']) {
		await expect.element(item(leaf)).not.toHaveAttribute('aria-expanded');
	}

	const group = part('src', 'tree-group');
	expect(group.getAttribute('role')).toBe('group');
	expect(group.contains(item('lib').element())).toBe(true);
	expect(row('src').contains(chevron('src'))).toBe(true);
	expect(part('src', 'tree-content').textContent?.trim()).toBe('src');
	// A closed parent keeps its children in the DOM, hidden.
	await expect.element(page.elementLocator(collapse('docs'))).not.toBeVisible();

	await expect.element(item('src')).toHaveAttribute('aria-selected', 'false');
	await expect.element(item('archive')).not.toHaveAttribute('aria-selected');
	await expect.element(item('archive')).toHaveAttribute('aria-disabled', 'true');
});

test('the selected row is the one row in the tab order, else the first row', async () => {
	const { rerender } = await render(TreeHarness, { selected: 'src/app', expanded: ['src'] });

	await expect.element(item('app.ts')).toHaveAttribute('aria-selected', 'true');
	await expect.element(item('app.ts')).toHaveAttribute('tabindex', '0');
	expect(tabStops()).toHaveLength(1);
	await tabIn();
	await expectFocus('app.ts');

	// Inside a closed parent the selected row does not show.
	await rerender({ expanded: [] });
	await expect.element(item('docs')).toHaveAttribute('tabindex', '0');
	await rerender({ selected: undefined });
	await expect.element(item('docs')).toHaveAttribute('tabindex', '0');
	expect(tabStops()).toHaveLength(1);
});

test('the tab stop follows focus, and goes back to the selected row once focus leaves', async () => {
	await render(TreeHarness, { selected: 'src' });
	await tabIn();
	await expectFocus('src');

	await userEvent.keyboard('{ArrowDown}');
	await expectFocus('Éditions');
	await expect.element(item('Éditions')).toHaveAttribute('tabindex', '0');
	expect(tabStops()).toHaveLength(1);

	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'After' })).toHaveFocus();
	await expect.element(item('src')).toHaveAttribute('tabindex', '0');
	await userEvent.tab({ shift: true });
	await expectFocus('src');
});

test('Down and Up move through the rows that show; Home and End go to the first and last', async () => {
	await render(TreeHarness, { expanded: ['src'] });
	await tabIn();
	await expectFocus('docs');

	for (const name of ['src', 'lib', 'app.ts', 'assets', 'Éditions', 'archive', 'remote']) {
		await userEvent.keyboard('{ArrowDown}');
		await expectFocus(name);
	}
	await userEvent.keyboard('{ArrowUp}');
	await expectFocus('archive');
	await userEvent.keyboard('{End}');
	await expectFocus('README.md');
	await userEvent.keyboard('{ArrowDown}');
	await expectFocus('README.md');
	await userEvent.keyboard('{Home}');
	await expectFocus('docs');
	await userEvent.keyboard('{ArrowUp}');
	await expectFocus('docs');
});

test('Right opens a closed parent, then moves to its first child; on a leaf it does nothing', async () => {
	const onExpandedChange = vi.fn();
	await render(TreeHarness, { onExpandedChange });
	await tabIn();

	await userEvent.keyboard('{ArrowRight}');
	await expect.element(item('docs')).toHaveAttribute('aria-expanded', 'true');
	await expectFocus('docs');
	expect(onExpandedChange).toHaveBeenCalledExactlyOnceWith(['docs']);

	await userEvent.keyboard('{ArrowRight}');
	await expectFocus('guide.md');
	await userEvent.keyboard('{ArrowRight}');
	await expectFocus('guide.md');
	expect(onExpandedChange).toHaveBeenCalledOnce();
});

test('Left closes an open parent, else moves to its parent', async () => {
	const onExpandedChange = vi.fn();
	await render(TreeHarness, { expanded: ['src', 'src/lib'], onExpandedChange });
	await tabIn();
	await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
	await expectFocus('index.ts');

	await userEvent.keyboard('{ArrowLeft}');
	await expectFocus('lib');
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(item('lib')).toHaveAttribute('aria-expanded', 'false');
	await expectFocus('lib');
	expect(onExpandedChange).toHaveBeenLastCalledWith(['src']);

	await userEvent.keyboard('{ArrowLeft}');
	await expectFocus('src');
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(state()).toHaveTextContent('none |');
	await userEvent.keyboard('{ArrowLeft}');
	await expectFocus('src');
	expect(onExpandedChange).toHaveBeenCalledTimes(2);
});

test('in right-to-left text Left opens and moves in, and Right moves out and closes', async () => {
	await render(TreeHarness, { dir: 'rtl' });
	await tabIn();

	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(item('docs')).toHaveAttribute('aria-expanded', 'true');
	await userEvent.keyboard('{ArrowLeft}');
	await expectFocus('guide.md');
	await userEvent.keyboard('{ArrowRight}');
	await expectFocus('docs');
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(item('docs')).toHaveAttribute('aria-expanded', 'false');
});

test('Enter and Space select the focused row; a disabled row takes focus but not selection', async () => {
	const onSelectedChange = vi.fn();
	await render(TreeHarness, { onSelectedChange });
	await tabIn();

	await userEvent.keyboard('{Enter}');
	await expect.element(item('docs')).toHaveAttribute('aria-selected', 'true');
	expect(onSelectedChange).toHaveBeenCalledExactlyOnceWith('docs');

	await userEvent.keyboard('{ArrowDown}{ArrowDown}');
	await userEvent.keyboard(' ');
	await expect.element(item('Éditions')).toHaveAttribute('aria-selected', 'true');
	await expect.element(item('docs')).toHaveAttribute('aria-selected', 'false');

	await userEvent.keyboard('{ArrowDown}');
	await expectFocus('archive');
	await userEvent.keyboard('{Enter}');
	await userEvent.keyboard(' ');
	await expect.element(state()).toHaveTextContent('editions |');
	expect(onSelectedChange).toHaveBeenCalledTimes(2);
});

test('typeahead matches labels with diacritics folded, and the row text where no label is set', async () => {
	const onSelectedChange = vi.fn();
	await render(TreeHarness, { onSelectedChange });
	await tabIn();

	await userEvent.keyboard('edi');
	await expectFocus('Éditions');
	await wait(600);
	await userEvent.keyboard('rea');
	await expectFocus('README.md');
	await wait(600);
	await userEvent.keyboard('rem');
	await expectFocus('remote');
	// A space while typing goes on with the search instead of selecting.
	await wait(600);
	await userEvent.keyboard('d ');
	await expectFocus('docs');
	expect(onSelectedChange).not.toHaveBeenCalled();
});

test('the keys of an input method composition neither move, open, nor select', async () => {
	const onSelectedChange = vi.fn();
	const onExpandedChange = vi.fn();
	await render(TreeHarness, { onSelectedChange, onExpandedChange });
	await tabIn();
	await expectFocus('docs');

	for (const as of ['safari', 'composing'] as const) {
		for (const key of ['Enter', ' ', 'ArrowDown', 'ArrowRight', 'e']) {
			const event = composingKeydown(item('docs').element(), key, as);
			expect.soft(event.defaultPrevented, `${as} ${key}`).toBe(false);
		}
	}
	await new Promise((done) => requestAnimationFrame(done));
	await expectFocus('docs');
	await expect.element(item('docs')).toHaveAttribute('aria-expanded', 'false');
	await expect.element(item('docs')).toHaveAttribute('aria-selected', 'false');
	expect(onSelectedChange).not.toHaveBeenCalled();
	expect(onExpandedChange).not.toHaveBeenCalled();
});

test('* opens every closed parent on the level of the focused row', async () => {
	const onExpandedChange = vi.fn();
	await render(TreeHarness, { onExpandedChange });
	await tabIn();

	await userEvent.keyboard('*');
	expect(onExpandedChange).toHaveBeenCalledExactlyOnceWith(['docs', 'src', 'remote']);
	await expect.element(item('lib')).toBeVisible();
	await expect.element(item('lib')).toHaveAttribute('aria-expanded', 'false');
	await expectFocus('docs');

	await userEvent.keyboard('*');
	expect(onExpandedChange).toHaveBeenCalledOnce();
});

test('a click on a row selects and focuses it; a click on the chevron toggles without selecting', async () => {
	const onSelectedChange = vi.fn();
	const onExpandedChange = vi.fn();
	await render(TreeHarness, { onSelectedChange, onExpandedChange });

	await userEvent.click(row('src'));
	await expect.element(item('src')).toHaveAttribute('aria-selected', 'true');
	await expectFocus('src');
	expect(onSelectedChange).toHaveBeenCalledExactlyOnceWith('src');
	expect(onExpandedChange).not.toHaveBeenCalled();

	await userEvent.click(chevron('docs'));
	await expect.element(item('docs')).toHaveAttribute('aria-expanded', 'true');
	await expect.element(item('src')).toHaveAttribute('aria-selected', 'true');
	await userEvent.click(chevron('docs'));
	await expect.element(item('docs')).toHaveAttribute('aria-expanded', 'false');
	expect(onExpandedChange.mock.calls).toEqual([[['docs']], [[]]]);

	await userEvent.click(row('archive'));
	await expectFocus('archive');
	expect(onSelectedChange).toHaveBeenCalledOnce();
});

test('a double click on a parent toggles it; on a leaf it only selects', async () => {
	const onExpandedChange = vi.fn();
	await render(TreeHarness, { onExpandedChange });

	await userEvent.dblClick(row('src'));
	await expect.element(item('src')).toHaveAttribute('aria-expanded', 'true');
	await expect.element(item('src')).toHaveAttribute('aria-selected', 'true');
	await userEvent.dblClick(row('src'));
	await expect.element(item('src')).toHaveAttribute('aria-expanded', 'false');

	await userEvent.dblClick(row('README.md'));
	await expect.element(item('README.md')).toHaveAttribute('aria-selected', 'true');
	expect(onExpandedChange).toHaveBeenCalledTimes(2);
});

test('opening a lazy parent asks for its children and shows loading until they render', async () => {
	const onExpandedChange = vi.fn();
	const { rerender } = await render(TreeHarness, { onExpandedChange });

	await userEvent.click(chevron('remote'));
	expect(onExpandedChange).toHaveBeenCalledExactlyOnceWith(['remote']);
	await expect.element(item('remote')).toHaveAttribute('aria-busy', 'true');
	await expect.element(item('remote')).toHaveAttribute('aria-expanded', 'true');
	await expect.element(item('remote').getByRole('status')).toBeVisible();
	await expect.element(item('remote').getByRole('status')).toHaveTextContent('Loading');
	expect(chevron('remote').querySelector('[role="status"]')).not.toBeNull();
	// No row stands in for the children: the group is empty and has no height.
	const group = part('remote', 'tree-group');
	expect(group.children).toHaveLength(0);
	expect(group.getBoundingClientRect().height).toBe(0);

	// A rerender replaces every harness prop, which drops the open rows bound inside it.
	await rerender({ expanded: ['remote'], remote: [{ value: 'remote/notes', label: 'notes.txt' }] });
	await expect.element(item('notes.txt')).toBeVisible();
	await expect.element(item('notes.txt')).toHaveAttribute('aria-level', '2');
	await expect.element(item('remote')).not.toHaveAttribute('aria-busy');
	expect(page.getByRole('status').query()).toBeNull();
});

test('loading puts a spinner in the box of the chevron and hides the children', async () => {
	const remote = [{ value: 'remote/notes', label: 'notes.txt' }];
	const props = { expanded: ['remote'], remote };
	const { rerender } = await render(TreeHarness, props);
	await expect.element(item('notes.txt')).toBeVisible();
	const boxes = (slot: string) =>
		[row('remote'), chevron('remote'), chevron('remote').querySelector(slot)].map((node) => {
			if (!node) throw new Error(`the chevron has no ${slot}`);
			return node.getBoundingClientRect();
		});
	const before = boxes('[data-slot="icon"]');

	await rerender({ ...props, remoteLoading: true });
	await expect.element(item('remote')).toHaveAttribute('aria-busy', 'true');
	await expect.element(item('remote')).toHaveAttribute('aria-expanded', 'true');
	await expect.element(item('remote').getByRole('status')).toBeVisible();
	expect(item('notes.txt').query()).toBeNull();
	expect(part('remote', 'tree-group').children).toHaveLength(0);
	// The chevron icon is square, so its turn leaves its box as the spinner's.
	for (const [index, box] of boxes('[data-slot="spinner"]').entries()) {
		for (const side of ['left', 'top', 'width', 'height'] as const) {
			expect(box[side]).toBeCloseTo(before[index][side], 1);
		}
	}

	await rerender({ ...props, remoteLoading: false });
	await expect.element(item('notes.txt')).toBeVisible();
	await expect.element(item('remote')).not.toHaveAttribute('aria-busy');
	expect(chevron('remote').querySelector('[data-slot="spinner"]')).toBeNull();
});

test('an open parent with no children shows the empty message, read with the row', async () => {
	const props = { expanded: ['docs', 'remote'], remoteEmpty: true };
	const { rerender } = await render(TreeHarness, props);
	await expect.element(item('remote').getByRole('status')).toHaveTextContent('Loading');
	expect(item('remote').element().querySelector('[data-slot="tree-empty"]')).toBeNull();

	await rerender({ ...props, remote: [], remoteHasChildren: false });
	const message = item('remote').getByRole('status');
	await expect.element(message).toBeVisible();
	await expect.element(message).toHaveTextContent('Empty folder');
	await expect.element(message).toHaveAttribute('data-slot', 'tree-empty');
	await expect.element(item('remote')).toHaveAccessibleDescription('Empty folder');
	await expect.element(item('remote')).toHaveAttribute('aria-expanded', 'true');
	await expect.element(item('remote')).not.toHaveAttribute('aria-busy');
	// Inside the group, with its text where the content of a child row starts.
	expect(message.element().parentElement).toBe(part('remote', 'tree-group'));
	const start =
		message.element().getBoundingClientRect().left +
		parseFloat(getComputedStyle(message.element()).paddingInlineStart);
	expect(start).toBeCloseTo(part('guide.md', 'tree-content').getBoundingClientRect().left, 1);

	// The message is not a row: the arrow keys pass it.
	await userEvent.click(row('remote'));
	await userEvent.keyboard('{ArrowDown}');
	await expectFocus('README.md');
});

test('the error message shows with a Retry that Tab reaches from the row, and focus returns to the row', async () => {
	const onRetry = vi.fn();
	const props = { expanded: ['remote'], onRetry };
	const { rerender } = await render(TreeHarness, { ...props, remoteError: true });
	const message = item('remote').getByRole('status');
	const retry = page.getByRole('button', { name: 'Retry' });

	await expect.element(message).toHaveTextContent('Could not list remote. Retry');
	await expect.element(message).toHaveAttribute('data-slot', 'tree-error');
	await expect.element(item('remote')).toHaveAccessibleDescription(/^Could not list remote\./);
	// An error ends the wait for children.
	await expect.element(item('remote')).not.toHaveAttribute('aria-busy');
	expect(chevron('remote').querySelector('[data-slot="spinner"]')).toBeNull();
	await expect.element(retry).toHaveAttribute('tabindex', '-1');

	await tabIn();
	await userEvent.keyboard('{End}{ArrowUp}');
	await expectFocus('remote');
	await expect.element(retry).not.toHaveAttribute('tabindex');
	await userEvent.tab();
	await expect.element(retry).toHaveFocus();
	await expect.element(item('remote')).toHaveAttribute('tabindex', '0');
	await userEvent.tab({ shift: true });
	await expectFocus('remote');
	await userEvent.tab();
	await userEvent.keyboard('{Enter}');
	expect(onRetry).toHaveBeenCalledOnce();

	// The retry clears the error, so the button goes away and the row loads again.
	await rerender({ ...props, remoteError: false });
	await expect.element(retry).not.toBeInTheDocument();
	await expectFocus('remote');
	await expect.element(item('remote')).toHaveAttribute('aria-busy', 'true');
	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'After' })).toHaveFocus();
});

test('selected and expanded are bindable both ways, and changes from outside report nothing', async () => {
	const onSelectedChange = vi.fn();
	const onExpandedChange = vi.fn();
	const { rerender } = await render(TreeHarness, { onSelectedChange, onExpandedChange });

	await userEvent.click(row('src'));
	await userEvent.click(chevron('src'));
	await expect.element(state()).toHaveTextContent('src | src');

	await rerender({ selected: 'docs/api', expanded: ['docs'] });
	await expect.element(item('api.md')).toHaveAttribute('aria-selected', 'true');
	await expect.element(page.elementLocator(collapse('src'))).not.toBeVisible();
	await expect.element(item('docs')).toHaveAttribute('aria-expanded', 'true');
	expect(onSelectedChange).toHaveBeenCalledOnce();
	expect(onExpandedChange).toHaveBeenCalledOnce();
});

test('reordered children keep their positions in document order', async () => {
	const { rerender } = await render(TreeHarness, { expanded: ['src'] });
	await expect.element(item('lib')).toHaveAttribute('aria-posinset', '1');

	await rerender({ reverse: true });
	await expect.element(item('lib')).toHaveAttribute('aria-posinset', '3');
	await expect.element(item('assets')).toHaveAttribute('aria-posinset', '1');
	await userEvent.click(row('assets'));
	await userEvent.keyboard('{ArrowDown}');
	await expectFocus('app.ts');
});

test('keys scroll the focused row into view while its open children fill the box', async () => {
	const remote = Array.from({ length: 20 }, (_, index) => ({
		value: `remote/${index + 1}`,
		label: `file ${index + 1}`
	}));
	await render(TreeHarness, { expanded: ['remote'], remote, height: '200px' });
	const box = page.getByTestId('scroll').element();
	const shows = (name: string) => {
		const rect = row(name).getBoundingClientRect();
		const view = box.getBoundingClientRect();
		return rect.top >= view.top && rect.bottom <= view.bottom;
	};
	// Firefox puts the scroll box in the tab order, so focus a row with a click.
	await userEvent.click(row('docs'));

	await userEvent.keyboard('{End}{ArrowUp}');
	await expectFocus('file 20');
	expect(shows('file 20')).toBe(true);
	await userEvent.keyboard('{ArrowLeft}');
	await expectFocus('remote');
	expect(shows('remote')).toBe(true);

	await userEvent.keyboard('{ArrowDown}');
	await expectFocus('file 1');
	box.scrollTop += row('remote').getBoundingClientRect().bottom - box.getBoundingClientRect().top;
	expect(shows('remote')).toBe(false);
	await userEvent.keyboard('{ArrowUp}');
	await expectFocus('remote');
	expect(shows('remote')).toBe(true);
});

test('when the focused row goes away, focus moves to its parent, else to the tab stop', async () => {
	const { rerender } = await render(TreeHarness, { expanded: ['src'] });
	await tabIn();
	await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
	await expectFocus('app.ts');

	await rerender({ expanded: ['src'], without: 'src/app' });
	await expect.element(item('app.ts')).not.toBeInTheDocument();
	await expectFocus('src');

	await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
	await expectFocus('Éditions');
	await rerender({ expanded: ['src'], without: 'editions' });
	await expect.element(item('Éditions')).not.toBeInTheDocument();
	await expectFocus('docs');
});

test('a row removed in the update that moved focus onto it hands focus to its parent', async () => {
	await render(TreeHarness, { expanded: ['src'], actions: true, removable: true });
	const button = page.getByRole('button', { name: 'Actions for app.ts' }).element() as HTMLElement;
	(page.getByRole('button', { name: 'After' }).element() as HTMLElement).focus();

	// As a menu item that deletes its row does: the row goes away in the update that also moves
	// focus back to the button in the row.
	button.click();
	button.focus();
	await expect.element(item('app.ts')).not.toBeInTheDocument();
	await expectFocus('src');
});

test('controls in a row stay out of the tab order until the row has focus, and show on hover and focus', async () => {
	await render(TreeHarness, { actions: true });
	const docs = page.getByRole('button', { name: 'Actions for docs' });
	const src = page.getByRole('button', { name: 'Actions for src' });
	const opacity = (button: typeof docs) => getComputedStyle(button.element()).opacity;

	await expect.element(docs).toHaveAttribute('tabindex', '-1');
	expect(opacity(src)).toBe('0');
	await userEvent.hover(row('src'));
	expect(opacity(src)).toBe('1');

	await tabIn();
	await expectFocus('docs');
	await expect.element(docs).not.toHaveAttribute('tabindex');
	expect(opacity(docs)).toBe('1');
	await userEvent.tab();
	await expect.element(docs).toHaveFocus();
	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'After' })).toHaveFocus();
	await expect.element(docs).toHaveAttribute('tabindex', '-1');
	expect(opacity(docs)).toBe('0');

	// A click on a control in the row leaves the selection alone.
	await docs.click();
	await expect.element(state()).toHaveTextContent('none |');
});

test('rows are the density row height, compact rows a step smaller, and the selected row lit', async () => {
	const { rerender } = await render(TreeHarness, { selected: 'docs' });
	const height = () => row('src').getBoundingClientRect().height;

	expect(height()).toBe(40);
	await rerender({ density: 'compact' });
	expect(height()).toBe(32);
	expect(getComputedStyle(row('docs')).backgroundColor).toBe(
		resolve('var(--palta-color-state-selected)', tree().element())
	);
});

test('every two rows that show have a 1px gap between them, in both densities', async () => {
	const { rerender } = await render(TreeHarness, { expanded: ['docs', 'src'] });
	const names = ['docs', 'guide.md', 'api.md', 'src', 'lib', 'app.ts'];

	for (const density of ['comfortable', 'compact'] as const) {
		await rerender({ density });
		const boxes = names.map((name) => row(name).getBoundingClientRect());
		for (const [index, box] of boxes.slice(1).entries()) {
			expect(box.top - boxes[index].bottom).toBe(1);
		}
		expect(boxes[0].height).toBe(density === 'compact' ? 32 : 40);
	}
});

test('the selected row keeps its fill under the pointer, and a row with an open menu keeps the hover fill', async () => {
	await render(TreeHarness, { selected: 'docs', actions: true });
	const fill = (name: string) => getComputedStyle(row(name)).backgroundColor;
	const selectedFill = resolve('var(--palta-color-state-selected)', tree().element());
	const hoverFill = resolve('var(--palta-color-state-hover)', tree().element());

	await userEvent.hover(row('docs'));
	await expect.poll(() => fill('docs')).toBe(selectedFill);
	await userEvent.hover(row('src'));
	await expect.poll(() => fill('src')).toBe(hoverFill);

	page
		.getByRole('button', { name: 'Actions for src' })
		.element()
		.setAttribute('aria-expanded', 'true');
	await page.getByRole('textbox', { name: 'Start' }).hover();
	await expect.poll(() => fill('README.md')).toBe('rgba(0, 0, 0, 0)');
	expect(fill('src')).toBe(hoverFill);
});

test('on a coarse pointer the chevron is 24px wide and keeps clear of the row content', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true))) {
		context.skip('the engine cannot emulate a touch screen');
	}
	await render(TreeHarness, { expanded: ['src'] });

	for (const name of ['src', 'lib']) {
		const box = chevron(name).getBoundingClientRect();
		expect(box.width).toBe(24);
		expect(box.right).toBeLessThanOrEqual(part(name, 'tree-content').getBoundingClientRect().left);
	}
});

test('opening animates the height and opacity of the children', async () => {
	await render(TreeHarness, { panelDuration: '10s' });
	await userEvent.click(chevron('docs'));
	const node = collapse('docs');

	await expect.poll(() => node.getAnimations().length).toBe(2);
	const animations = node.getAnimations() as CSSTransition[];
	expect(animations.map((animation) => animation.transitionProperty).sort()).toEqual([
		'height',
		'opacity'
	]);
	for (const animation of animations) {
		animation.pause();
		animation.currentTime = 5000;
	}
	const opacity = Number(getComputedStyle(node).opacity);
	expect(opacity).toBeGreaterThan(0);
	expect(opacity).toBeLessThan(1);
	for (const animation of animations) animation.finish();
	await expect.element(item('guide.md')).toBeVisible();
});

test('reduced motion opens at once, even with a duration set', async () => {
	await render(TreeHarness, { panelDuration: '10s', reducedMotion: true });
	await userEvent.click(chevron('docs'));

	await expect.element(item('guide.md')).toBeVisible();
	expect(collapse('docs').hasAttribute('data-animating')).toBe(false);
	expect(collapse('docs').getAnimations({ subtree: true })).toEqual([]);
});

test('prefers-reduced-motion opens at once', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	await render(TreeHarness, { panelDuration: '10s' });
	await userEvent.click(chevron('docs'));

	await expect.element(item('guide.md')).toBeVisible();
	expect(collapse('docs').hasAttribute('data-animating')).toBe(false);
	expect(collapse('docs').getAnimations({ subtree: true })).toEqual([]);
});

const frame = () => new Promise<number>((done) => requestAnimationFrame(done));
const remote = ['a', 'b', 'c'].map((name) => ({ value: `remote/${name}`, label: `${name}.txt` }));

/** Samples the top of the row below the lazy parent each frame until `stop`. */
function track() {
	const node = row('README.md');
	const samples = [{ top: node.getBoundingClientRect().top, time: performance.now() }];
	let sampling = true;
	const sample = () => {
		if (!sampling) return;
		samples.push({ top: node.getBoundingClientRect().top, time: performance.now() });
		requestAnimationFrame(sample);
	};
	requestAnimationFrame(sample);
	return {
		stop() {
			sampling = false;
			return samples;
		}
	};
}

/** Expects the row below to have moved down more than a row, a few pixels a frame, to its place. */
function expectSmooth(samples: { top: number; time: number }[]) {
	// A frame longer than 1/60 s counts as the movement over 1/60 s at the same speed, so a browser
	// that draws fewer frames under load does not read as a jump.
	const steps = samples
		.slice(1)
		.map(
			(sample, index) =>
				Math.abs(sample.top - samples[index].top) *
				Math.min(1, 1000 / 60 / (sample.time - samples[index].time))
		);
	const end = samples[samples.length - 1].top;
	expect(end - samples[0].top).toBeGreaterThan(row('README.md').getBoundingClientRect().height);
	expect(Math.max(...steps)).toBeLessThanOrEqual(6);
	expect(end).toBeCloseTo(row('README.md').getBoundingClientRect().top, 1);
}

/** The height the growth of the group starts from. */
function growsFrom(group: HTMLElement) {
	const height = group
		.getAnimations()
		.map((animation) => (animation.effect as KeyframeEffect).getKeyframes()[0])
		.find((keyframe) => 'height' in keyframe);
	return height?.height;
}

test('children that arrive in an open parent grow from closed and fade in', async () => {
	const props = { expanded: ['remote'], panelDuration: '2000ms' };
	const { rerender } = await render(TreeHarness, props);
	await expect.element(item('remote').getByRole('status')).toBeVisible();
	const group = part('remote', 'tree-group');
	expect(group.getBoundingClientRect().height).toBe(0);

	const motion = track();
	await rerender({ ...props, remote });
	await expect.poll(() => group.getAnimations().length).toBe(2);
	expect(growsFrom(group)).toBe('0px');
	await expect.poll(() => Number(getComputedStyle(group).opacity)).toBeGreaterThan(0.2);
	expect(getComputedStyle(group).overflow).toBe('hidden');
	await expect.poll(() => group.getAnimations().length, { timeout: 4000 }).toBe(0);
	await frame();
	expectSmooth(motion.stop());
	expect(group.getAttribute('style')).toBeNull();
});

test('children that load while the parent opens grow from closed once the open ends', async () => {
	const props = { panelDuration: '2000ms' };
	const { rerender } = await render(TreeHarness, props);
	const group = part('remote', 'tree-group');

	const motion = track();
	await userEvent.click(chevron('remote'));
	await expect.element(item('remote').getByRole('status')).toBeInTheDocument();
	await wait(100);
	await rerender({ ...props, expanded: ['remote'], remote });
	await expect.element(item('a.txt')).toBeInTheDocument();
	await frame();
	expect(collapse('remote').hasAttribute('data-animating')).toBe(true);
	expect(group.getAnimations()).toEqual([]);
	await expect.poll(() => group.getAnimations().length, { timeout: 4000 }).toBe(2);
	expect(collapse('remote').hasAttribute('data-animating')).toBe(false);
	expect(growsFrom(group)).toBe('0px');
	await expect.poll(() => group.getAnimations().length, { timeout: 5000 }).toBe(0);
	await frame();
	expectSmooth(motion.stop());
	expect(group.getAttribute('style')).toBeNull();
});

test('loading again or closing the parent stops the growth at once', async () => {
	const props = { expanded: ['remote'], panelDuration: '10s', remote, remoteLoading: false };
	const { rerender } = await render(TreeHarness, { ...props, remoteLoading: true });
	const group = part('remote', 'tree-group');

	await rerender(props);
	await expect.poll(() => group.getAnimations().length).toBe(2);
	await rerender({ ...props, remoteLoading: true });
	await expect.element(item('remote').getByRole('status')).toBeVisible();
	expect(group.getAnimations()).toEqual([]);
	expect(group.getBoundingClientRect().height).toBe(0);

	await rerender(props);
	await expect.poll(() => group.getAnimations().length).toBe(2);
	await userEvent.click(chevron('remote'));
	await expect.poll(() => group.getAnimations()).toEqual([]);
	expect(group.getAttribute('style')).toBeNull();
});

test('a lazy parent that mounts open with its children shows them at once, without growing', async () => {
	await render(TreeHarness, { expanded: ['remote'], remote, panelDuration: '2000ms' });
	await expect.element(item('c.txt')).toBeVisible();
	await frame();
	await frame();
	expect(collapse('remote').getAnimations({ subtree: true })).toEqual([]);
	await expect.element(item('remote')).not.toHaveAttribute('aria-busy');
});

test('under reduced motion children that arrive in an open parent show at once', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	for (const media of [false, true]) {
		await commands.emulateReducedMotion(media);
		const props = { expanded: ['remote'], panelDuration: '1000ms', reducedMotion: !media };
		const { rerender, unmount } = await render(TreeHarness, props);
		await expect.element(item('remote').getByRole('status')).toBeVisible();

		await rerender({ ...props, remote });
		await expect.element(item('c.txt')).toBeVisible();
		await frame();
		expect(part('remote', 'tree-group').getAnimations()).toEqual([]);
		await unmount();
	}
});

test('has no axe violations in both themes, loading and with each message', async () => {
	for (const remoteProps of [
		{ theme: 'carbon' },
		{ theme: 'graphite' },
		{ theme: 'carbon', remoteError: true },
		{ theme: 'graphite', remote: [], remoteHasChildren: false, remoteEmpty: true }
	]) {
		const { container, unmount } = await render(TreeHarness, {
			selected: 'src',
			expanded: ['src', 'remote'],
			actions: true,
			guides: true,
			...remoteProps
		});
		await expect.element(page.getByRole('status')).toBeVisible();
		// An open parent holds the rows of its children, which this rule takes for part of the
		// parent's visible label. Each row is named by its own text.
		const results = await axe.run(container, {
			rules: { 'label-content-name-mismatch': { enabled: false } }
		});
		expect(results.violations).toEqual([]);
		await unmount();
	}
});
