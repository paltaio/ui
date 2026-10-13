import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent, type Locator } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { composingKeydown } from '../../keys/composition.test.utils.js';
import PopoverHarness from './PopoverHarness.test.svelte';

const trigger = () => page.getByRole('button', { name: 'Filters' });
const content = () => page.getByTestId('content');
const dialog = () => page.getByRole('dialog', { name: 'Host filters' });
const button = (name: string) => page.getByRole('button', { name, exact: true });
const start = () => page.getByRole('textbox', { name: 'Start' });
const name = () => page.getByRole('textbox', { name: 'Name' });
const status = () => page.getByRole('combobox', { name: 'Status' });

const at = (locator: Locator, x = 0.5, y = 0.5) => ({ selector: locator.selector, x, y });
const focus = (locator: Locator) => (locator.element() as HTMLElement).focus();

/** Presses and releases the mouse at a point of an element's box, given as fractions of it. */
async function press(locator: Locator, x = 0.5, y = 0.5) {
	onTestFinished(() => commands.mouse({ button: 'up' }));
	await commands.mouse({ to: at(locator, x, y), button: 'down' });
	await commands.mouse({ button: 'up' });
}

/** Opens the popover from the keyboard. */
async function open() {
	focus(trigger());
	await userEvent.keyboard('{Enter}');
	await expect.element(content()).toHaveAttribute('data-state', 'open');
}

// Parks the mouse on the first field, so the next harness does not render under it.
afterEach(async () => {
	if (start().query()) await commands.mouse({ to: at(start()) });
});

const transitions = (node: Element) =>
	node.getAnimations().filter((animation) => animation instanceof CSSTransition);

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

test('Escape closes the popover and returns focus to the trigger', async () => {
	await render(PopoverHarness);
	await open();
	focus(name());

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
});

test('the Escape that ends an input method composition in a field leaves the popover open', async () => {
	await render(PopoverHarness);
	await open();
	focus(name());

	for (const as of ['safari', 'composing'] as const) {
		const event = composingKeydown(name().element(), 'Escape', as);
		expect.soft(event.defaultPrevented, as).toBe(false);
	}
	await new Promise((done) => requestAnimationFrame(done));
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

test('the content stays in the DOM until its exit animation ends, and takes no presses meanwhile', async () => {
	await render(PopoverHarness, { duration: 5000 });
	await open();
	const node = content().element() as HTMLElement;
	await expect.poll(() => transitions(node).length).toBe(2);
	for (const transition of transitions(node)) transition.finish();
	await expect.poll(() => transitions(node)).toEqual([]);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	await expect.poll(() => transitions(node).length).toBe(2);
	const closing = transitions(node);
	for (const transition of closing) {
		expect(transition.effect?.getComputedTiming().duration).toBe(5000);
	}
	expect(node.inert).toBe(true);
	expect(getComputedStyle(node).pointerEvents).toBe('none');
	expect(content().element()).toBe(node);

	for (const transition of closing) transition.finish();
	await expect.element(content()).not.toBeInTheDocument();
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
