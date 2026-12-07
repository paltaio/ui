import { modifiers } from '@paltaio/ui-tokens/appearance';
import axe from 'axe-core';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import {
	focus,
	frame,
	middle,
	parkMouse,
	pointer,
	press,
	start,
	tab,
	wait
} from '../shared.test.utils.js';
import { forcedColors, resolve, settle, wrapsPretty } from '../style.test.utils.js';
import HoverCardHarness from './HoverCardHarness.test.svelte';
import HoverCardTrigger from './HoverCardTrigger.svelte';
import {
	advance,
	away,
	button,
	config,
	configCard,
	expectClosed,
	expectOpen,
	fakeTimers,
	link,
	quota,
	quotaCard,
	state
} from './hover-card.test.utils.js';

// Parks the mouse on the first field, so the next harness does not render under it.
afterEach(async () => {
	vi.useRealTimers();
	await parkMouse();
});

test('the trigger is a button named by its text that says it opens a dialog, controls and is described by the card while open', async () => {
	const { rerender } = await render(HoverCardHarness);
	const node = quota().element();
	expect(node.tagName).toBe('BUTTON');
	expect(node.getAttribute('type')).toBe('button');
	await expect.element(quota()).toHaveAccessibleName('quota');
	await expect.element(quota()).toHaveAttribute('data-slot', 'hover-card-trigger');
	await expect.element(quota()).toHaveAttribute('aria-haspopup', 'dialog');
	await expect.element(quota()).toHaveAttribute('aria-expanded', 'false');
	await expect.element(quota()).toHaveAttribute('data-state', 'closed');
	await expect.element(quota()).toHaveAttribute('data-underline');
	await expect.element(quota()).not.toHaveAttribute('aria-controls');
	await expect.element(quota()).not.toHaveAttribute('aria-describedby');
	expect(quotaCard().query()).toBeNull();

	await quota().click();
	const card = page.getByRole('dialog', { name: 'Quota' });
	await expect.element(card).toBeVisible();
	const id = quotaCard().element().id;
	expect(id).not.toBe('');
	await expect.element(quota()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(quota()).toHaveAttribute('data-state', 'open');
	await expect.element(quota()).toHaveAttribute('aria-controls', id);
	await expect.element(quota()).toHaveAttribute('aria-describedby', id);
	await expect.element(quotaCard()).toHaveAttribute('role', 'dialog');
	await expect.element(quotaCard()).toHaveAttribute('data-slot', 'hover-card-content');
	await expect.element(quotaCard()).toHaveAttribute('data-state', 'open');
	await expect.element(quotaCard()).toHaveAttribute('data-width', 'narrow');
	expect(quotaCard().element().parentElement).toBe(document.body);

	await rerender({ describedby: 'quota-note' });
	await expect.element(quota()).toHaveAttribute('aria-describedby', `${id} quota-note`);
});

test('hover opens the card at 250ms and not at 249', async () => {
	await render(HoverCardHarness);
	fakeTimers();
	await quota().hover();

	advance(249);
	expect(state(quota())).toBe('closed');
	expect(quotaCard().query()).toBeNull();
	advance(1);
	await expect.element(page.getByRole('dialog', { name: 'Quota' })).toBeVisible();
});

test('the pointer leaving the trigger and card closes it at 150ms and not at 149, and coming back within that keeps it open', async () => {
	await render(HoverCardHarness);
	fakeTimers();
	await quota().hover();
	advance(250);
	await expectOpen(quota());

	await away();
	advance(149);
	expect(state(quota())).toBe('open');
	advance(1);
	expect(state(quota())).toBe('closed');

	await quota().hover();
	advance(250);
	await expectOpen(quota());
	await away();
	advance(100);
	await quota().hover();
	advance(1000);
	expect(state(quota())).toBe('open');
});

test('with keyboard focus on the trigger or any focus in the card, the pointer leaving keeps the card open', async () => {
	await render(HoverCardHarness);
	focus(start());
	fakeTimers();
	await config().hover();
	advance(250);
	await expectOpen(config());

	await userEvent.tab();
	await expect.element(config()).toHaveFocus();
	await away();
	advance(1000);
	expect(state(config())).toBe('open');

	await userEvent.tab();
	await expect.element(link('Reference')).toHaveFocus();
	await config().hover();
	await away();
	advance(1000);
	expect(state(config())).toBe('open');
});

test('a press toggles the card; a press on a hover-opened card pins it, and a pinned card stays open when the pointer leaves', async () => {
	await render(HoverCardHarness);
	fakeTimers();
	await quota().click();
	await expectOpen(quota());
	await away();
	advance(1000);
	expect(state(quota())).toBe('open');
	await quota().click();
	await expectClosed(quota());

	await away();
	await quota().hover();
	advance(250);
	await expectOpen(quota());
	await quota().click();
	expect(state(quota())).toBe('open');
	await away();
	advance(1000);
	expect(state(quota())).toBe('open');
	await quota().click();
	await expectClosed(quota());

	await away();
	await quota().hover();
	advance(100);
	await quota().click();
	await expectOpen(quota());
	await away();
	advance(150);
	expect(state(quota())).toBe('open');
	advance(1000);
	expect(state(quota())).toBe('open');
});

test('a paragraph in the card takes text-wrap pretty, or balance where pretty is missing, and a button in it keeps the default wrap', async () => {
	await render(HoverCardHarness);
	await config().click();
	await expectOpen(config());
	wrapsPretty({ paragraph: configCard().element().querySelector('p') });
	expect(
		getComputedStyle(button('Options').element()).getPropertyValue('text-wrap-style'),
		'the Options button'
	).toBe('auto');
});

test('a press inside the card pins it', async () => {
	await render(HoverCardHarness);
	fakeTimers();
	await quota().hover();
	advance(250);
	await expectOpen(quota());

	// Pointer events alone, so the press moves no focus into the card, which would hold it open.
	const text = page.getByText('Up to 5 GB per project.').element();
	pointer(text, 'pointerdown', middle(text), { pointerType: 'mouse' });
	pointer(text, 'pointerup', middle(text), { pointerType: 'mouse' });
	await away();
	advance(1000);
	expect(state(quota())).toBe('open');
});

test('focus moved by a script opens the card after a key press and not after a pointer press', async () => {
	await render(HoverCardHarness);
	await userEvent.click(button('Focus quota'));
	await expect.element(quota()).toHaveFocus();
	await wait(300);
	expect(state(quota())).toBe('closed');

	await userEvent.tab();
	await expect.element(button('Focus quota')).toHaveFocus();
	await userEvent.keyboard('{Enter}');
	await expect.element(quota()).toHaveFocus();
	await expect.element(page.getByRole('dialog', { name: 'Quota' })).toBeVisible();
});

test('Escape closes a hover-opened card and leaves focus where it was', async () => {
	await render(HoverCardHarness);
	await start().click();
	fakeTimers();
	await quota().hover();
	advance(250);
	await expectOpen(quota());

	await userEvent.keyboard('{Escape}');
	await expectClosed(quota());
	await expect.element(start()).toHaveFocus();
});

test('after Escape a pointer resting on the trigger opens nothing until it leaves and comes back', async () => {
	await render(HoverCardHarness);
	fakeTimers();
	await quota().hover();
	advance(250);
	await expectOpen(quota());
	await userEvent.keyboard('{Escape}');
	await expectClosed(quota());

	const node = quota().element();
	pointer(node, 'pointermove', middle(node), { pointerType: 'mouse' });
	advance(1000);
	expect(state(quota())).toBe('closed');

	await away();
	await quota().hover();
	advance(250);
	await expectOpen(quota());
});

test('a press outside on text closes the card and gives its trigger no focus', async () => {
	await render(HoverCardHarness);
	await tab(config());
	await userEvent.tab();
	await expect.element(link('Reference')).toHaveFocus();
	const focused = vi.fn();
	const trigger = config().element();
	trigger.addEventListener('focus', focused);
	onTestFinished(() => trigger.removeEventListener('focus', focused));

	await userEvent.click(page.getByTestId('outside'));
	await expectClosed(config());
	expect(document.activeElement).toBe(document.body);
	expect(focused).not.toHaveBeenCalled();
});

test("opening a card closes one that holds keyboard focus, and focus goes to that card's trigger", async () => {
	await render(HoverCardHarness);
	await tab(config());
	await userEvent.tab();
	await expect.element(link('Reference')).toHaveFocus();

	fakeTimers();
	await quota().hover();
	advance(250);
	await expectOpen(quota());
	expect(state(config())).toBe('closed');
	await expect.element(config()).toHaveFocus();
	expect(state(quota())).toBe('open');
});

test('a Popover opened from the card keeps the card open while focus and presses are in it; Escape closes the Popover, then the card', async () => {
	await render(HoverCardHarness);
	await tab(config());
	await expectOpen(config());

	await press(button('Options'));
	const popover = page.getByRole('dialog', { name: 'Options' });
	await expect.element(popover).toBeVisible();
	await expect.element(page.getByRole('textbox', { name: 'Filter' })).toHaveFocus();
	expect(state(config())).toBe('open');

	await press(page.getByText('Pick what to show.'));
	await expect.element(popover).toBeVisible();
	expect(state(config())).toBe('open');

	await userEvent.keyboard('{Escape}');
	await expect.element(page.getByTestId('popover')).not.toBeInTheDocument();
	await expect.element(button('Options')).toHaveFocus();
	expect(state(config())).toBe('open');

	await userEvent.keyboard('{Escape}');
	await expectClosed(config());
	await expect.element(config()).toHaveFocus();
});

test('in a Dialog a press on the backdrop closes only the card', async () => {
	await render(HoverCardHarness, { scene: 'dialog' });
	const host = page.getByTestId('dialog');
	await expect.element(host).toBeVisible();
	await quota().click();
	await expectOpen(quota());

	await press(host, 0.5, -0.5);
	await expectClosed(quota());
	await frame();
	await expect.element(host).toHaveAttribute('data-state', 'open');
	expect((host.element() as HTMLDialogElement).open).toBe(true);
});

test('a trigger mounted under a resting pointer opens its card after the pointer moves', async () => {
	const { rerender } = await render(HoverCardHarness, { mounted: false });
	fakeTimers();
	await rerender({ mounted: true });
	const node = quota().element();
	pointer(node, 'pointermove', middle(node), { pointerType: 'mouse' });
	advance(250);
	await expectOpen(quota());
});

test('a Button from the child snippet is the trigger', async () => {
	await render(HoverCardHarness, { button: true, preventClick: true });
	await expect.element(quota()).toHaveAttribute('data-slot', 'button');
	await expect.element(quota()).toHaveAttribute('aria-haspopup', 'dialog');
	await expect.element(quota()).toHaveAttribute('aria-expanded', 'false');

	// The click handler prevents the press, so only the hover that comes with it opens the card.
	fakeTimers();
	await quota().click();
	expect(state(quota())).toBe('closed');
	expect(quotaCard().query()).toBeNull();
	advance(250);
	await expect.element(page.getByRole('dialog', { name: 'Quota' })).toBeVisible();
	await expect.element(quota()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(quota()).toHaveAttribute('data-state', 'open');
	await expect.element(quota()).toHaveAttribute('aria-describedby', quotaCard().element().id);
});

test('start alignment follows the Config direction', async () => {
	const { rerender } = await render(HoverCardHarness, { dir: 'ltr' });
	await quota().click();
	await expect.element(quotaCard()).toHaveAttribute('data-align', 'start');
	await settle(quotaCard().element());
	const edge = (side: 'left' | 'right') => ({
		card: quotaCard().element().getBoundingClientRect()[side],
		trigger: quota().element().getBoundingClientRect()[side]
	});
	expect(edge('left').card).toBeCloseTo(edge('left').trigger, 0);

	await rerender({ dir: 'rtl' });
	await expect.poll(() => edge('right').card - edge('right').trigger).toBeCloseTo(0, 0);
});

test('under reduced motion a closed card leaves the DOM within two frames', async () => {
	const html = document.documentElement;
	html.toggleAttribute('data-rm', true);
	onTestFinished(() => html.removeAttribute('data-rm'));
	await render(HoverCardHarness);
	await quota().click();
	await expect.element(page.getByRole('dialog', { name: 'Quota' })).toBeVisible();
	const card = quotaCard().element() as HTMLElement;

	await userEvent.keyboard('{Escape}');
	expect(card.getAttribute('data-state')).toBe('closed');
	await frame();
	await frame();
	expect(card.isConnected).toBe(false);
});

test('onOpenChange is called once for each open and close', async () => {
	const onOpenChange = vi.fn();
	await render(HoverCardHarness, { onOpenChange });
	fakeTimers();
	await quota().hover();
	advance(250);
	await expectOpen(quota());
	// A press on the hover-opened card pins it and reports nothing.
	await quota().click();
	await userEvent.keyboard('{Escape}');
	await expectClosed(quota());
	await quota().click();
	await expectOpen(quota());
	await quota().click();
	await expectClosed(quota());
	expect(onOpenChange.mock.calls).toEqual([[true], [false], [true], [false]]);

	// Escape from a link returns focus to the trigger while the card is still open, and that
	// keyboard focus asks an open card to open again.
	onOpenChange.mockClear();
	await tab(config());
	await userEvent.tab();
	await expect.element(link('Reference')).toHaveFocus();
	await userEvent.keyboard('{Escape}');
	await expectClosed(config());
	expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test('unmounting leaves nothing behind', async () => {
	const pending = vi.fn();
	const first = await render(HoverCardHarness, { onOpenChange: pending });
	fakeTimers();
	await quota().hover();
	await first.unmount();
	advance(250);
	expect(pending).not.toHaveBeenCalled();
	expect(document.querySelector('[data-slot="hover-card-content"]')).toBeNull();

	const kept = vi.fn();
	const gone = vi.fn();
	const one = await render(HoverCardHarness, { onOpenChange: kept });
	const two = await render(HoverCardHarness, { onOpenChange: gone });
	const term = (harness: typeof one) =>
		harness.locator.getByRole('button', { name: 'quota', exact: true });
	await term(two).click();
	await expectOpen(term(two));
	expect(gone.mock.calls).toEqual([[true]]);
	await two.unmount();

	await term(one).click();
	await expectOpen(term(one));
	expect(kept.mock.calls).toEqual([[true]]);
	expect(gone.mock.calls).toEqual([[true]]);
});

test('the default trigger has the plain reset, a help cursor and a dotted underline that turns solid in the accent on hover; underline={false} drops it', async () => {
	const { rerender } = await render(HoverCardHarness);
	const node = quota().element();
	const style = getComputedStyle(node);
	for (const side of ['Top', 'Right', 'Bottom', 'Left'] as const) {
		expect(style[`padding${side}`], `padding ${side}`).toBe('0px');
		expect(style[`border${side}Width`], `border ${side}`).toBe('0px');
	}
	expect(style.cursor).toBe('help');
	expect(style.textDecorationLine).toBe('underline');
	expect(style.textDecorationStyle).toBe('dotted');

	await rerender({ typeset: true });
	const text = getComputedStyle(page.getByTestId('text').element());
	expect(style.letterSpacing).toBe(text.letterSpacing);
	expect(style.wordSpacing).toBe(text.wordSpacing);
	expect(style.textTransform).toBe(text.textTransform);
	expect(style.textShadow).toBe(text.textShadow);
	expect(text.textIndent).toBe('10px');
	expect(style.textIndent).toBe('0px');
	await rerender({ typeset: false });

	// The open delay never ends under faked timers, so only the hover can set the style.
	fakeTimers();
	await quota().hover();
	await expect.poll(() => getComputedStyle(node).textDecorationStyle).toBe('solid');
	await expect
		.poll(() => getComputedStyle(node).textDecorationColor)
		.toBe(resolve('var(--palta-color-accent)', node));
	expect(state(quota())).toBe('closed');

	await away();
	await rerender({ underline: false });
	expect(getComputedStyle(node).textDecorationLine).toBe('none');
	await expect.element(quota()).not.toHaveAttribute('data-underline');
});

test('in forced colors the underline of a trigger is its text color at rest, hovered and open', async (context) => {
	await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(HoverCardHarness);
	// As in a selected row: nothing forces the underline, and the text color is not the accent.
	const stage = (page.getByTestId('stage').element() as HTMLElement).style;
	stage.setProperty('forced-color-adjust', 'none');
	stage.setProperty('color', 'rgb(0 160 0)');
	const node = quota().element();
	const expectText = async (what: string) => {
		await settle(node);
		const style = getComputedStyle(node);
		expect.soft(style.textDecorationColor, what).toBe(style.color);
	};

	await expectText('at rest');
	// The open delay never ends under faked timers, so the trigger is hovered and the card closed.
	fakeTimers();
	await quota().hover();
	expect(node.matches(':hover')).toBe(true);
	expect(state(quota())).toBe('closed');
	await expectText('hovered');
	await away();
	vi.useRealTimers();

	// A press pins the card open, so it stays open with the pointer away.
	await quota().click();
	await expectOpen(quota());
	await away();
	expect(node.matches(':hover')).toBe(false);
	await expectText('open');
});

test('the context error names HoverCard.Root', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	vi.spyOn(console, 'error').mockImplementation(() => {});
	await expect(async () => render(HoverCardTrigger)).rejects.toThrow(
		'HoverCard.Trigger must be inside HoverCard.Root'
	);
});

test('an open card has no axe violations in each theme, contrast included', async () => {
	for (const theme of modifiers.theme.contexts) {
		const { container, unmount } = await render(HoverCardHarness, {
			theme,
			to: '[data-testid="stage"]'
		});
		await config().click();
		const card = configCard().element();
		await expect.element(page.getByRole('dialog', { name: 'Config file' })).toBeVisible();
		await settle(card);

		expect((await axe.run(container)).violations, theme).toEqual([]);
		const contrast = await axe.run(card, { runOnly: ['color-contrast'] });
		expect(contrast.violations, theme).toEqual([]);
		expect(contrast.incomplete, theme).toEqual([]);
		await unmount();
	}
});
