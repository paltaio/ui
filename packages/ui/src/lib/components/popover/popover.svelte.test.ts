import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { composingKeydown } from '../../keys/composition.test.utils.js';
import { focus, frame, parkMouse, press, start } from '../shared.test.utils.js';
import { near, px, rect, resolve, transitions, wrapsPretty } from '../style.test.utils.js';
import PopoverHarness from './PopoverHarness.test.svelte';
import { content, open, trigger } from './popover.test.utils.js';

const dialog = () => page.getByRole('dialog', { name: 'Host filters' });
const button = (name: string) => page.getByRole('button', { name, exact: true });
const name = () => page.getByRole('textbox', { name: 'Name' });
const status = () => page.getByRole('combobox', { name: 'Status' });

// Parks the mouse on the first field, so the next harness does not render under it.
afterEach(parkMouse);

test('the trigger is a button that says it opens a dialog, and controls the content once open', async () => {
	await render(PopoverHarness);
	const node = trigger().element();
	expect(node.tagName).toBe('BUTTON');
	expect(node.getAttribute('type')).toBe('button');
	await expect.element(trigger()).toHaveAttribute('data-slot', 'popover-trigger');
	await expect.element(trigger()).toHaveAttribute('aria-haspopup', 'dialog');
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	await expect.element(trigger()).toHaveAttribute('data-state', 'closed');
	await expect.element(trigger()).not.toHaveAttribute('aria-controls');
	expect(content().query()).toBeNull();

	await trigger().click();
	await expect.element(dialog()).toBeVisible();
	await expect.element(dialog()).toHaveAccessibleDescription('Narrow the hosts in the list.');
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(trigger()).toHaveAttribute('data-state', 'open');
	await expect.element(trigger()).toHaveAttribute('aria-controls', content().element().id);
	await expect.element(content()).toHaveAttribute('data-slot', 'popover-content');
	await expect.element(content()).toHaveAttribute('data-side', 'bottom');
	await expect.element(content()).toHaveAttribute('data-align', 'start');
	const slots = [...content().element().querySelectorAll('[data-slot^="popover-"]')].map(
		(element) => element.getAttribute('data-slot')
	);
	expect(slots).toEqual(['popover-title', 'popover-description', 'popover-close']);
});

test('without to, the content renders at the end of document.body, below the trigger', async () => {
	await render(PopoverHarness, { into: 'default' });
	await trigger().click();
	await expect.element(dialog()).toBeVisible();
	expect(document.body.lastElementChild).toBe(content().element());
	const rect = content().element().getBoundingClientRect();
	expect(rect.top).toBeGreaterThanOrEqual(trigger().element().getBoundingClientRect().bottom);
});

test('without a title the content is named by its aria-label, and with nothing focusable it takes focus itself', async () => {
	await render(PopoverHarness, { scene: 'text' });
	await open();
	const usage = page.getByRole('dialog', { name: 'Usage' });
	await expect.element(usage).toBeVisible();
	await expect.element(usage).not.toHaveAttribute('aria-labelledby');
	await expect.element(usage).not.toHaveAttribute('aria-describedby');
	await expect.element(usage).toHaveFocus();
});

test('long text wraps at 336px, and a max-inline-size set on the content replaces the limit', async () => {
	const text =
		'Runs that ended in the last seven days, counted per host and grouped by the region the host runs in.';
	const { rerender } = await render(PopoverHarness, { scene: 'text', text });
	const width = () => content().element().getBoundingClientRect().width;
	await open();
	expect(width()).toBe(336);
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();

	await rerender({ contentStyle: 'max-inline-size: 240px' });
	await open();
	expect(width()).toBe(240);
});

test('the title, the description and a paragraph in the content take text-wrap pretty, or balance where pretty is missing', async () => {
	const filters = await render(PopoverHarness);
	await open();
	wrapsPretty({
		title: content().element().querySelector('[data-slot="popover-title"]'),
		description: content().element().querySelector('[data-slot="popover-description"]')
	});
	await filters.unmount();

	await render(PopoverHarness, { scene: 'text' });
	await open();
	wrapsPretty({ paragraph: content().element().querySelector('p') });
});

test('a textarea and an input in the content keep the default wrap', async () => {
	for (const entry of ['textarea', 'input'] as const) {
		const screen = await render(PopoverHarness, { scene: 'entry', entry });
		await open();
		const note = page.getByRole('textbox', { name: 'Note' }).element();
		expect(getComputedStyle(note).getPropertyValue('text-wrap-style'), entry).toBe('auto');
		await screen.unmount();
	}
});

test('a footer, the last child, has a 1px line across the whole content and its actions 8px apart, 12px under the line and over the 16px padding', async () => {
	await render(PopoverHarness, { scene: 'footer' });
	await open();
	const node = content().element();
	const footer = node.querySelector('[data-slot="popover-footer"]');
	if (!footer) throw new Error('no footer');
	expect(node.lastElementChild, 'the last child').toBe(footer);
	const { borderTopWidth, borderTopStyle, borderTopColor } = getComputedStyle(footer);
	expect([borderTopWidth, borderTopStyle, borderTopColor], 'the line').toEqual([
		'1px',
		'solid',
		resolve('var(--palta-color-border-default)', footer)
	]);
	const [box, line, cancel, rename] = [
		rect(node),
		rect(footer),
		rect(button('Cancel').element()),
		rect(button('Rename').element())
	];
	near(line.left, box.left, 'the line from the start edge', 0.5);
	near(line.right, box.right, 'the line to the end edge', 0.5);
	const padding = px('--palta-space-4');
	near(box.right - rename.right, padding, 'Rename from the end');
	near(rename.left - cancel.right, px('--palta-space-2'), 'Cancel beside Rename');
	near(rename.top - (line.top + 1), px('--palta-space-3'), 'the actions under the line');
	near(box.bottom - rename.bottom, padding, 'the padding under the actions');
});

test('footer actions too wide for one row wrap, each at the end of its row, 8px apart', async () => {
	await render(PopoverHarness, {
		scene: 'footer',
		actions: 'long',
		contentStyle: 'max-inline-size: 240px'
	});
	await open();
	const box = rect(content().element());
	const [keep, rename] = [button('Keep the name'), button('Rename the host')].map((locator) =>
		rect(locator.element())
	);
	near(rename.top - keep.bottom, px('--palta-space-2'), 'Rename on a row under Keep');
	near(box.right - keep.right, px('--palta-space-4'), 'Keep at the end of its row');
	near(box.right - rename.right, px('--palta-space-4'), 'Rename at the end of its row');
});

test('fields fill the width of the content, and a button on its own keeps the width of its label', async () => {
	await render(PopoverHarness);
	await open();
	const node = content().element();
	const style = getComputedStyle(node);
	const inner =
		node.getBoundingClientRect().width -
		parseFloat(style.paddingInlineStart) -
		parseFloat(style.paddingInlineEnd);
	const field = name().element().closest('[data-slot="input"]')!.getBoundingClientRect();
	const clear = button('Clear').element().getBoundingClientRect();
	expect(field.width).toBeCloseTo(inner, 1);
	expect(clear.left).toBeCloseTo(field.left, 1);
	expect(clear.width).toBeLessThan(field.width / 2);
});

test('opening moves focus to the first element Tab reaches, or to the one with autofocus', async () => {
	const { rerender } = await render(PopoverHarness);
	await open();
	await expect.element(button('Clear')).toHaveFocus();
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();

	await rerender({ autofocus: true });
	await trigger().click();
	await expect.element(name()).toHaveFocus();
});

test('a click on the trigger opens and closes the popover, and onOpenChange reports both', async () => {
	const onOpenChange = vi.fn();
	await render(PopoverHarness, { onOpenChange });

	await trigger().click();
	await expect.element(dialog()).toBeVisible();
	await trigger().click();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
	expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test('the Escape that ends an input method composition in a field leaves the popover open', async () => {
	await render(PopoverHarness);
	await open();
	focus(name());

	for (const as of ['safari', 'composing'] as const) {
		const event = composingKeydown(name().element(), 'Escape', as);
		expect.soft(event.defaultPrevented, as).toBe(false);
	}
	await frame();
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	await expect.element(name()).toHaveFocus();

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
});

test('Popover.Close closes the popover and returns focus to the trigger', async () => {
	await render(PopoverHarness);
	await open();

	await expect.element(button('Done')).toHaveAttribute('type', 'button');
	await button('Done').click();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
});

test('Buttons from the child snippets are the trigger and the close button', async () => {
	await render(PopoverHarness, { button: true });

	await expect.element(trigger()).toHaveAttribute('data-slot', 'button');
	await expect.element(trigger()).toHaveAttribute('aria-haspopup', 'dialog');
	await trigger().click();
	await expect.element(dialog()).toBeVisible();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');

	await expect.element(button('Done')).toHaveAttribute('data-slot', 'button');
	await button('Done').click();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
	await userEvent.keyboard('{Enter}');
	await expect.element(dialog()).toBeVisible();
});

test('a loading or disabled Button as the trigger does not open the popover', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(PopoverHarness, { button: true, onOpenChange });

	for (const inactive of ['loading', 'disabled'] as const) {
		await rerender({ inactive });
		(trigger().element() as HTMLElement).click();
		expect(onOpenChange).not.toHaveBeenCalled();
		expect(content().query()).toBeNull();
	}

	await rerender({ inactive: undefined });
	await trigger().click();
	await expect.element(dialog()).toBeVisible();
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
});

test('a press outside closes the popover and focus goes where it lands; a press inside keeps it open', async () => {
	await render(PopoverHarness);
	await open();

	await press(page.getByText('Narrow the hosts in the list.'));
	await expect.element(content()).toHaveAttribute('data-state', 'open');

	await press(start());
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(start()).toHaveFocus();
});

test('Tab past the last element closes the popover and moves on from the trigger', async () => {
	await render(PopoverHarness);
	await open();
	focus(button('Done'));

	await userEvent.tab();
	await expect.element(button('After')).toHaveFocus();
	await expect.element(content()).not.toBeInTheDocument();
});

test('a radio group is one stop: Tab from its checked radio at the end closes the popover', async () => {
	await render(PopoverHarness, { scene: 'radios' });
	await open();
	const normal = page.getByRole('radio', { name: 'Normal' });
	await expect.element(button('Clear')).toHaveFocus();

	await userEvent.tab();
	await expect.element(normal).toHaveFocus();
	await userEvent.tab();
	await expect.element(button('After')).toHaveFocus();
	await expect.element(content()).not.toBeInTheDocument();
});

test('Shift+Tab past the first element moves to the trigger and keeps the popover open, then on out of it', async () => {
	await render(PopoverHarness);
	await open();
	await expect.element(button('Clear')).toHaveFocus();

	await userEvent.tab({ shift: true });
	await expect.element(trigger()).toHaveFocus();
	await expect.element(content()).toHaveAttribute('data-state', 'open');

	await userEvent.tab({ shift: true });
	await expect.element(start()).toHaveFocus();
	await expect.element(content()).not.toBeInTheDocument();
});

test('focus moved outside from script closes the popover and stays where it went', async () => {
	await render(PopoverHarness);
	await open();

	focus(button('After'));
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(button('After')).toHaveFocus();
});

test('a Select in the content opens and chooses without closing the popover; Escape closes the list first', async () => {
	await render(PopoverHarness);
	await open();
	const listbox = page.getByRole('listbox');

	await status().click();
	await expect.element(listbox).toBeVisible();
	expect(content().element().contains(listbox.element())).toBe(false);
	await page.getByRole('option', { name: 'Stopped' }).click();
	await expect.element(listbox).not.toBeInTheDocument();
	await expect.element(page.getByTestId('status')).toHaveTextContent('stopped');
	await expect.element(content()).toHaveAttribute('data-state', 'open');

	await status().click();
	await expect.element(listbox).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.element(listbox).not.toBeInTheDocument();
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	await expect.element(status()).toHaveFocus();

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
});

test('a DropdownMenu in the content takes focus and chooses without closing the popover; Escape closes the menu first', async () => {
	await render(PopoverHarness);
	await open();
	const menu = page.getByRole('menu', { name: 'Sort' });

	await press(button('Sort'));
	await expect.element(menu).toHaveFocus();
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	await page.getByRole('menuitem', { name: 'By date' }).click();
	await expect.element(menu).not.toBeInTheDocument();
	await expect.element(page.getByTestId('sort')).toHaveTextContent('created');
	await expect.element(content()).toHaveAttribute('data-state', 'open');

	focus(button('Sort'));
	await userEvent.keyboard('{Enter}');
	await expect.element(page.getByRole('menuitem', { name: 'By name' })).toHaveFocus();
	await userEvent.keyboard('{Escape}');
	await expect.element(menu).not.toBeInTheDocument();
	await expect.element(button('Sort')).toHaveFocus();
	await expect.element(content()).toHaveAttribute('data-state', 'open');

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
});

test('a press and focus in a nested popover keep the outer one open; Escape closes the inner first', async () => {
	await render(PopoverHarness, { scene: 'nested' });
	await open();
	const inner = page.getByTestId('inner');

	await press(button('More'));
	await expect.element(inner).toHaveAttribute('data-state', 'open');
	await expect.element(button('Inner')).toHaveFocus();
	await expect.element(content()).toHaveAttribute('data-state', 'open');

	await press(page.getByText('Only hosts with alerts.'));
	await expect.element(inner).toHaveAttribute('data-state', 'open');
	await expect.element(content()).toHaveAttribute('data-state', 'open');

	focus(button('Inner'));
	await userEvent.keyboard('{Escape}');
	await expect.element(inner).not.toBeInTheDocument();
	await expect.element(button('More')).toHaveFocus();
	await expect.element(content()).toHaveAttribute('data-state', 'open');

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
});

test('Escape closes a tooltip open in the content before the popover', async () => {
	await render(PopoverHarness);
	await open();
	focus(button('Sort'));

	await userEvent.tab();
	await expect.element(button('About')).toHaveFocus();
	await expect.element(page.getByTestId('tooltip')).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.element(page.getByTestId('tooltip')).not.toBeInTheDocument();
	await expect.element(content()).toHaveAttribute('data-state', 'open');

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
});

test('in a dialog the popover renders inside it, and Escape closes only the popover', async () => {
	await render(PopoverHarness, { scene: 'dialog', into: 'default' });
	const host = page.getByTestId('dialog');
	await expect.element(host).toBeVisible();
	await open();
	expect(content().element().parentElement).toBe(host.element());
	await expect.element(button('Clear')).toHaveFocus();

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	expect((host.element() as HTMLDialogElement).open).toBe(true);
	await expect.element(trigger()).toHaveFocus();

	await userEvent.keyboard('{Escape}');
	await expect.element(host).not.toBeInTheDocument();
});

test('in a dialog Escape closes a tooltip in the popover, then only the popover', async () => {
	await render(PopoverHarness, { scene: 'dialog', into: 'default' });
	const host = page.getByTestId('dialog');
	await expect.element(host).toBeVisible();
	await open();
	focus(button('Sort'));

	await userEvent.tab();
	await expect.element(page.getByTestId('tooltip')).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.element(page.getByTestId('tooltip')).not.toBeInTheDocument();
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	expect((host.element() as HTMLDialogElement).open).toBe(true);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	expect((host.element() as HTMLDialogElement).open).toBe(true);
});

test('in a dialog a press on the backdrop closes only the popover', async () => {
	await render(PopoverHarness, { scene: 'dialog', into: 'default' });
	const host = page.getByTestId('dialog');
	await expect.element(host).toBeVisible();
	await open();

	await press(host, 0.5, -0.5);
	await expect.element(content()).not.toBeInTheDocument();
	expect((host.element() as HTMLDialogElement).open).toBe(true);
});

test('open is bindable both ways, and a change from outside reports nothing', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(PopoverHarness, { onOpenChange });

	await rerender({ open: true });
	await expect.element(dialog()).toBeVisible();
	await expect.element(button('Clear')).toHaveFocus();
	await rerender({ open: false });
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
	expect(onOpenChange).not.toHaveBeenCalled();

	await trigger().click();
	await expect.element(dialog()).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test('reduced motion opens and closes at once, even with a duration set', async () => {
	await render(PopoverHarness, { duration: 5000, reducedMotion: true });
	await open();
	expect(transitions(content().element())).toEqual([]);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
});

test('prefers-reduced-motion makes a set duration 0', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	await render(PopoverHarness, { duration: 5000 });
	await open();
	expect(transitions(content().element())).toEqual([]);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
});

test('content taller than the room on either side keeps its fractional height over the trigger: its bottom is on the viewport less 8px', async () => {
	const { width, height } = { width: innerWidth, height: innerHeight };
	onTestFinished(() => page.viewport(width, height));
	await page.viewport(800, 600);
	await render(PopoverHarness, {
		scene: 'text',
		contentStyle: 'max-block-size: none; block-size: 560.6px'
	});
	await open();
	await frame();
	await frame();
	const box = content().element().getBoundingClientRect();
	// Preconditions: the content is over its trigger on the bottom side, and its height has a
	// fraction of .5 or more, which a whole-pixel measure rounds up.
	await expect.element(content()).toHaveAttribute('data-side', 'bottom');
	expect(box.top).toBeLessThan(trigger().element().getBoundingClientRect().bottom);
	expect(box.height % 1).toBeGreaterThanOrEqual(0.5);
	expect(Math.abs(box.bottom - (innerHeight - 8))).toBeLessThan(0.05);
});

test('Enter opens the popover with a focus ring on its first element; a click on the trigger with focus from the keyboard opens it with none', async () => {
	await render(PopoverHarness, { scene: 'radios' });
	const clear = button('Clear');
	focus(trigger());
	await userEvent.keyboard('{Enter}');
	await expect.element(clear).toHaveFocus();
	expect(clear.element().matches(':focus-visible'), 'a ring after Enter').toBe(true);
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();

	focus(trigger());
	await userEvent.keyboard('{Shift}');
	await trigger().click();
	await expect.element(clear).toHaveFocus();
	expect(clear.element().matches(':focus-visible'), 'a ring after the click').toBe(false);
});

test.each([
	['input', 'a text input'],
	['textarea', 'a textarea'],
	['editable', 'an editable element']
] as const)(
	'a click on the trigger opens the popover with a focus ring on its autofocused field that takes text: %s',
	async (entry, what) => {
		await render(PopoverHarness, { scene: 'entry', entry });
		await trigger().click();
		const note = page.getByRole('textbox', { name: 'Note' });
		await expect.element(note).toHaveFocus();
		expect(note.element().matches(':focus-visible'), `a ring on ${what}`).toBe(true);
	}
);
