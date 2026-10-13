import axe from 'axe-core';
import { expect, onTestFinished, test, vi } from 'vitest';
import { cdp, page, server } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SkeletonHarness from './SkeletonHarness.test.svelte';
import SkeletonItem from './SkeletonItem.svelte';

const byTestId = (id: string) => page.getByTestId(id).element() as HTMLElement;

/** The length a token holds, in pixels, as an element in the frame resolves it. */
function length(token: string) {
	const probe = document.createElement('div');
	probe.style.inlineSize = `var(${token})`;
	byTestId('frame').append(probe);
	const value = probe.getBoundingClientRect().width;
	probe.remove();
	return value;
}

test('reads the loading message, hidden from view, and hides the items', async () => {
	const { container } = await render(SkeletonHarness, { lines: 3, second: true });
	const label = page.getByText('Loading');

	await expect.element(label).toHaveAttribute('data-slot', 'skeleton-label');
	const element = label.element();
	expect(element.parentElement).toBe(byTestId('root'));
	expect(element.closest('[aria-hidden="true"]')).toBeNull();
	expect(getComputedStyle(element).position).toBe('absolute');
	expect(getComputedStyle(element).clipPath).toBe('inset(50%)');
	expect(element.getBoundingClientRect().width).toBeLessThanOrEqual(1);

	const items = container.querySelectorAll('[data-slot="skeleton-item"]');
	expect(items).toHaveLength(2);
	for (const item of items) expect(item.getAttribute('aria-hidden')).toBe('true');
	expect(byTestId('root').textContent?.trim()).toBe('Loading');
});

test('label overrides the loading message, which Config can change', async () => {
	const { rerender } = await render(SkeletonHarness, { label: 'Loading sessions' });
	await expect.element(page.getByTestId('root')).toHaveTextContent('Loading sessions');

	await rerender({ label: undefined, messages: { loading: 'Cargando' } });
	await expect.element(page.getByTestId('root')).toHaveTextContent('Cargando');
});

test('a text item is one line box of its parent, with a 0.6em bar', async () => {
	await render(SkeletonHarness);
	const item = byTestId('text');

	expect(item.dataset.shape).toBe('text');
	expect(item.getBoundingClientRect().height).toBe(
		parseFloat(getComputedStyle(byTestId('frame')).lineHeight)
	);
	expect(parseFloat(getComputedStyle(item, '::before').height)).toBeCloseTo(9.6, 1);
	// The bar's margin stays inside the item, which starts where the region starts.
	expect(item.getBoundingClientRect().top).toBe(byTestId('root').getBoundingClientRect().top);
	expect(byTestId('root').getBoundingClientRect().height).toBe(24);
	expect(item.querySelectorAll('[data-slot="skeleton-line"]')).toHaveLength(0);
});

test('lines renders one line each, the last one 60% wide', async () => {
	await render(SkeletonHarness, { lines: 3 });
	const item = byTestId('text');
	const lines = item.querySelectorAll('[data-slot="skeleton-line"]');

	expect(lines).toHaveLength(3);
	expect(item.getBoundingClientRect().height).toBe(72);
	const width = item.getBoundingClientRect().width;
	expect(lines[0].getBoundingClientRect().width).toBe(width);
	expect(lines[2].getBoundingClientRect().width).toBeCloseTo(width * 0.6, 1);
});

test('in forced colors every shape is filled with GrayText', async (context) => {
	if (server.browser !== 'chromium') context.skip('the engine cannot emulate forced colors');
	const session = cdp();
	onTestFinished(async () => {
		await session.send('Emulation.setEmulatedMedia', { features: [] });
	});
	await session.send('Emulation.setEmulatedMedia', {
		features: [{ name: 'forced-colors', value: 'active' }]
	});
	await render(SkeletonHarness, { second: true, block: true });
	expect(matchMedia('(forced-colors: active)').matches).toBe(true);

	const probe = document.createElement('span');
	probe.style.cssText = 'background-color: GrayText; forced-color-adjust: none';
	byTestId('frame').append(probe);
	const gray = getComputedStyle(probe).backgroundColor;
	probe.remove();
	expect(getComputedStyle(byTestId('text'), '::before').backgroundColor).toBe(gray);
	expect(getComputedStyle(byTestId('circle')).backgroundColor).toBe(gray);
	expect(getComputedStyle(byTestId('block')).backgroundColor).toBe(gray);
});

test('each shape takes its default size', async () => {
	await render(SkeletonHarness, { second: true, block: true });
	const root = byTestId('root').getBoundingClientRect();
	const [text, circle, block] = ['text', 'circle', 'block'].map((id) =>
		byTestId(id).getBoundingClientRect()
	);

	expect(byTestId('circle').dataset.shape).toBe('circle');
	expect(byTestId('block').dataset.shape).toBe('block');
	expect(text.width).toBe(root.width);
	expect(text.height).toBe(parseFloat(getComputedStyle(byTestId('frame')).lineHeight));
	expect(circle.width).toBe(length('--palta-icon-md'));
	expect(circle.height).toBe(length('--palta-icon-md'));
	expect(block.width).toBe(root.width);
	expect(block.height).toBe(length('--palta-control-md'));
	expect(getComputedStyle(byTestId('root')).cursor).toBe('progress');
});

test('class, ref, and other attributes reach the elements', async () => {
	await render(SkeletonHarness, {
		rootClass: ['region', { busy: true }],
		itemClass: 'title'
	});

	expect([...byTestId('root').classList]).toEqual(['palta-skeleton', 'region', 'busy']);
	expect([...byTestId('text').classList]).toEqual(['palta-skeleton-item', 'title']);
	await expect.element(page.getByTestId('refs')).toHaveTextContent('skeleton skeleton-item');
});

test('an item outside Skeleton.Root throws an error that names it', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	vi.spyOn(console, 'error').mockImplementation(() => {});
	await expect(render(SkeletonItem)).rejects.toThrow('Skeleton.Item must be inside Skeleton.Root');
});

test('has no axe violations in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		const { container, unmount } = await render(SkeletonHarness, {
			theme,
			lines: 3,
			second: true,
			block: true
		});
		expect((await axe.run(container)).violations).toEqual([]);
		await unmount();
	}
});
