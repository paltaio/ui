import { flushSync, mount, unmount } from 'svelte';
import { expect, onTestFinished, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frames } from '../shared.test.utils.js';
import { computed } from '../style.test.utils.js';
import { listViewport, rect, tab, tabIn } from './tabs.test.utils.js';
import TabsHarness from './TabsHarness.test.svelte';

/** Inside the viewport, and clear of the fade at each edge with more content beyond it. */
function inView(name: string) {
	const viewport = listViewport();
	const fade = parseFloat(getComputedStyle(viewport).scrollPaddingInlineEnd);
	const box = rect(viewport);
	const target = rect(tab(name).element());
	const max = viewport.scrollWidth - viewport.clientWidth;
	const start = viewport.scrollLeft < 1 ? 0 : fade;
	const end = viewport.scrollLeft > max - 1 ? 0 : fade;
	return target.left >= box.left + start - 1 && target.right <= box.right - end + 1;
}

test('overflowing tabs scroll so the tab the keyboard reaches is in view, clear of the fades', async () => {
	const { rerender } = await render(TabsHarness, { many: true, value: 'host-01' });
	const viewport = listViewport();
	expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth);
	expect(parseFloat(getComputedStyle(viewport).scrollPaddingInlineEnd)).toBeGreaterThan(0);

	// The viewport stays out of the tab order; the tab list has one tab stop.
	await tabIn();
	await expect.element(tab('host-01')).toHaveFocus();
	expect(inView('host-06')).toBe(false);

	await userEvent.keyboard('{End}');
	await expect.element(tab('host-12')).toHaveFocus();
	await expect.poll(() => inView('host-12')).toBe(true);
	for (const name of ['host-11', 'host-10', 'host-09', 'host-08', 'host-07', 'host-06']) {
		await userEvent.keyboard('{ArrowLeft}');
		await expect.element(tab(name)).toHaveFocus();
		await expect.poll(() => inView(name)).toBe(true);
	}
	await userEvent.keyboard('{Home}');
	await expect.poll(() => viewport.scrollLeft).toBe(0);

	await rerender({ value: 'host-09' });
	await expect.poll(() => inView('host-09')).toBe(true);
	expect(document.scrollingElement?.scrollTop).toBe(0);
});

test('the selected tab of an overflowing list scrolls back into view when its count arrives', async () => {
	const { rerender } = await render(TabsHarness, { many: true, value: 'host-01' });
	await rerender({ value: 'host-11' });
	await expect.poll(() => inView('host-11')).toBe(true);
	const width = rect(tab('host-11').element()).width;

	await rerender({ marks: { 'host-11': { count: 1204 } } });
	await expect.poll(() => rect(tab('host-11').element()).width).toBeGreaterThan(width);
	await expect.poll(() => inView('host-11')).toBe(true);
});

test('the selected tab of an overflowing list scrolls back into view when the tabs before it grow', async () => {
	const { rerender } = await render(TabsHarness, { many: true, value: 'host-01' });
	await rerender({ value: 'host-11' });
	await expect.poll(() => inView('host-11')).toBe(true);
	const offset = () => (tab('host-11').element() as HTMLElement).offsetLeft;
	const left = offset();

	const marks = Object.fromEntries(
		Array.from({ length: 10 }, (_, i) => [
			`host-${String(i + 1).padStart(2, '0')}`,
			{ count: 1204 }
		])
	);
	await rerender({ marks });
	await expect.poll(offset).toBeGreaterThan(left);
	await expect.poll(() => inView('host-11')).toBe(true);
});

test('the selected tab of an overflowing list scrolls back into view when the list narrows before its first resize report', async () => {
	// Mounted, given a far tab, and narrowed in one task, so the list's resize observer first
	// reports after the narrowing.
	const props = $state({ many: true, value: 'host-01', width: '320px' });
	const target = document.body.appendChild(document.createElement('div'));
	const harness = mount(TabsHarness, { target, props });
	onTestFinished(async () => {
		await unmount(harness);
		target.remove();
	});
	flushSync();
	props.value = 'host-09';
	flushSync();
	expect(inView('host-09')).toBe(true);
	const width = listViewport().clientWidth;

	props.width = '180px';
	flushSync();
	expect(listViewport().clientWidth).toBeLessThan(width);
	await expect.poll(() => inView('host-09')).toBe(true);
});

test('the selected tab of an overflowing list scrolls back into view when the list narrows after its first resize report', async () => {
	const { rerender } = await render(TabsHarness, { many: true, value: 'host-01', width: '320px' });
	await rerender({ value: 'host-09' });
	await expect.poll(() => inView('host-09')).toBe(true);
	// The list's resize observer has reported by the second frame after the reveal.
	await frames(2);
	const width = listViewport().clientWidth;

	await rerender({ width: '180px' });
	await expect.poll(() => listViewport().clientWidth).toBeLessThan(width);
	await expect.poll(() => inView('host-09')).toBe(true);
});

test('an overflowing list fades each edge that has tabs beyond it, and only those', async () => {
	const { rerender } = await render(TabsHarness, { many: true, value: 'host-01' });
	/** Whether the start and the end edge of the viewport fade. */
	const fades = () => {
		const style = getComputedStyle(listViewport());
		return ['start', 'end'].map(
			(edge) => parseFloat(style.getPropertyValue(`--palta-scroll-area-fade-x-${edge}`)) > 0
		);
	};

	await expect.poll(fades).toEqual([false, true]);
	await rerender({ value: 'host-06' });
	await expect.poll(fades).toEqual([true, true]);
	await rerender({ value: 'host-12' });
	await expect.poll(fades).toEqual([true, false]);
});

test('at every scroll position at least 8px of tab text lies under each edge fade that has tabs beyond it', async () => {
	await render(TabsHarness, { many: true, value: 'host-01' });
	const viewport = listViewport();
	const fade = parseFloat(
		computed('padding-inline-start', 'var(--palta-scroll-area-fade)', viewport)
	);
	expect(fade).toBeGreaterThan(0);
	// The text of each tab, without its padding.
	const texts = page
		.getByRole('tab')
		.elements()
		.map((node) => {
			const range = document.createRange();
			range.selectNodeContents(node);
			return range;
		});
	const box = rect(viewport);
	/** How much of the band from `from` to `to` the tabs' text covers. */
	const under = (from: number, to: number) =>
		texts.reduce((sum, range) => {
			const text = range.getBoundingClientRect();
			return sum + Math.max(0, Math.min(text.right, to) - Math.max(text.left, from));
		}, 0);

	const max = viewport.scrollWidth - viewport.clientWidth;
	expect(max).toBeGreaterThan(0);
	const bare: string[] = [];
	for (let position = 0; position <= max; position++) {
		viewport.scrollLeft = position;
		// An edge has tabs beyond it while the list scrolls at least 1px further that way.
		if (position >= 1 && under(box.left, box.left + fade) < 8) bare.push(`start at ${position}`);
		if (max - position >= 1 && under(box.right - fade, box.right) < 8) {
			bare.push(`end at ${position}`);
		}
	}
	expect(bare).toEqual([]);
});

test('an overflowing list with closable tabs keeps the fade length of a plain scroll area', async () => {
	await render(TabsHarness, { terminals: 8, width: '240px' });
	const viewport = listViewport();
	expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth);
	const length = (value: string) => computed('padding-inline-start', value, viewport);
	expect(length('var(--palta-scroll-area-fade)')).toBe(length('var(--palta-fade)'));
});
