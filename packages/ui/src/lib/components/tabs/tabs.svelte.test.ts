import { modifiers } from '@paltaio/ui-tokens/appearance';
import axe from 'axe-core';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { defaultMessages } from '../../config/messages.js';
import { formatCount } from '../../format/count.js';
import { frame, hitsAround, named, parkMouse } from '../shared.test.utils.js';
import { forcedColors, line, lines, near, resolve } from '../style.test.utils.js';
import {
	closeButton,
	expectOn,
	expectPillOn,
	expectUnder,
	indicator,
	list,
	mark,
	offset,
	rect,
	state,
	tab,
	tabIn,
	tabMark,
	transitions
} from './tabs.test.utils.js';
import TabsHarness from './TabsHarness.test.svelte';
import TabsTrigger from './TabsTrigger.svelte';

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

test('a small segmented or glide tab in a row takes the pointer over the track padding above and below it, and nothing past its inline end', async () => {
	for (const variant of ['segmented', 'glide'] as const) {
		const screen = await render(TabsHarness, { variant, size: 'sm' });
		const triggers = page.getByRole('tab').elements();
		expect(triggers.length, variant).toBeGreaterThan(1);
		for (const node of triggers) {
			const what = `${variant} ${node.textContent?.trim()}`;
			const box = rect(node);
			const strips = hitsAround(node, 2);
			expect([strips.top, strips.bottom], `${what}, 2px above and below`).toEqual([true, true]);
			expect(hitsAround(node, 4).top, `${what}, 4px above`).toBe(false);
			expect(
				node.contains(document.elementFromPoint(box.right + 1, box.top - 2)),
				`${what}, 1px past its end, 2px above`
			).toBe(false);
		}
		await screen.unmount();
	}
});

test('in a vertical segmented list a tab takes no pointer above its box', async () => {
	await render(TabsHarness, { variant: 'segmented', orientation: 'vertical' });
	const second = page.getByRole('tab').elements()[1];

	expect(hitsAround(second, 1).top).toBe(false);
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

test('every variant with counts on selected, idle and disabled tabs has no axe violations, contrast included, in every theme, on the base and the overlay surface', async () => {
	// The selected tab and the idle one hold counts, and the disabled one keeps its count.
	const marks = { files: { count: 12 }, terminal: { count: 4 }, 'event log': { count: 3 } };
	for (const surface of [undefined, 'var(--palta-color-surface-overlay)']) {
		for (const theme of modifiers.theme.contexts) {
			for (const variant of ['line', 'segmented', 'glide'] as const) {
				const { container, unmount } = await render(TabsHarness, {
					theme,
					variant,
					surface,
					marks,
					disabled: 'event log'
				});
				if (variant === 'line') await expectUnder('Files');
				else if (variant === 'segmented') await expectOn('Files');
				// axe reads the pill under every glide tab once its edges rest on Files.
				else await expectPillOn('Files');
				await expect
					.element(tab('Files'))
					.toHaveAccessibleName(named('Files', formatCount(12, 'en')));
				// A pointer left over a tab would give its count the hover color.
				await parkMouse();
				const what = `${surface ?? 'base'} ${theme} ${variant}`;
				expect((await axe.run(container)).violations, what).toEqual([]);
				for (const node of page.getByRole('tab').elements()) {
					const contrast = await axe.run(node, { runOnly: ['color-contrast'] });
					expect(contrast.violations, what).toEqual([]);
					expect(contrast.incomplete, what).toEqual([]);
				}
				await unmount();
			}
		}
	}
});

test('a count or a dot is read after the label: the real number in the locale digits, the mark label, or the tabDot message', async () => {
	const over = (max: number, locale: string) =>
		defaultMessages.countOver.replace('{count}', formatCount(max, locale));
	// `shown` is the text the count shows, or null for a dot.
	const cases = [
		{ mark: { count: 12 }, shown: formatCount(12, 'en'), words: formatCount(12, 'en') },
		{ mark: { count: 1204 }, shown: over(99, 'en'), words: formatCount(1204, 'en') },
		{
			mark: { count: 1500, max: 9999 },
			locale: 'de',
			shown: formatCount(1500, 'de'),
			words: formatCount(1500, 'de')
		},
		{ mark: { count: 3, markLabel: '3 waiting' }, shown: formatCount(3, 'en'), words: '3 waiting' },
		{ mark: { dot: true }, shown: null, words: 'Neu' }
	];

	for (const { mark, locale, shown, words } of cases) {
		const what = JSON.stringify(mark);
		const { unmount } = await render(TabsHarness, {
			locale,
			tabDot: 'Neu',
			marks: { files: mark }
		});
		await expect.element(tab('Files')).toHaveAccessibleName(named('Files', words));
		const node = tabMark('Files');
		const count = node?.querySelector('[data-slot="count-badge"]');
		const dot = node?.querySelector('[data-slot="count-dot"]');
		expect(count?.textContent ?? null, what).toBe(shown);
		expect(dot != null, what).toBe(shown === null);
		await unmount();
	}
});

test('a count under 1, not finite or unset shows no mark and adds nothing to the name, with or without a mark label', async () => {
	const { rerender } = await render(TabsHarness, { marks: { files: { count: 1 } } });
	await expect.element(tab('Files')).toHaveAccessibleName(named('Files', formatCount(1, 'en')));

	for (const count of [0, 0.5, NaN, undefined]) {
		for (const markLabel of [undefined, 'none waiting']) {
			const what = `count ${count}, label ${markLabel}`;
			await rerender({ marks: { files: { count, markLabel } } });
			await expect.element(tab('Files')).toHaveAccessibleName('Files');
			expect(tabMark('Files'), what).toBeNull();
			const words = tab('Files').element().querySelector('[data-slot="tabs-mark-text"]');
			expect(words, what).toBeNull();
		}
	}
});

test('a tab shows one mark: a count over a dot, and on a disabled tab its count but never its dot', async () => {
	const { rerender } = await render(TabsHarness, {
		disabled: 'terminal',
		marks: { files: { count: 3, dot: true }, terminal: { dot: true } }
	});
	/** The marks a tab shows, as the slots of the count and the dot. */
	const shown = (name: string) =>
		[
			...tab(name).element().querySelectorAll('[data-slot="count-badge"], [data-slot="count-dot"]')
		].map((node) => node.getAttribute('data-slot'));

	await expect.element(tab('Files')).toHaveAccessibleName(named('Files', formatCount(3, 'en')));
	expect(shown('Files')).toEqual(['count-badge']);
	await expect.element(tab('Terminal')).toHaveAccessibleName('Terminal');
	expect(shown('Terminal')).toEqual([]);

	await rerender({ marks: { files: { count: 0, dot: true }, terminal: { count: 3 } } });
	await expect.element(tab('Files')).toHaveAccessibleName(named('Files', defaultMessages.tabDot));
	expect(shown('Files')).toEqual(['count-dot']);
	await expect
		.element(tab('Terminal'))
		.toHaveAccessibleName(named('Terminal', formatCount(3, 'en')));
	expect(shown('Terminal')).toEqual(['count-badge']);
});

test('a count or a dot keeps every tab at its height in every variant, size and orientation, and sits inside its tab on its middle', async () => {
	const states = [{ count: 5 }, { count: 140 }, { dot: true }, {}];
	const names = ['Files', 'Terminal', 'Event log'];
	const heights = () =>
		page
			.getByRole('tab')
			.elements()
			.map((node) => rect(node).height);

	for (const variant of ['line', 'segmented', 'glide'] as const) {
		for (const size of ['sm', 'md'] as const) {
			for (const orientation of ['horizontal', 'vertical'] as const) {
				const screen = await render(TabsHarness, { variant, size, orientation });
				const bare = heights();
				for (const state of states) {
					const what = `${variant} ${size} ${orientation} ${JSON.stringify(state)}`;
					await screen.rerender({
						marks: { files: state, terminal: state, 'event log': state }
					});
					expect(heights(), what).toEqual(bare);
					if (!('count' in state || 'dot' in state)) continue;
					for (const name of names) {
						const trigger = rect(tab(name).element());
						const middle = trigger.top + trigger.height / 2;
						const node = tabMark(name);
						expect(node, `${what} ${name}`).not.toBeNull();
						for (const part of [node!, node!.firstElementChild!]) {
							const box = rect(part);
							const label = `${what} ${name} ${part.getAttribute('data-slot')}`;
							expect(box.height, label).toBeGreaterThan(0);
							expect(box.left, label).toBeGreaterThanOrEqual(trigger.left - 0.5);
							expect(box.right, label).toBeLessThanOrEqual(trigger.right + 0.5);
							expect(box.top, label).toBeGreaterThanOrEqual(trigger.top - 0.5);
							expect(box.bottom, label).toBeLessThanOrEqual(trigger.bottom + 0.5);
							near(box.top + box.height / 2, middle, label, 0.5);
						}
					}
				}
				await screen.unmount();
			}
		}
	}
});

test('counts with the same number of figures are as wide as each other', async () => {
	const { rerender } = await render(TabsHarness, { marks: { files: { count: 11 } } });
	const width = () => {
		const count = tabMark('Files')?.querySelector('[data-slot="count-badge"]');
		expect(count).toBeTruthy();
		return rect(count!).width;
	};
	const ones = width();
	await rerender({ marks: { files: { count: 88 } } });
	await expect.element(tab('Files')).toHaveAccessibleName(named('Files', formatCount(88, 'en')));
	expect(width()).toBeCloseTo(ones, 2);
});

test('hovering an idle segmented tab turns its count to the secondary color', async () => {
	await render(TabsHarness, { variant: 'segmented', marks: { terminal: { count: 4 } } });
	const count = tabMark('Terminal')?.querySelector('[data-slot="count-badge"]');
	expect(count).toBeTruthy();

	await tab('Terminal').hover();
	await expect
		.poll(() => getComputedStyle(count!).color)
		.toBe(resolve('var(--palta-color-content-secondary)', count!));
});

test('a closable tab cut at its widest shows its whole count after the cut label, clear of the close target', async () => {
	const long = 'Deploy log for web-01 in eu-west, region';
	await render(TabsHarness, {
		variant: 'glide',
		size: 'sm',
		terminals: 2,
		end: false,
		value: 'terminal-2',
		labels: { 'terminal-2': long },
		marks: { 'terminal-2': { count: 12 } }
	});
	const trigger = tab(long).element();
	const label = trigger.querySelector<HTMLElement>('[data-slot="tabs-label"]');
	expect(label).toBeTruthy();
	await expect.poll(() => label!.scrollWidth).toBeGreaterThan(label!.clientWidth);

	const node = tabMark(long);
	expect(node).toBeTruthy();
	const count = node!.querySelector<HTMLElement>('[data-slot="count-badge"]');
	expect(count?.textContent).toBe(formatCount(12, 'en'));
	for (const part of [node!, count!]) {
		expect(part.scrollWidth, part.dataset.slot).toBe(part.clientWidth);
	}
	const box = rect(node!);
	const outer = rect(trigger);
	expect(box.left).toBeGreaterThanOrEqual(outer.left - 0.5);
	expect(box.right).toBeLessThanOrEqual(outer.right + 0.5);

	// 1px inside the end of the count, in left-to-right text.
	const hit = document.elementFromPoint(box.right - 1, box.top + box.height / 2);
	expect(node!.contains(hit), hit?.getAttribute('data-slot') ?? String(hit)).toBe(true);
});

test('the screen reader close button of a tab that shows a dot names the tab by its label alone', async () => {
	await render(TabsHarness, {
		terminals: 3,
		value: 'terminal-2',
		marks: { 'terminal-2': { dot: true } }
	});
	await expect
		.element(tab('Terminal 2'))
		.toHaveAccessibleName(named('Terminal 2', defaultMessages.tabDot));
	await expect.poll(closeButton).not.toBeNull();
	await expect
		.element(page.elementLocator(closeButton()!))
		.toHaveAccessibleName(defaultMessages.closeTab.replace('{tab}', 'Terminal 2'));
});

test('a trigger rendered through child that places countMark is named with its count', async () => {
	await render(TabsHarness, { button: true, marks: { terminal: { count: 12 } } });
	await expect
		.element(tab('Terminal'))
		.toHaveAccessibleName(named('Terminal', formatCount(12, 'en')));
});

test('Delete and Backspace request the close of a focused closable tab, and leave other tabs and modified keys to the browser', async () => {
	const onClose = vi.fn();
	await render(TabsHarness, { terminals: 3, keep: 'terminal-1', onClose });
	await tabIn();
	/** The keys pressed from here on, with whether the page prevented each. */
	const keys: [string, boolean][] = [];
	const record = (event: KeyboardEvent) => keys.push([event.key, event.defaultPrevented]);
	document.addEventListener('keydown', record);
	onTestFinished(() => document.removeEventListener('keydown', record));

	await userEvent.keyboard('{Delete}{Backspace}');
	expect(onClose).not.toHaveBeenCalled();
	expect(keys).toEqual([
		['Delete', false],
		['Backspace', false]
	]);

	await userEvent.keyboard('{ArrowRight}');
	await expect.element(tab('Terminal 1')).toHaveFocus();
	keys.length = 0;
	await userEvent.keyboard('{Delete}');
	expect(onClose).toHaveBeenCalledExactlyOnceWith('terminal-1');
	await userEvent.keyboard('{Backspace}');
	expect(onClose.mock.calls).toEqual([['terminal-1'], ['terminal-1']]);
	expect(keys).toEqual([
		['Delete', true],
		['Backspace', true]
	]);

	keys.length = 0;
	await userEvent.keyboard('{Control>}{Delete}{Backspace}{/Control}');
	expect(onClose).toHaveBeenCalledTimes(2);
	expect(keys.filter(([key]) => key !== 'Control')).toEqual([
		['Delete', false],
		['Backspace', false]
	]);
});

test('closing the selected tab selects and focuses the next enabled tab, else the previous one', async () => {
	const onValueChange = vi.fn();
	const screen = await render(TabsHarness, { terminals: 3, value: 'terminal-2', onValueChange });
	await tabIn();
	await userEvent.keyboard('{Delete}');
	await expect.element(tab('Terminal 2')).not.toBeInTheDocument();
	await expect.element(tab('Terminal 3')).toHaveFocus();
	await expect.element(tab('Terminal 3')).toHaveAttribute('aria-selected', 'true');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('terminal-3');

	// The right-most tab has no next one.
	await userEvent.keyboard('{Delete}');
	await expect.element(tab('Terminal 1')).toHaveFocus();
	await expect.element(state()).toHaveTextContent('terminal-1');
	await screen.unmount();

	await render(TabsHarness, { terminals: 4, value: 'terminal-2', disabled: 'terminal-3' });
	await tabIn();
	await userEvent.keyboard('{Delete}');
	await expect.element(tab('Terminal 4')).toHaveFocus();
	await expect.element(state()).toHaveTextContent('terminal-4');
});

test('a tab the app selects in onClose stays selected and takes focus', async () => {
	await render(TabsHarness, { terminals: 3, value: 'terminal-2', choose: 'files' });
	await tabIn();
	await userEvent.keyboard('{Delete}');
	await expect.element(tab('Terminal 2')).not.toBeInTheDocument();
	await expect.element(state()).toHaveTextContent('files');
	await expect.element(tab('Files')).toHaveFocus();
});

test('a close the app refuses changes nothing, and the next close follows its own tab', async () => {
	const onClose = vi.fn();
	// Under manual activation the arrow key moves focus and leaves the selection as it is.
	await render(TabsHarness, {
		terminals: 3,
		value: 'terminal-2',
		keep: 'terminal-2',
		activation: 'manual',
		onClose
	});
	await tabIn();
	const before = page.getByRole('tab').elements();

	await userEvent.keyboard('{Delete}');
	expect(onClose).toHaveBeenCalledExactlyOnceWith('terminal-2');
	await frame();
	await expect.element(state()).toHaveTextContent('terminal-2');
	await expect.element(tab('Terminal 2')).toHaveFocus();
	expect(page.getByRole('tab').elements()).toEqual(before);

	await userEvent.keyboard('{ArrowRight}{Delete}');
	await expect.element(tab('Terminal 3')).not.toBeInTheDocument();
	await expect.element(state()).toHaveTextContent('terminal-2');
	await expect.element(tab('Terminal 2')).toHaveFocus();
});

test('closing the only tab left focuses the button in end', async () => {
	await render(TabsHarness, { terminals: 1, files: false, value: 'terminal-1' });
	await tabIn();
	await userEvent.keyboard('{Delete}');
	await expect.element(tab('Terminal 1')).not.toBeInTheDocument();
	await expect.element(page.getByRole('button', { name: 'New terminal' })).toHaveFocus();
});

test('a click on the mark of an unselected tab requests its close without selecting it or taking focus', async () => {
	const onClose = vi.fn();
	await render(TabsHarness, { terminals: 3, keep: 'terminal-2', onClose });
	const start = page.getByRole('textbox', { name: 'Start' });
	await start.click();

	await page.elementLocator(mark('Terminal 2')).click();
	expect(onClose).toHaveBeenCalledExactlyOnceWith('terminal-2');
	await expect.element(tab('Terminal 2')).toHaveAttribute('aria-selected', 'false');
	await expect.element(state()).toHaveTextContent('files');
	await expect.element(start).toHaveFocus();
});

test('a click on the mark of the selected tab while focus is in its panel focuses the tab selected next', async () => {
	await render(TabsHarness, { terminals: 3, value: 'terminal-2' });
	await page.getByRole('textbox', { name: 'Command' }).click();

	await page.elementLocator(mark('Terminal 2')).click();
	await expect.element(tab('Terminal 2')).not.toBeInTheDocument();
	await expect.element(tab('Terminal 3')).toHaveAttribute('aria-selected', 'true');
	await expect.element(tab('Terminal 3')).toHaveFocus();
});

test('the screen reader button is named for the selected tab and closes it with a click that does not focus it', async () => {
	const onClose = vi.fn();
	const { rerender, unmount } = await render(TabsHarness, { terminals: 3, onClose });
	await rerender({ value: 'terminal-2' });
	await expect.poll(closeButton).not.toBeNull();
	await expect
		.element(page.elementLocator(closeButton()!))
		.toHaveAccessibleName('Close Terminal 2');
	await unmount();

	await render(TabsHarness, {
		terminals: 3,
		value: 'terminal-2',
		closeTab: '{tab} schließen',
		onClose
	});
	await expect.poll(closeButton).not.toBeNull();
	const button = closeButton()!;
	await expect.element(page.elementLocator(button)).toHaveAccessibleName('Terminal 2 schließen');

	await page.getByRole('textbox', { name: 'Command' }).click();
	button.click();
	expect(onClose).toHaveBeenCalledExactlyOnceWith('terminal-2');
	await expect.element(tab('Terminal 2')).not.toBeInTheDocument();
	await expect.element(tab('Terminal 3')).toHaveAttribute('aria-selected', 'true');
	await expect.element(tab('Terminal 3')).toHaveFocus();
});

test('closable glide tabs and a button in end have no axe violations, contrast included', async () => {
	const { container } = await render(TabsHarness, {
		variant: 'glide',
		terminals: 3,
		value: 'terminal-2'
	});
	await expect.poll(closeButton).not.toBeNull();
	expect((await axe.run(container)).violations).toEqual([]);
});

test('closing a tab moves the line to the selected tab at once', async () => {
	await render(TabsHarness, { terminals: 3, value: 'terminal-3', duration: 5000 });
	await expectUnder('Terminal 3');

	await page.elementLocator(mark('Terminal 1')).click();
	await expect.element(tab('Terminal 1')).not.toBeInTheDocument();
	await frame();
	await frame();
	expect(offset('Terminal 3', true)).toBeLessThan(1);

	await tabIn();
	await userEvent.keyboard('{Delete}');
	await expect.element(tab('Terminal 3')).not.toBeInTheDocument();
	await expect.element(state()).toHaveTextContent('terminal-2');
	expect(indicator().hasAttribute('data-instant')).toBe(true);
	await expectUnder('Terminal 2');
	expect(transitions()).toEqual([]);
});

test('a press on the mark of an unselected glide tab does not reach the pill toward it', async () => {
	await render(TabsHarness, { terminals: 3, variant: 'glide', duration: 1000 });
	await expect.element(tab('Terminal 2')).toBeVisible();
	const files = tab('Files').element() as HTMLElement;
	/** The edges the pill aims at, as the list writes them. */
	const aim = () => [
		parseFloat(indicator().style.getPropertyValue('--palta-tabs-pill-start')),
		parseFloat(indicator().style.getPropertyValue('--palta-tabs-pill-end'))
	];
	const rest = [files.offsetLeft, files.offsetLeft + files.offsetWidth];
	await expect.poll(aim).toEqual(rest);

	onTestFinished(() => commands.mouse({ button: 'up' }));
	await commands.mouse({
		to: {
			selector: `[id="${tab('Terminal 2').element().id}"] [data-slot="tabs-close"]`,
			x: 0.5,
			y: 0.5
		},
		button: 'down'
	});
	await frame();
	await frame();
	expect(aim()).toEqual(rest);
	expect(transitions().filter((animation) => animation instanceof CSSTransition)).toEqual([]);
});

test('aria-actions on the selected closable tab names the screen reader button, and is on no other tab', async () => {
	const { rerender } = await render(TabsHarness, { terminals: 3, value: 'terminal-2' });
	await expect.poll(closeButton).not.toBeNull();
	await expect.element(tab('Terminal 2')).toHaveAttribute('aria-actions', closeButton()!.id);
	for (const name of ['Files', 'Terminal 1', 'Terminal 3']) {
		await expect.element(tab(name)).not.toHaveAttribute('aria-actions');
	}

	await rerender({ value: 'files' });
	await expect.poll(closeButton).toBeNull();
	for (const node of page.getByRole('tab').elements()) {
		expect(node.hasAttribute('aria-actions')).toBe(false);
	}
});

test('a closable tab cancels the middle mousedown and mouseup but not the middle pointerdown or pointerup', async () => {
	await render(TabsHarness, { terminals: 3, keep: 'terminal-2' });
	/** Sends a middle click's events in the order a browser does, and reports which were canceled. */
	const middleClick = (node: Element) => {
		const canceled: Record<string, boolean> = {};
		for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) {
			const init = {
				bubbles: true,
				cancelable: true,
				button: 1,
				buttons: type.endsWith('down') ? 4 : 0
			};
			const event = type.startsWith('pointer')
				? new PointerEvent(type, { ...init, pointerId: 1, pointerType: 'mouse', isPrimary: true })
				: new MouseEvent(type, init);
			node.dispatchEvent(event);
			canceled[type] = event.defaultPrevented;
		}
		return canceled;
	};

	expect(middleClick(tab('Terminal 2').element())).toEqual({
		pointerdown: false,
		mousedown: true,
		pointerup: false,
		mouseup: true
	});
	expect(middleClick(tab('Files').element())).toEqual({
		pointerdown: false,
		mousedown: false,
		pointerup: false,
		mouseup: false
	});
});

test('focus the app moves in onClose stays where the app put it', async () => {
	await render(TabsHarness, { terminals: 3, value: 'terminal-2', moveFocus: true });
	await tabIn();
	await userEvent.keyboard('{Delete}');
	await expect.element(tab('Terminal 2')).not.toBeInTheDocument();
	await frame();
	await expect.element(page.getByRole('button', { name: 'After' })).toHaveFocus();
});

test('a closable tab that is disabled, in a segmented list, or under a root with no onClose is a plain tab', async () => {
	const plain = (name: string) => {
		const node = tab(name).element();
		expect(node.querySelector('[data-slot="tabs-close"]'), name).toBeNull();
		expect(node.querySelector('[data-slot="tabs-label"]'), name).toBeNull();
		expect(node.hasAttribute('data-closable'), name).toBe(false);
		expect(node.hasAttribute('aria-keyshortcuts'), name).toBe(false);
		const del = new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true });
		node.dispatchEvent(del);
		expect(del.defaultPrevented, name).toBe(false);
	};

	let screen = await render(TabsHarness, { terminals: 3, disabled: 'terminal-2' });
	await expect.element(tab('Terminal 1')).toHaveAttribute('data-closable');
	plain('Terminal 2');
	await screen.unmount();

	screen = await render(TabsHarness, { terminals: 3, variant: 'segmented' });
	plain('Terminal 2');
	await screen.unmount();

	await render(TabsHarness, { terminals: 3, unhandled: true });
	plain('Terminal 2');
});

test('a focused end button has its text color as the ring when primary or danger, and the focus color when ghost', async () => {
	const { rerender } = await render(TabsHarness, { terminals: 1 });
	const button = page.getByRole('button', { name: 'New terminal' });
	const ring = () => getComputedStyle(button.element()).outlineColor;
	const focusEnd = async () => {
		await tabIn();
		await userEvent.tab();
		await expect.element(button).toHaveFocus();
	};

	for (const endVariant of ['primary', 'danger'] as const) {
		await rerender({ endVariant });
		await focusEnd();
		expect(ring(), endVariant).toBe(getComputedStyle(button.element()).color);
	}
	await rerender({ endVariant: 'ghost' });
	await focusEnd();
	expect(ring()).toBe(resolve('var(--palta-color-focus)', button.element()));
});

test('end added to a line list and taken away keeps the focused tab; a segmented or vertical list ignores it', async () => {
	const newTerminal = page.getByRole('button', { name: 'New terminal' });
	const { rerender, unmount } = await render(TabsHarness, { terminals: 3, end: false });
	await tabIn();
	const files = tab('Files').element();

	await rerender({ end: true });
	await expect.element(newTerminal).toBeInTheDocument();
	expect(tab('Files').element()).toBe(files);
	expect(document.activeElement).toBe(files);

	await rerender({ end: false });
	await expect.element(newTerminal).not.toBeInTheDocument();
	expect(tab('Files').element()).toBe(files);
	expect(document.activeElement).toBe(files);
	await unmount();

	for (const props of [{ variant: 'segmented' }, { orientation: 'vertical' }] as const) {
		const screen = await render(TabsHarness, { terminals: 3, ...props });
		await expect.element(tab('Terminal 1')).toBeInTheDocument();
		const name = Object.values(props).join();
		expect(newTerminal.query(), name).toBeNull();
		const panel = page.getByTestId('files').element().getBoundingClientRect();
		expect(panel.width, name).toBeGreaterThan(0);
		await screen.unmount();
	}
});

test('in forced colors a hovered line tab has a 1px Highlight line', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(TabsHarness, { variant: 'line' });

	await userEvent.hover(tab('Terminal'));
	expect(tab('Terminal').element().matches(':hover')).toBe(true);
	expect(lines(tab('Terminal').element())).toContainEqual(line(system('Highlight')));
});

test('in forced colors a hovered segmented tab that is not selected has a 1px Highlight line inside its box', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(TabsHarness, { variant: 'segmented' });

	await userEvent.hover(tab('Terminal'));
	expect(tab('Terminal').element().matches(':hover')).toBe(true);
	expect(lines(tab('Terminal').element())).toContainEqual(line(system('Highlight')));
});
