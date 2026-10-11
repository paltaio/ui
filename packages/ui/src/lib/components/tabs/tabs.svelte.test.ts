import axe from 'axe-core';
import type { ComponentProps } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import TabsHarness from './TabsHarness.test.svelte';
import TabsTrigger from './TabsTrigger.svelte';

const tab = (name: string) => page.getByRole('tab', { name });
const list = () => page.getByRole('tablist');
const state = () => page.getByTestId('state');

function indicator() {
	const node = list().element().querySelector<HTMLElement>('[data-slot="tabs-indicator"]');
	if (!node) throw new Error('the list renders no indicator');
	return node;
}

/** Moves focus into the harness from its first field, so Tab starts from a known place. */
async function tabIn() {
	await page.getByRole('textbox', { name: 'Start' }).click();
	await userEvent.tab();
}

const rect = (node: Element) => node.getBoundingClientRect();

/**
 * The farthest, in pixels, that an edge of the indicator is from where it belongs: on the tab, or
 * for a line, along its bottom 2px. Layout offsets are whole pixels, so up to one is in place.
 */
function offset(name: string, line: boolean) {
	const box = rect(indicator());
	const target = rect(tab(name).element());
	const top = line ? target.bottom - 2 : target.top;
	return Math.max(
		Math.abs(box.left - target.left),
		Math.abs(box.right - target.right),
		Math.abs(box.top - top),
		Math.abs(box.bottom - target.bottom)
	);
}

const expectUnder = (name: string) => expect.poll(() => offset(name, true)).toBeLessThan(1);
const expectOn = (name: string) => expect.poll(() => offset(name, false)).toBeLessThan(1);

/** The transitions running on the indicator. */
const transitions = () => indicator().getAnimations() as CSSTransition[];

async function running() {
	await expect.poll(() => transitions().length).toBeGreaterThan(0);
	const animations = transitions();
	for (const animation of animations) animation.pause();
	return animations;
}

function seek(animations: Animation[], fraction: number) {
	for (const animation of animations) {
		animation.currentTime = Number(animation.effect?.getComputedTiming().duration) * fraction;
	}
}

function finishAll() {
	for (const animation of transitions()) animation.finish();
}

const left = () => rect(indicator()).left;

test('roles, ids and states wire each tab to its panel', async () => {
	await render(TabsHarness);
	const files = tab('Files').element();
	const panel = page.getByRole('tabpanel', { name: 'Files' });

	await expect.element(list()).toHaveAccessibleName('Panel');
	await expect.element(list()).toHaveAttribute('data-slot', 'tabs-list');
	await expect.element(list()).not.toHaveAttribute('aria-orientation');
	await expect.element(page.getByTestId('root')).toHaveAttribute('data-slot', 'tabs');
	await expect.element(tab('Files')).toHaveAttribute('aria-selected', 'true');
	await expect.element(tab('Files')).toHaveAttribute('data-state', 'active');
	await expect.element(tab('Files')).toHaveAttribute('type', 'button');
	await expect.element(tab('Files')).toHaveAttribute('data-slot', 'tabs-trigger');
	await expect.element(tab('Terminal')).toHaveAttribute('aria-selected', 'false');
	await expect.element(tab('Terminal')).toHaveAttribute('data-state', 'inactive');
	await expect.element(panel).toHaveAttribute('data-slot', 'tabs-content');
	await expect.element(panel).toHaveAttribute('aria-labelledby', files.id);
	await expect.element(tab('Files')).toHaveAttribute('aria-controls', panel.element().id);

	// Unselected panels are not in the DOM, so their tabs point at nothing.
	expect(page.getByRole('tabpanel').all()).toHaveLength(1);
	await expect.element(tab('Terminal')).not.toHaveAttribute('aria-controls');

	// A value with a space still makes one id each, so the references resolve.
	await tab('Event log').click();
	const events = page.getByRole('tabpanel', { name: 'Event log' });
	await expect.element(events).toBeVisible();
	await expect.element(tab('Event log')).toHaveAttribute('aria-controls', events.element().id);
	for (const name of ['Event log', 'Files', 'Terminal']) {
		expect(tab(name).element().id).not.toMatch(/\s/);
	}
	expect(events.element().id).not.toMatch(/\s/);
});

test('a click selects the tab, swaps the panel, and reports the change once', async () => {
	const onValueChange = vi.fn();
	await render(TabsHarness, { onValueChange });

	await tab('Terminal').click();
	await expect.element(tab('Terminal')).toHaveAttribute('aria-selected', 'true');
	await expect.element(tab('Files')).toHaveAttribute('aria-selected', 'false');
	await expect.element(page.getByTestId('terminal')).toBeVisible();
	await expect.element(page.getByTestId('files')).not.toBeInTheDocument();
	await expect.element(state()).toHaveTextContent('terminal');

	await tab('Terminal').click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('terminal');
});

test('value is bindable both ways, and a change from outside reports nothing', async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(TabsHarness, { onValueChange });

	await rerender({ value: 'event log' });
	await expect.element(tab('Event log')).toHaveAttribute('aria-selected', 'true');
	await expect.element(page.getByTestId('events')).toBeVisible();
	expect(onValueChange).not.toHaveBeenCalled();

	await tab('Files').click();
	await expect.element(state()).toHaveTextContent('files');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('files');
});

test('only the selected tab is in the tab order, and Tab goes on into its panel', async () => {
	await render(TabsHarness);

	expect(
		page
			.getByRole('tab')
			.elements()
			.map((node) => node.getAttribute('tabindex'))
	).toEqual(['0', '-1', '-1']);
	await tabIn();
	await expect.element(tab('Files')).toHaveFocus();
	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'Open deploy.ts' })).toHaveFocus();
	await userEvent.tab({ shift: true });
	await expect.element(tab('Files')).toHaveFocus();

	await tab('Terminal').click();
	await tabIn();
	await expect.element(tab('Terminal')).toHaveFocus();
	await userEvent.tab();
	await expect.element(page.getByTestId('terminal')).toHaveFocus();
	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'After' })).toHaveFocus();
});

test('a panel takes tabindex 0 only while it holds nothing that Tab stops on', async () => {
	const { rerender } = await render(TabsHarness, { value: 'terminal' });
	const terminal = page.getByTestId('terminal');

	await expect.element(terminal).toHaveAttribute('tabindex', '0');
	await rerender({ terminalButton: true });
	await expect.element(terminal).not.toHaveAttribute('tabindex');
	await rerender({ terminalButton: false });
	await expect.element(terminal).toHaveAttribute('tabindex', '0');

	await tab('Files').click();
	await expect.element(page.getByTestId('files')).not.toHaveAttribute('tabindex');
});

test('the arrows move and select with wrap, Home and End go to the ends', async () => {
	await render(TabsHarness);
	await tabIn();

	const steps: [string, string][] = [
		['{ArrowRight}', 'Terminal'],
		['{ArrowRight}', 'Event log'],
		['{ArrowRight}', 'Files'],
		['{ArrowLeft}', 'Event log'],
		['{Home}', 'Files'],
		['{End}', 'Event log']
	];
	for (const [key, name] of steps) {
		await userEvent.keyboard(key);
		await expect.element(tab(name)).toHaveFocus();
		await expect.element(tab(name)).toHaveAttribute('aria-selected', 'true');
		await expect.element(tab(name)).toHaveAttribute('tabindex', '0');
	}

	// Up and Down belong to a vertical list; a modifier leaves the key to the browser.
	for (const key of ['{ArrowDown}', '{ArrowUp}', '{Alt>}{ArrowRight}{/Alt}']) {
		await userEvent.keyboard(key);
		await expect.element(tab('Event log')).toHaveFocus();
		await expect.element(state()).toHaveTextContent('event log');
	}
});

test('disabled tabs are skipped by the arrows, ignore clicks, and pass on the tab stop', async () => {
	const { unmount } = await render(TabsHarness, { disabled: 'terminal' });
	await expect.element(tab('Terminal')).toBeDisabled();
	await expect.element(tab('Terminal')).toHaveAttribute('data-disabled', '');

	await tabIn();
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(tab('Event log')).toHaveFocus();
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(tab('Files')).toHaveFocus();
	await tab('Terminal').click({ force: true });
	await expect.element(state()).toHaveTextContent('files');
	await unmount();

	// The selected tab is disabled: the first enabled tab takes the tab stop.
	await render(TabsHarness, { disabled: 'files' });
	await expect.element(tab('Terminal')).toHaveAttribute('tabindex', '0');
	await tabIn();
	await expect.element(tab('Terminal')).toHaveFocus();
});

test('a vertical list moves with Up and Down and says it is vertical', async () => {
	await render(TabsHarness, { orientation: 'vertical' });
	await expect.element(list()).toHaveAttribute('aria-orientation', 'vertical');
	await expect.element(page.getByTestId('root')).toHaveAttribute('data-orientation', 'vertical');
	await tabIn();

	await userEvent.keyboard('{ArrowDown}');
	await expect.element(tab('Terminal')).toHaveFocus();
	await userEvent.keyboard('{ArrowUp}');
	await userEvent.keyboard('{ArrowUp}');
	await expect.element(tab('Event log')).toHaveFocus();
	await userEvent.keyboard('{ArrowRight}');
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(tab('Event log')).toHaveFocus();
	await expect.element(state()).toHaveTextContent('event log');
});

test('right to left, ArrowLeft moves to the next tab and ArrowRight to the previous one', async () => {
	await render(TabsHarness, { dir: 'rtl' });
	await tabIn();

	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(tab('Terminal')).toHaveFocus();
	await expect.element(state()).toHaveTextContent('terminal');
	await userEvent.keyboard('{ArrowRight}');
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(tab('Event log')).toHaveFocus();
	// The next tab is laid out to the left of the current one.
	expect(rect(tab('Terminal').element()).left).toBeLessThan(rect(tab('Files').element()).left);
});

test('manual activation moves focus with the arrows and selects with Enter or Space', async () => {
	const onValueChange = vi.fn();
	await render(TabsHarness, { activation: 'manual', onValueChange });
	await tabIn();

	await userEvent.keyboard('{ArrowRight}');
	await expect.element(tab('Terminal')).toHaveFocus();
	await expect.element(tab('Files')).toHaveAttribute('aria-selected', 'true');
	await expect.element(page.getByTestId('files')).toBeVisible();
	await userEvent.keyboard('{Enter}');
	await expect.element(tab('Terminal')).toHaveAttribute('aria-selected', 'true');

	await userEvent.keyboard('{ArrowRight}');
	await expect.element(tab('Event log')).toHaveFocus();
	await expect.element(state()).toHaveTextContent('terminal');
	await userEvent.keyboard(' ');
	await expect.element(state()).toHaveTextContent('event log');
	expect(onValueChange.mock.calls).toEqual([['terminal'], ['event log']]);
});

test('keepMounted keeps an unselected panel in the DOM, hidden, with its state', async () => {
	await render(TabsHarness, { keepMounted: true });
	const terminal = page.getByTestId('terminal');

	await expect.element(terminal).toBeInTheDocument();
	await expect.element(terminal).not.toBeVisible();
	await expect.element(tab('Terminal')).toHaveAttribute('aria-controls', terminal.element().id);

	await tab('Terminal').click();
	await userEvent.fill(page.getByRole('textbox', { name: 'Command' }), 'uptime');
	await tab('Files').click();
	await expect.element(terminal).not.toBeVisible();
	expect(terminal.element().hasAttribute('hidden')).toBe(true);
	await tab('Terminal').click();
	await expect.element(page.getByRole('textbox', { name: 'Command' })).toHaveValue('uptime');
});

test('a list above the panels keeps its height in a root too short for both', async () => {
	await render(TabsHarness, { height: '1.5rem' });
	const outer = list().element().closest('[data-slot="scroll-area"]') ?? list().element();
	expect(rect(outer).height).toBeGreaterThanOrEqual(rect(tab('Files').element()).height);
	expect(rect(page.getByTestId('files').element()).height).toBe(0);
});

test('the line sits under the selected tab from the first render, and follows a change', async () => {
	await render(TabsHarness, { duration: 5000 });
	await expectUnder('Files');
	expect(transitions()).toEqual([]);

	await tab('Event log').click();
	await running();
	finishAll();
	await expectUnder('Event log');
});

test('the segmented pill covers the selected segment', async () => {
	await render(TabsHarness, { variant: 'segmented' });

	for (const name of ['Files', 'Event log']) {
		await tab(name).click();
		await expectOn(name);
	}
	await expect.element(list()).toHaveAttribute('data-variant', 'segmented');
});

test('the indicator follows a resize of the list at once', async () => {
	const { rerender } = await render(TabsHarness, {
		value: 'terminal',
		duration: 5000,
		stretch: true,
		width: '480px'
	});
	await expectUnder('Terminal');
	const before = rect(tab('Terminal').element());

	await rerender({ width: '360px' });
	await expect.poll(() => rect(tab('Terminal').element()).left).not.toBe(before.left);
	await expectUnder('Terminal');
	expect(transitions()).toEqual([]);
});

test('the indicator follows a font-size change at once', async () => {
	const { rerender } = await render(TabsHarness, { value: 'terminal', duration: 5000 });
	await expectUnder('Terminal');
	const before = rect(tab('Terminal').element());

	await rerender({ textSize: '20px' });
	await expect.poll(() => rect(tab('Terminal').element()).width).toBeGreaterThan(before.width);
	await expectUnder('Terminal');
	expect(transitions()).toEqual([]);
	expect(rect(tab('Terminal').element()).height).toBe(before.height);
});

test('switching tabs moves no tab and no panel, during the slide or after it', async () => {
	await render(TabsHarness, { duration: 5000 });
	const tabs = page.getByRole('tab').elements();
	const layout = () => [
		...tabs.map((node) => rect(node).toJSON()),
		rect(list().element()).toJSON(),
		rect(page.getByRole('tabpanel').element()).top
	];
	const resting = layout();

	await tab('Terminal').click();
	seek(await running(), 0.5);
	expect(layout()).toEqual(resting);
	finishAll();
	await tab('Event log').click();
	finishAll();
	expect(layout()).toEqual(resting);
});

test('the line slides with transforms only, and a new change continues from where it is', async () => {
	await render(TabsHarness, { duration: 1000, easing: 'linear' });
	const start = left();

	await tab('Terminal').click();
	const slide = await running();
	expect(new Set(slide.map((animation) => animation.transitionProperty))).toEqual(
		new Set(['translate', 'scale'])
	);
	for (const animation of slide) {
		expect(animation.effect?.getComputedTiming().duration).toBe(1000);
		expect(animation.effect?.getComputedTiming().easing).toBe('linear');
	}
	seek(slide, 0.5);
	const midway = left();
	const end = rect(tab('Terminal').element()).left;
	expect(midway).toBeGreaterThan(start + 1);
	expect(midway).toBeLessThan(end - 1);

	await tab('Event log').click();
	await expect.poll(() => transitions().some((animation) => !slide.includes(animation))).toBe(true);
	const next = await running();
	seek(next, 0);
	expect(left()).toBeCloseTo(midway, 0);
	finishAll();
	await expectUnder('Event log');
});

test('the segmented pill slides its position and its size', async () => {
	await render(TabsHarness, { variant: 'segmented', duration: 1000 });

	await tab('Event log').click();
	const slide = await running();
	const properties = slide.map((animation) => animation.transitionProperty);
	expect(properties).toContain('translate');
	for (const property of properties) {
		expect(['translate', 'inline-size', 'block-size', 'width', 'height']).toContain(property);
	}
	finishAll();
	await expectOn('Event log');
});

test('reduced motion moves the indicator at once, even with a duration set', async () => {
	await render(TabsHarness, { duration: 5000, reducedMotion: true });

	await tab('Event log').click();
	await expectUnder('Event log');
	expect(transitions()).toEqual([]);
});

test('prefers-reduced-motion makes a set duration 0', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	await render(TabsHarness, { duration: 5000 });

	await tab('Event log').click();
	await expectUnder('Event log');
	expect(transitions()).toEqual([]);
});

test('overflowing tabs scroll so the tab the keyboard reaches is in view, clear of the fades', async () => {
	const { rerender } = await render(TabsHarness, { many: true, value: 'host-01' });
	const viewport = list().element().closest<HTMLElement>('[data-slot="scroll-area-viewport"]');
	if (!viewport) throw new Error('the list does not scroll');
	expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth);
	const fade = parseFloat(getComputedStyle(viewport).scrollPaddingInlineEnd);
	expect(fade).toBeGreaterThan(0);

	/** Inside the viewport, and clear of the fade at each edge with more content beyond it. */
	const inView = (name: string) => {
		const box = rect(viewport);
		const target = rect(tab(name).element());
		const max = viewport.scrollWidth - viewport.clientWidth;
		const start = viewport.scrollLeft < 1 ? 0 : fade;
		const end = viewport.scrollLeft > max - 1 ? 0 : fade;
		return target.left >= box.left + start - 1 && target.right <= box.right - end + 1;
	};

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

test('a Button from the child snippet is a tab', async () => {
	await render(TabsHarness, { button: true });
	const terminal = tab('Terminal');

	await expect.element(terminal).toHaveAttribute('data-slot', 'button');
	await expect.element(terminal).toHaveAttribute('aria-selected', 'false');
	await expect.element(terminal).toHaveAttribute('tabindex', '-1');
	await tabIn();
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(terminal).toHaveFocus();
	await expect.element(terminal).toHaveAttribute('aria-selected', 'true');
	await expect
		.element(terminal)
		.toHaveAttribute('aria-controls', page.getByTestId('terminal').element().id);
	await expectUnder('Terminal');

	await tab('Files').click();
	await terminal.click();
	await expect.element(state()).toHaveTextContent('terminal');
});

test('a part outside Tabs.Root throws an error that names it', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	vi.spyOn(console, 'error').mockImplementation(() => {});
	await expect(render(TabsTrigger, { value: 'files' })).rejects.toThrow(
		'Tabs.Trigger must be inside Tabs.Root'
	);
});

test('unmounting disconnects every observer it started', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	const observe = vi.spyOn(ResizeObserver.prototype, 'observe');
	const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect');
	const mutations = vi.spyOn(MutationObserver.prototype, 'observe');
	const stopped = vi.spyOn(MutationObserver.prototype, 'disconnect');
	const { unmount } = await render(TabsHarness, { keepMounted: true });
	await tab('Terminal').click();
	expect(observe).toHaveBeenCalled();
	expect(mutations).toHaveBeenCalled();

	await unmount();
	expect(new Set(disconnect.mock.contexts)).toEqual(new Set(observe.mock.contexts));
	expect(new Set(stopped.mock.contexts)).toEqual(new Set(mutations.mock.contexts));
});

test('both variants have no axe violations, contrast included, in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		for (const variant of ['line', 'segmented'] as const) {
			const { container, unmount } = await render(TabsHarness, {
				theme,
				variant,
				disabled: 'event log'
			});
			if (variant === 'line') await expectUnder('Files');
			else await expectOn('Files');
			expect((await axe.run(container)).violations).toEqual([]);
			for (const node of page.getByRole('tab').elements()) {
				const contrast = await axe.run(node, { runOnly: ['color-contrast'] });
				expect(contrast.violations).toEqual([]);
				expect(contrast.incomplete).toEqual([]);
			}
			await unmount();
		}
	}
});

/** The two edges of the glide pill, in pixels from the start of the list along its axis. */
function pill() {
	const style = getComputedStyle(indicator());
	return {
		start: parseFloat(style.getPropertyValue('--palta-tabs-pill-start')),
		end: parseFloat(style.getPropertyValue('--palta-tabs-pill-end'))
	};
}

const vertical = () => list().element().getAttribute('aria-orientation') === 'vertical';

/** Where the pill rests on a tab. */
function on(name: string) {
	const node = tab(name).element() as HTMLElement;
	const [at, size] = vertical()
		? [node.offsetTop, node.offsetHeight]
		: [node.offsetLeft, node.offsetWidth];
	return { start: at, end: at + size };
}

function viewport() {
	const node = list().element().closest<HTMLElement>('[data-slot="scroll-area-viewport"]');
	if (!node) throw new Error('the glide does not scroll');
	return node;
}

/** The scroll position of the track along the axis of the list. */
const scrolled = (node: HTMLElement) => (vertical() ? node.scrollTop : node.scrollLeft);
const range = (node: HTMLElement) =>
	vertical() ? node.scrollHeight - node.clientHeight : node.scrollWidth - node.clientWidth;

/** How far the middle of the tab is from the middle of the track. */
function offCenter(name: string) {
	const track = rect(viewport());
	const target = rect(tab(name).element());
	return vertical()
		? Math.abs(target.top + target.height / 2 - (track.top + track.height / 2))
		: Math.abs(target.left + target.width / 2 - (track.left + track.width / 2));
}

const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

/** The new animations on the indicator once a change has started `edges` of the pill, paused. */
async function paused(before: Animation[] = [], edges = 2) {
	await expect
		.poll(
			() =>
				indicator()
					.getAnimations()
					.filter((animation) => !before.includes(animation) && animation instanceof CSSTransition)
					.length
		)
		.toBeGreaterThanOrEqual(edges);
	const animations = indicator()
		.getAnimations()
		.filter((animation) => !before.includes(animation));
	for (const animation of animations) animation.pause();
	return animations;
}

/** Puts every paused animation at the same time on their shared timeline. */
async function at(animations: Animation[], time: number) {
	for (const animation of animations) animation.currentTime = time;
	await frame();
	await frame();
}

/**
 * The outermost tab with at least 6px inside the track on one side, and the fraction along it of
 * the middle of the part that shows.
 */
function edgeTab(toward: 'start' | 'end') {
	const sides = (box: DOMRect) =>
		vertical() ? { low: box.top, high: box.bottom } : { low: box.left, high: box.right };
	const track = sides(rect(viewport()));
	const showing = (page.getByRole('tab').elements() as HTMLElement[]).filter((element) => {
		const box = sides(rect(element));
		return Math.min(box.high, track.high) - Math.max(box.low, track.low) >= 6;
	});
	const target = toward === 'start' ? showing[0] : showing.at(-1);
	if (!target) throw new Error('no tab shows in the track');
	const box = sides(rect(target));
	const middle = (Math.max(box.low, track.low) + Math.min(box.high, track.high)) / 2;
	return { target, point: (middle - box.low) / (box.high - box.low) };
}

/** A row of twelve tabs wider than its track, and a column of them taller than its track. */
const axes = [
	{ axis: 'horizontal', props: {}, next: '{ArrowRight}' },
	{ axis: 'vertical', props: { orientation: 'vertical', height: '160px' }, next: '{ArrowDown}' }
] as const;

/**
 * Renders the glide harness once the fonts have loaded, so tab sizes read before a change hold
 * after it.
 */
async function renderGlide(props: Partial<ComponentProps<typeof TabsHarness>>) {
	const screen = await render(TabsHarness, { variant: 'glide', many: true, ...props });
	await document.fonts.load(getComputedStyle(tab('host-01').element()).font);
	await frame();
	await frame();
	return screen;
}

const leadCases = {
	horizontal: [
		{ dir: 'ltr', from: 'host-02', to: 'host-04', leads: 'end', trails: 'start' },
		{ dir: 'ltr', from: 'host-04', to: 'host-02', leads: 'start', trails: 'end' },
		{ dir: 'rtl', from: 'host-02', to: 'host-04', leads: 'start', trails: 'end' }
	],
	// Text direction leaves the block axis alone.
	vertical: [
		{ dir: 'ltr', from: 'host-02', to: 'host-04', leads: 'end', trails: 'start' },
		{ dir: 'ltr', from: 'host-04', to: 'host-02', leads: 'start', trails: 'end' },
		{ dir: 'rtl', from: 'host-02', to: 'host-04', leads: 'end', trails: 'start' }
	]
} as const;

for (const { axis, props, next } of axes) {
	test(`the ${axis} glide pill leads with the edge it moves toward, both ways`, async () => {
		for (const { dir, from, to, leads, trails } of leadCases[axis]) {
			const { unmount, rerender } = await renderGlide({
				...props,
				dir,
				value: from,
				duration: 1000
			});
			const rest = pill();
			const goal = on(to);
			await rerender({ value: to });
			const animations = await paused();
			await at(animations, 150);
			const now = pill();
			const share = (edge: 'start' | 'end') => (now[edge] - rest[edge]) / (goal[edge] - rest[edge]);
			expect(share(leads), `${dir} ${from} to ${to}`).toBeGreaterThan(share(trails) * 1.5);
			await unmount();
		}
	});

	test(`the ${axis} glide centers the selected tab and clamps at its ends, in both directions`, async () => {
		for (const dir of ['ltr', 'rtl'] as const) {
			const { rerender, unmount } = await renderGlide({ ...props, dir, value: 'host-01' });
			const node = viewport();
			// A right-to-left row scrolls toward negative offsets.
			const position = () => Math.abs(scrolled(node));
			const max = range(node);
			expect(max).toBeGreaterThan(0);
			expect(position()).toBe(0);

			await rerender({ value: 'host-06' });
			await expect.poll(() => offCenter('host-06')).toBeLessThan(1);
			await rerender({ value: 'host-12' });
			await expect.poll(position).toBeCloseTo(max, 0);
			const last = rect(tab('host-12').element());
			const track = rect(node);
			if (vertical()) expect(last.bottom).toBeLessThanOrEqual(track.bottom);
			else if (dir === 'ltr') expect(last.right).toBeLessThanOrEqual(track.right);
			else expect(last.left).toBeGreaterThanOrEqual(track.left);
			await rerender({ value: 'host-02' });
			await expect.poll(position).toBe(0);
			await unmount();
		}
	});

	test(`the ${axis} glide ends fade only while the tabs go on past them, and change during the slide`, async () => {
		const { rerender } = await renderGlide({ ...props, value: 'host-01', duration: 1000 });
		const node = viewport();
		const area = node.parentElement as HTMLElement;
		const letter = vertical() ? 'y' : 'x';
		const fade = (edge: 'start' | 'end') =>
			parseFloat(
				getComputedStyle(node).getPropertyValue(`--palta-scroll-area-fade-${letter}-${edge}`)
			);
		await expect.poll(() => fade('end')).toBeGreaterThan(0);
		expect(area.hasAttribute(`data-overflow-${letter}-start`)).toBe(false);
		expect(fade('start')).toBe(0);

		await rerender({ value: 'host-06' });
		const animations = await paused();
		const slide = animations.find((animation) => !(animation instanceof CSSTransition));
		expect(slide).toBeDefined();
		await at(animations, 500);
		expect(slide?.playState).toBe('paused');
		await expect.poll(() => fade('start')).toBeGreaterThan(0);
		expect(scrolled(node)).toBeGreaterThan(0);

		for (const animation of animations) animation.finish();
		await rerender({ value: 'host-12' });
		const last = await paused(animations);
		// The slide aims at the end of its range, not past it, so it does not stop short of its curve.
		const toEnd = last.find((animation) => !(animation instanceof CSSTransition));
		const frames = (toEnd?.effect as KeyframeEffect | undefined)?.getKeyframes() ?? [];
		expect(Number(frames.at(-1)?.['--palta-tabs-row'])).toBeCloseTo(range(node), 0);
		for (const animation of last) animation.finish();
		await expect.poll(() => area.hasAttribute(`data-overflow-${letter}-end`)).toBe(false);
		await expect.poll(() => fade('end')).toBe(0);
		expect(fade('start')).toBeGreaterThan(0);
	});

	test(`a change mid-slide continues the ${axis} pill and slide from where they are`, async () => {
		// Slow enough that the moment between reading the slide and changing it moves nothing.
		const { rerender } = await renderGlide({ ...props, value: 'host-01', duration: 30000 });
		const node = viewport();
		const rest = pill();
		const goal = on('host-05');

		await rerender({ value: 'host-05' });
		const first = indicator().getAnimations();
		await expect.poll(() => pill().end).toBeGreaterThan(rest.end + (goal.end - rest.end) * 0.03);
		await expect.poll(() => scrolled(node)).toBeGreaterThan(1);
		const midway = { ...pill(), scroll: scrolled(node) };

		await rerender({ value: 'host-09' });
		const second = await paused(first);
		await at(second, 0);
		expect(Math.abs(pill().start - midway.start)).toBeLessThan(1);
		expect(Math.abs(pill().end - midway.end)).toBeLessThan(1);
		expect(Math.abs(scrolled(node) - midway.scroll)).toBeLessThan(1);

		await at(second, 200);
		expect(pill().end).toBeGreaterThan(midway.end);
		expect(scrolled(node)).toBeGreaterThan(midway.scroll);
	});

	test(`the leading edge of the ${axis} pill passes its target, then settles exactly on it`, async () => {
		const { rerender } = await renderGlide({ ...props, value: 'host-02', duration: 1000 });
		const goal = on('host-04');

		await rerender({ value: 'host-04' });
		const animations = await paused();
		const lead = animations.find(
			(animation) =>
				animation instanceof CSSTransition &&
				animation.transitionProperty === '--palta-tabs-pill-end'
		);
		const duration = Number(lead?.effect?.getComputedTiming().duration);
		let farthest = -Infinity;
		for (let time = 0; time <= duration; time += 25) {
			await at(animations, time);
			farthest = Math.max(farthest, pill().end);
		}
		expect(farthest).toBeGreaterThan(goal.end + 0.5);
		for (const animation of animations) animation.finish();
		await expect.poll(() => pill()).toEqual(goal);
	});

	test(`a press reaches the ${axis} pill toward the pressed tab, and a release elsewhere or Escape takes it back`, async () => {
		await renderGlide({ ...props, value: 'host-02', duration: 1000 });
		const rest = pill();
		const target = `[id="${tab('host-03').element().id}"]`;

		for (const end of ['outside', 'escape'] as const) {
			await commands.mouse({ to: { selector: target, x: 0.5, y: 0.5 }, button: 'down' });
			for (const animation of await paused([], 1)) animation.finish();
			await expect.poll(() => pill().end).toBeGreaterThan(rest.end);
			expect(pill().end - rest.end).toBeLessThanOrEqual(6);
			expect(pill().start).toBe(rest.start);

			const before = indicator().getAnimations();
			if (end === 'escape') await userEvent.keyboard('{Escape}');
			else {
				await commands.mouse({
					to: { selector: '[data-testid="state"]', x: 0.5, y: 0.5 },
					button: 'up'
				});
			}
			for (const animation of await paused(before, 1)) animation.finish();
			await expect.poll(() => pill()).toEqual(rest);
			if (end === 'escape') {
				await commands.mouse({
					to: { selector: '[data-testid="state"]', x: 0.5, y: 0.5 },
					button: 'up'
				});
			}
			await expect.element(state()).toHaveTextContent('host-02');
		}
	});

	test(`the keyboard selects in a ${axis} glide without the reach of a press`, async () => {
		await renderGlide({ ...props, value: 'host-02', duration: 1000, activation: 'manual' });
		const rest = pill();
		await tabIn();
		await userEvent.keyboard(next);
		await expect.element(tab('host-03')).toHaveFocus();

		// The track may slide to the focused tab; the pill stays on the selected one.
		await userEvent.keyboard('{ >}');
		await frame();
		expect(transitions().filter((animation) => animation instanceof CSSTransition)).toEqual([]);
		expect(pill()).toEqual(rest);
		await userEvent.keyboard('{/ }');
		await expect.element(state()).toHaveTextContent('host-03');
	});

	test(`reduced motion moves the ${axis} glide at once, with no reach on press`, async () => {
		const { rerender } = await renderGlide({
			...props,
			value: 'host-01',
			duration: 5000,
			reducedMotion: true
		});
		await rerender({ value: 'host-06' });
		expect(indicator().getAnimations()).toEqual([]);
		expect(pill()).toEqual(on('host-06'));
		expect(offCenter('host-06')).toBeLessThan(1);

		await commands.mouse({
			to: { selector: `[id="${tab('host-07').element().id}"]`, x: 0.5, y: 0.5 },
			button: 'down'
		});
		await frame();
		expect(indicator().getAnimations()).toEqual([]);
		expect(pill()).toEqual(on('host-06'));
		await commands.mouse({ button: 'up' });
	});

	for (const method of ['script', 'pointer', 'keyboard'] as const) {
		test(`${method} switches in a row slide the ${axis} glide with no jump`, async () => {
			await renderGlide({ ...props, value: 'host-01', duration: 220 });
			const node = viewport();
			if (method === 'keyboard') await tabIn();
			let slides = 0;
			for (const [index, toward] of (['end', 'start', 'end', 'start'] as const).entries()) {
				const label = `${method} switch ${index + 1} toward the ${toward}`;
				const positions = [scrolled(node)];
				const times = [performance.now()];
				let sampling = true;
				const sample = () => {
					if (!sampling) return;
					positions.push(scrolled(node));
					times.push(performance.now());
					requestAnimationFrame(sample);
				};
				requestAnimationFrame(sample);

				if (method === 'keyboard') {
					await userEvent.keyboard(toward === 'end' ? '{End}' : '{Home}');
				} else {
					// The outermost tab that shows on that side, often cut by the track's edge.
					const { target, point } = edgeTab(toward);
					if (method === 'script') target.click();
					else {
						await commands.mouse({
							to: {
								selector: `[id="${target.id}"]`,
								x: vertical() ? 0.5 : point,
								y: vertical() ? point : 0.5
							},
							button: 'down'
						});
						await commands.mouse({ button: 'up' });
					}
					await expect.element(target).toHaveAttribute('aria-selected', 'true');
				}
				await expect.poll(() => indicator().getAnimations()).toEqual([]);
				await frame();
				sampling = false;

				const selected = page.getByRole('tab', { selected: true }).element() as HTMLElement;
				const { start, end } = on(selected.textContent?.trim() ?? '');
				const client = vertical() ? node.clientHeight : node.clientWidth;
				const goal = Math.min(Math.max((start + end) / 2 - client / 2, 0), range(node));
				const distance = Math.abs(goal - positions[0]);
				// A frame longer than 1/60 s counts as the movement over 1/60 s at the same speed, so a
				// browser that draws fewer frames under load does not read as a jump.
				const steps = positions
					.slice(1)
					.map(
						(position, step) =>
							Math.abs(position - positions[step]) *
							Math.min(1, 1000 / 60 / (times[step + 1] - times[step]))
					);
				if (distance > 10) {
					slides += 1;
					expect(Math.max(...steps), label).toBeLessThan(distance * 0.3);
				}
				// Offsets and some engines' scroll positions are whole pixels.
				expect(Math.abs(scrolled(node) - goal), label).toBeLessThanOrEqual(1);
			}
			expect(slides).toBeGreaterThanOrEqual(3);
		});
	}

	test(`prefers-reduced-motion makes the ${axis} glide instant`, async () => {
		onTestFinished(() => commands.emulateReducedMotion(false));
		await commands.emulateReducedMotion(true);
		const { rerender } = await renderGlide({ ...props, value: 'host-01', duration: 5000 });
		await rerender({ value: 'host-06' });
		expect(indicator().getAnimations()).toEqual([]);
		expect(offCenter('host-06')).toBeLessThan(1);
	});
}
