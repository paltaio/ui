import { modifiers } from '@palta/tokens/appearance';
import axe from 'axe-core';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame, parkMouse } from '../shared.test.utils.js';
import { computed, resolve, settle } from '../style.test.utils.js';
import {
	closeButton,
	expectOn,
	expectUnder,
	indicator,
	list,
	mark,
	offset,
	rect,
	state,
	tab,
	tabIn,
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

test('in paper an idle tab takes the idle text color, the segmented list and the glide track the track fill, and each pill its own fill', async () => {
	const segmented = await render(TabsHarness, { theme: 'paper', variant: 'segmented' });
	await expectOn('Files');
	await parkMouse();
	await settle(list().element());
	const idle = tab('Terminal').element();
	const fill = (node: Element) => getComputedStyle(node).backgroundColor;

	expect(getComputedStyle(idle).color).toBe(resolve('var(--palta-color-content-idle)', idle));
	expect(fill(list().element())).toBe(resolve('var(--palta-color-track)', idle));
	expect(fill(indicator())).toBe(resolve('var(--palta-color-pill)', idle));
	expect(getComputedStyle(indicator()).boxShadow).toBe(
		computed('box-shadow', 'var(--palta-shadow-pill)', idle)
	);
	await segmented.unmount();

	await render(TabsHarness, { theme: 'paper', variant: 'glide' });
	await expect.element(tab('Files')).toHaveAttribute('aria-selected', 'true');
	const track = list().element().closest('.palta-tabs-track');
	if (!track) throw new Error('the glide list renders no track');
	expect(fill(track)).toBe(resolve('var(--palta-color-track)', track));
	expect(fill(indicator())).toBe(resolve('var(--palta-color-glide-pill)', track));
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

test('both variants have no axe violations, contrast included, in every theme', async () => {
	for (const theme of modifiers.theme.contexts) {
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
