import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import DropdownMenuHarness from './DropdownMenuHarness.test.svelte';
import {
	at,
	box,
	checkbox,
	chosen,
	content,
	focus,
	item,
	menu,
	press,
	scale,
	start,
	sub,
	tab,
	text,
	transitions,
	trigger
} from './dropdown-menu.test.utils.js';

// Parks the mouse on the first field, so the next harness does not render under it.
afterEach(async () => {
	vi.useRealTimers();
	if (start().query()) await commands.mouse({ to: at(start()) });
});

/** The running transitions of the content, paused, once it started them. */
async function running(node: Element) {
	await expect.poll(() => transitions(node).length).toBe(2);
	const list = transitions(node);
	for (const transition of list) transition.pause();
	return list;
}

/** Puts paused transitions at a fraction of their duration. */
function seek(list: Animation[], fraction: number) {
	for (const transition of list) {
		transition.currentTime = Number(transition.effect?.getComputedTiming().duration) * fraction;
	}
}

const finish = (list: Animation[]) => {
	for (const transition of list) transition.finish();
};

const opacity = (element: Element) => Number(getComputedStyle(element).opacity);

test('moving toward the open submenu across another item keeps it open; moving away hands focus to the item', async () => {
	await render(DropdownMenuHarness);
	await press(trigger());
	const moveTo = item('Move to group');
	await commands.mouse({ to: at(moveTo, 0.3) });
	await expect.element(sub()).toBeVisible();

	// Down and toward the submenu, onto the end of an item below the trigger.
	await commands.mouse({ to: at(checkbox('Status'), 0.92) });
	await commands.mouse({ to: at(checkbox('Status'), 0.96) });
	await expect.element(moveTo).toHaveFocus();
	await expect.element(sub()).toBeVisible();

	await commands.mouse({ to: at(item('billing-api')) });
	await expect.element(item('billing-api')).toHaveFocus();
	await expect.element(sub()).toBeVisible();

	// Back to the trigger, then away from the submenu.
	await commands.mouse({ to: at(moveTo, 0.3) });
	await expect.element(moveTo).toHaveFocus();
	await commands.mouse({ to: at(checkbox('Status'), 0.92) });
	await commands.mouse({ to: at(checkbox('Status'), 0.1) });
	await expect.element(checkbox('Status')).toHaveFocus();
	await expect.element(sub()).not.toBeInTheDocument();
});

/** Waits for the transitions of an element to end, then for two frames of position updates. */
async function rested(element: Element) {
	await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
	for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
}

test('a held press opens the menu against the resting trigger, and the release does not move it', async () => {
	await render(DropdownMenuHarness, { duration: 0 });
	onTestFinished(() => commands.mouse({ button: 'up' }));
	const button = trigger().element();
	const rest = button.getBoundingClientRect().left;

	await commands.mouse({ to: at(trigger()), button: 'down' });
	await expect.element(menu()).toBeVisible();
	await rested(button);
	expect(scale(button)).toBeLessThan(1);
	const held = box(content()).left;
	expect(Math.abs(held - rest)).toBeLessThanOrEqual(0.1);

	await commands.mouse({ button: 'up' });
	await rested(button);
	expect(scale(button)).toBe(1);
	expect(Math.abs(box(content()).left - held)).toBeLessThanOrEqual(0.1);
});

test('with one menu open, a held press on another trigger opens its menu where the release leaves it', async () => {
	await render(DropdownMenuHarness, { duration: 0, second: true });
	onTestFinished(() => commands.mouse({ button: 'up' }));
	const filters = page.getByRole('button', { name: 'Filters' });
	const other = page.getByTestId('content-b');
	await press(trigger());
	await expect.element(menu()).toBeVisible();
	const rest = filters.element().getBoundingClientRect().left;

	await commands.mouse({ to: at(filters), button: 'down' });
	await expect.element(other).toBeVisible();
	await expect.element(content()).not.toBeInTheDocument();
	await rested(filters.element());
	expect(scale(filters.element())).toBeLessThan(1);
	const held = box(other).left;
	expect(Math.abs(held - rest)).toBeLessThanOrEqual(0.1);

	await commands.mouse({ button: 'up' });
	await rested(filters.element());
	expect(Math.abs(box(other).left - held)).toBeLessThanOrEqual(0.1);
});

test('through the entrance the aligned edge and the trigger-side edge hold still, in both directions', async () => {
	for (const dir of ['ltr', 'rtl'] as const) {
		for (const align of ['start', 'center', 'end'] as const) {
			const { unmount } = await render(DropdownMenuHarness, {
				dir,
				align,
				duration: 10000,
				easing: 'linear'
			});
			await tab();
			await userEvent.keyboard('{Enter}');
			const node = content().element();
			const list = await running(node);
			// The alignment after flipping: near the viewport edge, end can turn into start.
			const placed = node.getAttribute('data-align');
			const edges = () => {
				const rect = node.getBoundingClientRect();
				const left = (placed === 'start') === (dir === 'ltr');
				const aligned =
					placed === 'center' ? (rect.left + rect.right) / 2 : left ? rect.left : rect.right;
				return { aligned, top: rect.top };
			};

			seek(list, 1);
			const rest = edges();
			for (const fraction of [0, 0.25, 0.5, 0.75]) {
				seek(list, fraction);
				const now = edges();
				const at = `${dir} ${align}, placed ${placed}, at ${fraction}`;
				expect(Math.abs(now.aligned - rest.aligned), at).toBeLessThanOrEqual(0.1);
				expect(Math.abs(now.top - rest.top), at).toBeLessThanOrEqual(0.1);
			}
			seek(list, 0);
			expect(opacity(node)).toBe(0);
			expect(scale(node)).toBeCloseTo(0.96, 3);
			finish(list);
			await unmount();
		}
	}
});

test('through its entrance a submenu holds still its edge toward the trigger and its top, in both directions', async () => {
	for (const dir of ['ltr', 'rtl'] as const) {
		const { unmount } = await render(DropdownMenuHarness, {
			dir,
			duration: 10000,
			easing: 'linear'
		});
		await tab();
		await userEvent.keyboard('{Enter}');
		finish(await running(content().element()));
		focus(item('Move to group'));
		await userEvent.keyboard(dir === 'ltr' ? '{ArrowRight}' : '{ArrowLeft}');
		const node = sub().element();
		const list = await running(node);
		const edges = () => {
			const rect = node.getBoundingClientRect();
			return { near: dir === 'ltr' ? rect.left : rect.right, top: rect.top };
		};

		seek(list, 1);
		const rest = edges();
		for (const fraction of [0, 0.25, 0.5, 0.75]) {
			seek(list, fraction);
			const now = edges();
			const at = `${dir} at ${fraction}`;
			expect(Math.abs(now.near - rest.near), at).toBeLessThanOrEqual(0.1);
			expect(Math.abs(now.top - rest.top), at).toBeLessThanOrEqual(0.1);
		}
		finish(list);
		await unmount();
	}
});

test('closing while it opens, and opening while it closes, turn around from where the menu got to', async () => {
	await render(DropdownMenuHarness, { duration: 10000, easing: 'linear' });
	await tab();
	await userEvent.keyboard('{Enter}');
	const node = content().element();
	const opening = await running(node);
	seek(opening, 0.5);
	const half = opacity(node);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	const closing = await running(node);
	expect(opacity(node)).toBeCloseTo(half, 1);
	seek(closing, 0.5);
	const quarter = opacity(node);
	expect(quarter).toBeLessThan(half);

	await userEvent.keyboard('{Enter}');
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	const reopening = await running(node);
	expect(opacity(node)).toBeCloseTo(quarter, 1);
	expect(content().element()).toBe(node);
	finish(reopening);
	await expect.poll(() => transitions(node)).toEqual([]);
	await expect.element(item('Pin')).toHaveFocus();
});

test('duration and easing set the transitions of the menu and the submenu, opening and closing', async () => {
	await render(DropdownMenuHarness, { duration: 5000, easing: 'linear' });
	const timing = (list: Animation[]) =>
		list.map((transition) => {
			const { duration, easing } = transition.effect?.getComputedTiming() ?? {};
			return { duration, easing };
		});
	const expected = Array(2).fill({ duration: 5000, easing: 'linear' });

	await tab();
	await userEvent.keyboard('{Enter}');
	const node = content().element();
	const opening = await running(node);
	expect(timing(opening)).toEqual(expected);
	finish(opening);
	await expect.poll(() => transitions(node)).toEqual([]);

	focus(item('Move to group'));
	await userEvent.keyboard('{ArrowRight}');
	const submenu = await running(sub().element());
	expect(timing(submenu)).toEqual(expected);
	finish(submenu);

	await userEvent.keyboard('{Escape}{Escape}');
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	const closing = await running(node);
	expect(timing(closing)).toEqual(expected);
	finish(closing);
	await expect.element(content()).not.toBeInTheDocument();
});

test('by default it opens over the menu duration with the enter easing, and closes faster with the standard easing', async () => {
	await render(DropdownMenuHarness, { into: 'default' });
	const probe = document.createElement('span');
	document.body.append(probe);
	onTestFinished(() => probe.remove());
	const token = (duration: string, easing: string) => {
		probe.style.transitionDuration = `var(${duration})`;
		probe.style.transitionTimingFunction = `var(${easing})`;
		const style = getComputedStyle(probe);
		return [style.transitionDuration, style.transitionTimingFunction];
	};
	const timing = (node: Element) => {
		const style = getComputedStyle(node);
		return [style.transitionDuration, style.transitionTimingFunction];
	};
	const opening = token('--palta-duration-menu', '--palta-ease-enter');
	const closing = token('--palta-duration-fast', '--palta-ease-standard');
	expect(parseFloat(closing[0])).toBeLessThan(parseFloat(opening[0]));

	await tab();
	await userEvent.keyboard('{Enter}');
	const node = content().element();
	finish(await running(node));
	expect(timing(node)).toEqual(opening);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	const list = await running(node);
	expect(timing(node)).toEqual(closing);
	finish(list);
	await expect.element(content()).not.toBeInTheDocument();
});

test('a closing menu takes no presses and no focus', async () => {
	const onOpenChange = vi.fn();
	await render(DropdownMenuHarness, { duration: 10000, onOpenChange });
	await tab();
	await userEvent.keyboard('{Enter}');
	const node = content().element() as HTMLElement;
	finish(await running(node));
	await expect.poll(() => transitions(node)).toEqual([]);
	const pin = node.querySelector<HTMLElement>('[role="menuitem"]');

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	await running(node);
	expect(node.inert).toBe(true);
	await press(content(), 0.5, 0.04);
	pin?.focus();
	expect(document.activeElement).not.toBe(pin);
	expect(text(chosen())).toBe('');
	expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});
