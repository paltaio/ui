import { modifiers } from '@paltaio/ui-tokens/appearance';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { expectNoAxe } from '../axe.test.utils.js';
import { allSides, frame, hitsAround, parkMouse } from '../shared.test.utils.js';
import {
	contrast,
	forcedColors,
	luminance,
	resolve,
	settle,
	unregister
} from '../style.test.utils.js';
import SwitchHarness from './SwitchHarness.test.svelte';
import { edges, egress, node, root } from './switch.test.utils.js';

const notify = () => page.getByRole('switch', { name: 'Notify the owner' });
const state = () => page.getByTestId('state');
const submitted = () => page.getByTestId('submitted');
const form = () => page.getByTestId('form').element() as HTMLFormElement;

/** Moves the mouse to a share of the width of the egress switch, then presses or releases. */
const mouse = (x: number, button?: 'down' | 'up') =>
	commands.mouse({ to: { selector: '[data-testid="egress"]', x, y: 0.5 }, button });

test('a click, a click on its label, and Space toggle it, aria-checked follows, and checked binds both ways', async () => {
	const { rerender } = await render(SwitchHarness);

	await expect.element(egress()).toHaveAttribute('aria-checked', 'false');
	await egress().click();
	await expect.element(egress()).toBeChecked();
	await expect.element(egress()).toHaveAttribute('aria-checked', 'true');
	await expect.element(state()).toHaveTextContent('true');
	await page.getByText('Allow egress', { exact: true }).click();
	await expect.element(egress()).not.toBeChecked();
	node().focus();
	await userEvent.keyboard(' ');
	await expect.element(egress()).toBeChecked();
	await page.getByText('Notify the owner').click();
	await expect.element(notify()).not.toBeChecked();
	await expect.element(notify()).toHaveAttribute('aria-checked', 'false');

	await rerender({ checked: false });
	await expect.element(egress()).not.toBeChecked();
	await expect.element(egress()).toHaveAttribute('aria-checked', 'false');
	await expect.element(state()).toHaveTextContent('false');
});

test('onCheckedChange reports only what the user does', async () => {
	const onCheckedChange = vi.fn();
	const { rerender } = await render(SwitchHarness, { onCheckedChange });

	await rerender({ checked: true });
	await expect.element(egress()).toBeChecked();
	expect(onCheckedChange).not.toHaveBeenCalled();
	await egress().click();
	await egress().click();
	expect(onCheckedChange.mock.calls).toEqual([[false], [true]]);
});

test('Field names and describes it, and marks it invalid and required', async () => {
	await render(SwitchHarness, {
		description: 'Lets the session reach the network.',
		error: 'Required for this kit.',
		required: true
	});

	await expect
		.element(egress())
		.toHaveAccessibleDescription('Lets the session reach the network. Required for this kit.');
	await expect.element(egress()).toHaveAttribute('aria-invalid', 'true');
	await expect.element(egress()).toBeRequired();
});

test('the form submits name and value while on, and a reset puts back the first state', async () => {
	await render(SwitchHarness, { checked: true });

	form().requestSubmit();
	await expect.element(submitted()).toHaveTextContent('egress=yes notify=on');
	await egress().click();
	await notify().click();
	form().requestSubmit();
	await expect.poll(() => submitted().element().textContent).toBe('egress=yes notify=on, ');

	form().reset();
	await expect.element(egress()).toBeChecked();
	await expect.element(notify()).toBeChecked();
	await expect.element(state()).toHaveTextContent('true');
	await expect.element(egress()).toHaveAttribute('aria-checked', 'true');
	form().requestSubmit();
	await expect
		.poll(() => submitted().element().textContent)
		.toBe('egress=yes notify=on, , egress=yes notify=on');
});

test('required blocks the submit while off, and the browser focuses it', async () => {
	await render(SwitchHarness, { required: true });

	await page.getByRole('textbox', { name: 'Start' }).click();
	form().requestSubmit();
	await expect.element(egress()).toHaveFocus();
	expect(form().checkValidity()).toBe(false);
	expect(submitted().element().textContent).toBe('');

	await userEvent.keyboard(' ');
	await expect.element(egress()).toBeChecked();
	form().requestSubmit();
	await expect.element(submitted()).toHaveTextContent('egress=yes notify=on');
});

test('a disabled switch takes no click, drag or focus; on, its track differs from the off track and from an enabled on track, and its thumb stays the disabled thumb', async () => {
	const disabledOn = await render(SwitchHarness, { disabled: true, checked: true });

	await expect.element(egress()).toBeDisabled();
	await mouse(0.7, 'down');
	await expect.element(root()).not.toHaveAttribute('data-pressed');
	await mouse(0.05);
	await expect.element(root()).not.toHaveAttribute('data-dragging');
	await mouse(0.05, 'up');
	await expect.element(egress()).toBeChecked();
	await mouse(0.5, 'down');
	await mouse(0.5, 'up');
	await expect.element(egress()).toBeChecked();
	await page.getByRole('textbox', { name: 'Start' }).click();
	await userEvent.tab();
	await expect.element(notify()).toHaveFocus();
	expect(getComputedStyle(node()).cursor).toBe('not-allowed');
	await disabledOn.unmount();

	const look = async (props: { disabled: boolean; checked: boolean }) => {
		const { unmount } = await render(SwitchHarness, { ...props, reducedMotion: true });
		await parkMouse();
		const shown = {
			track: getComputedStyle(node()).backgroundColor,
			thumb: getComputedStyle(root(), '::after').backgroundColor
		};
		await unmount();
		return shown;
	};
	const on = await look({ disabled: true, checked: true });
	const off = await look({ disabled: true, checked: false });
	const enabled = await look({ disabled: false, checked: true });
	expect(on.track, 'against the disabled off track').not.toBe(off.track);
	expect(on.track, 'against the enabled on track').not.toBe(enabled.track);
	expect(on.thumb).toBe(off.thumb);
});

test('md is a 32 by 18px track with a 12px thumb, and sm a 26 by 14px one with a 10px thumb', async () => {
	await render(SwitchHarness, { reducedMotion: true });

	for (const [input, width, height, size] of [
		[node(), 32, 18, 12],
		[notify().element(), 26, 14, 10]
	] as const) {
		const box = input.getBoundingClientRect();
		expect([box.width, box.height]).toEqual([width, height]);
		const after = getComputedStyle(input.parentElement!, '::after');
		expect([after.width, after.height]).toEqual([`${size}px`, `${size}px`]);
	}
	// Off sits at the start, on at the end.
	expect(edges()).toEqual([0, 12]);
	expect(edges(notify().element().parentElement!)).toEqual([12, 22]);
});

test('in a Field, a track takes the pointer 24px tall from the start of the field to its label', async () => {
	await render(SwitchHarness);
	const track = node();
	const field = track.closest('[data-slot="field"]')!;
	const label = field.querySelector('[data-slot="field-label"]')!;
	const box = track.getBoundingClientRect();
	const y = box.top + box.height / 2;
	const hits = (x: number) => document.elementFromPoint(x, y) === track;

	expect(field.getBoundingClientRect().left).toBe(box.left);
	expect(label.getBoundingClientRect().left - box.right).toBe(8);
	expect(hitsAround(track, 2.5), '2.5px out').toEqual({
		top: true,
		right: true,
		bottom: true,
		left: false
	});
	const { top, bottom } = hitsAround(track, 4);
	expect([top, bottom], '4px above and below').toEqual([false, false]);
	expect(hits(box.left - 1), '1px before the track').toBe(false);
	expect(hits(box.right + 7), '1px before the label').toBe(true);
});

test('inside a label, a track takes the pointer 24px tall around its middle, over its own width', async () => {
	await render(SwitchHarness);
	const small = notify().element();
	const blockOnly = { top: true, right: false, bottom: true, left: false };

	expect(hitsAround(small, 1), 'sm, 1px out').toEqual(blockOnly);
	expect(hitsAround(small, 4.5), 'sm, 4.5px out').toEqual(blockOnly);
	expect(hitsAround(small, 6), 'sm, 6px out').toEqual(allSides(false));
});

test('the corners of the thumb are those of the track less the inset, rounded or pill', async () => {
	const radii = (input: Element) => [
		getComputedStyle(input).borderRadius,
		getComputedStyle(input.parentElement!, '::after').borderRadius
	];
	const { rerender } = await render(SwitchHarness);

	expect(radii(node())).toEqual(['6px', '3px']);
	expect(radii(notify().element())).toEqual(['6px', '4px']);
	await rerender({ shape: 'pill' });
	await expect.element(root()).toHaveAttribute('data-shape', 'pill');
	expect(radii(node())).toEqual(['999px', '996px']);
});

test('a press stretches the thumb toward the other side, and a release with no drag toggles it', async () => {
	await render(SwitchHarness);

	await mouse(0.3, 'down');
	await expect.element(root()).toHaveAttribute('data-pressed', '');
	await settle(root());
	expect(edges()).toEqual([0, 15]);
	await mouse(0.3, 'up');
	await expect.element(egress()).toBeChecked();
	await settle(root());
	expect(edges()).toEqual([14, 26]);

	await mouse(0.7, 'down');
	await settle(root());
	expect(edges()).toEqual([11, 26]);
	await mouse(0.7, 'up');
	await expect.element(egress()).not.toBeChecked();
});

test('a drag across the middle toggles it once on release, following the pointer', async () => {
	const onCheckedChange = vi.fn();
	await render(SwitchHarness, { onCheckedChange });

	await mouse(0.3, 'down');
	await mouse(0.4);
	await expect.element(root()).toHaveAttribute('data-dragging', '');
	// The pointer moved about 3px, and so did the pressed thumb, still on the off side of the middle.
	const [start, end] = edges();
	expect(start).toBeGreaterThan(2);
	expect(start).toBeLessThan(5);
	expect(end - start).toBeCloseTo(15);
	await expect.element(root()).toHaveAttribute('data-state', 'unchecked');
	await mouse(0.95);
	await expect.element(root()).toHaveAttribute('data-state', 'checked');
	expect(edges()).toEqual([11, 26]);
	await expect.element(egress()).not.toBeChecked();
	expect(onCheckedChange).not.toHaveBeenCalled();

	await mouse(0.95, 'up');
	await expect.element(egress()).toBeChecked();
	await expect.element(state()).toHaveTextContent('true');
	await expect.element(root()).not.toHaveAttribute('data-dragging');
	await settle(root());
	await frame();
	await expect.element(egress()).toBeChecked();
	expect(onCheckedChange.mock.calls).toEqual([[true]]);
	expect(edges()).toEqual([14, 26]);

	await mouse(0.7, 'down');
	await mouse(0.05);
	await mouse(0.05, 'up');
	await expect.element(egress()).not.toBeChecked();
	expect(onCheckedChange.mock.calls).toEqual([[true], [false]]);
});

test('a touch drag across the middle toggles it once', async (context) => {
	const onCheckedChange = vi.fn();
	await render(SwitchHarness, { onCheckedChange });
	const at = (x: number) => ({ selector: '[data-testid="egress"]', x, y: 0.5 });

	if (!(await commands.touch({ type: 'start', to: at(0.3) })))
		context.skip('the engine cannot dispatch touch events');
	await commands.touch({ type: 'move', to: at(0.8) });
	await expect.element(root()).toHaveAttribute('data-dragging', '');
	await commands.touch({ type: 'end' });
	await expect.element(egress()).toBeChecked();
	await settle(root());
	await frame();
	await expect.element(egress()).toBeChecked();
	await expect.element(state()).toHaveTextContent('true');
	expect(onCheckedChange.mock.calls).toEqual([[true]]);
});

test('without registered properties a drag across the middle still toggles it', async () => {
	unregister('--palta-switch-');
	const onCheckedChange = vi.fn();
	await render(SwitchHarness, { onCheckedChange });

	await mouse(0.3, 'down');
	await mouse(0.95);
	await expect.element(root()).toHaveAttribute('data-state', 'checked');
	await mouse(0.95, 'up');
	await expect.element(egress()).toBeChecked();
	await frame();
	await expect.element(egress()).toBeChecked();

	await mouse(0.7, 'down');
	await mouse(0.05);
	await expect.element(root()).toHaveAttribute('data-state', 'unchecked');
	await mouse(0.05, 'up');
	await expect.element(egress()).not.toBeChecked();
	expect(onCheckedChange.mock.calls).toEqual([[true], [false]]);
});

test('a drag back, or one that stops short of the middle, leaves it as it was and restores the stretch', async () => {
	const onCheckedChange = vi.fn();
	await render(SwitchHarness, { onCheckedChange });

	await mouse(0.3, 'down');
	await mouse(0.95);
	await expect.element(root()).toHaveAttribute('data-state', 'checked');
	await mouse(0.3);
	await expect.element(root()).toHaveAttribute('data-state', 'unchecked');
	await mouse(0.3, 'up');
	await settle(root());
	await frame();
	await expect.element(egress()).not.toBeChecked();
	await expect.element(root()).not.toHaveAttribute('data-pressed');
	expect(edges()).toEqual([0, 12]);

	// 4px of the 11px the pressed thumb travels.
	await mouse(0.3, 'down');
	await mouse(0.3 + 4 / 32);
	await mouse(0.3 + 4 / 32, 'up');
	await settle(root());
	await frame();
	await expect.element(egress()).not.toBeChecked();
	expect(edges()).toEqual([0, 12]);
	expect(onCheckedChange).not.toHaveBeenCalled();
});

test('a press that leaves the switch before a drag ends there, and its release elsewhere does not toggle', async () => {
	const onCheckedChange = vi.fn();
	await render(SwitchHarness, { onCheckedChange });

	await mouse(0.5, 'down');
	await expect.element(root()).toHaveAttribute('data-pressed', '');
	await commands.mouse({ to: { selector: '[data-testid="egress"]', x: 0.5, y: -2 } });
	await expect.element(root()).not.toHaveAttribute('data-pressed');
	await commands.mouse({ button: 'up' });
	await settle(root());
	await frame();
	await expect.element(egress()).not.toBeChecked();
	expect(edges()).toEqual([0, 12]);
	expect(onCheckedChange).not.toHaveBeenCalled();
});

test('reduced motion moves the thumb at once, with no stretch on press', async () => {
	await render(SwitchHarness, { reducedMotion: true });

	node().click();
	await expect.poll(() => edges()).toEqual([14, 26]);
	expect(root().getAnimations()).toEqual([]);
	await mouse(0.7, 'down');
	await expect.element(root()).toHaveAttribute('data-pressed', '');
	expect(root().getAnimations()).toEqual([]);
	expect(edges()).toEqual([14, 26]);
	await mouse(0.7, 'up');
	await expect.element(egress()).not.toBeChecked();
	expect(edges()).toEqual([0, 12]);
});

test('prefers-reduced-motion moves the thumb at once, with no stretch on press', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	await render(SwitchHarness);

	node().click();
	await expect.poll(() => edges()).toEqual([14, 26]);
	expect(root().getAnimations()).toEqual([]);
	await mouse(0.7, 'down');
	await expect.element(root()).toHaveAttribute('data-pressed', '');
	expect(edges()).toEqual([14, 26]);
	await mouse(0.7, 'up');
	await expect.element(egress()).not.toBeChecked();
});

test('a checked thumb is at least 3:1 against its track in every theme and accent, on a card and in an overlay', async () => {
	const html = document.documentElement;
	onTestFinished(() => html.removeAttribute('data-accent'));
	for (const accent of modifiers.accent.contexts) {
		html.dataset.accent = accent;
		for (const theme of modifiers.theme.contexts) {
			for (const surface of ['card', 'overlay'] as const) {
				const { unmount } = await render(SwitchHarness, {
					checked: true,
					reducedMotion: true,
					theme,
					surface
				});
				await parkMouse();
				expect(root().matches(':hover')).toBe(false);
				const thumb = getComputedStyle(root(), '::after').backgroundColor;
				const ratio = contrast(luminance(node(), thumb), luminance(node()));
				expect(ratio, `${theme} ${accent} ${surface}`).toBeGreaterThanOrEqual(3);
				await unmount();
			}
		}
	}
});

test('an unchecked thumb is at least 3:1 against its track in every theme, on a card and in an overlay', async () => {
	for (const theme of modifiers.theme.contexts) {
		for (const surface of ['card', 'overlay'] as const) {
			const { unmount } = await render(SwitchHarness, { reducedMotion: true, theme, surface });
			await parkMouse();
			expect(root().matches(':hover')).toBe(false);
			const thumb = getComputedStyle(root(), '::after').backgroundColor;
			const track = luminance(root(), node());
			const ratio = contrast(luminance(root(), node(), thumb), track);
			expect(ratio, `${theme} ${surface}`).toBeGreaterThanOrEqual(3);
			await unmount();
		}
	}
});

test('a hovered invalid switch keeps the danger edge in carbon and paper', async () => {
	for (const theme of ['carbon', 'paper']) {
		const { unmount } = await render(SwitchHarness, { theme, error: 'Required for this kit.' });
		await mouse(0.5);
		expect(root().matches(':hover'), theme).toBe(true);
		await settle(root());

		expect(getComputedStyle(node()).borderTopColor, theme).toBe(
			resolve('var(--palta-color-status-danger)', node())
		);
		await unmount();
	}
});

test('in paper a disabled switch, off and on, has its track at least 1.2:1 from a card or an overlay, and its thumb 1.2:1 from the track', async () => {
	const html = document.documentElement;
	onTestFinished(() => html.removeAttribute('data-accent'));
	for (const accent of modifiers.accent.contexts) {
		html.dataset.accent = accent;
		for (const surface of ['card', 'overlay'] as const) {
			for (const checked of [false, true]) {
				const { unmount } = await render(SwitchHarness, {
					theme: 'paper',
					surface,
					checked,
					disabled: true,
					reducedMotion: true
				});
				const what = `${accent} ${surface} ${checked ? 'on' : 'off'}`;
				const knob = getComputedStyle(root(), '::after').backgroundColor;
				const under = luminance(root().parentElement!);
				const track = luminance(root(), node());
				const thumb = luminance(root(), node(), knob);

				expect(contrast(track, under), `${what}: track`).toBeGreaterThanOrEqual(1.2);
				expect(contrast(thumb, track), `${what}: thumb`).toBeGreaterThanOrEqual(1.2);
				await unmount();
			}
		}
	}
});

test('every state has no axe violations in every theme', async () => {
	await expectNoAxe(SwitchHarness, [
		{},
		{ checked: true },
		{ error: 'Required for this kit.', required: true },
		{ disabled: true, checked: true },
		{ shape: 'pill', checked: true }
	]);
});

test('in forced colors the track of a switch that is on is Highlight, and of one that is off is not', async (context) => {
	const system = await forcedColors(context);
	await render(SwitchHarness, { reducedMotion: true });
	const on = page.getByTestId('notify').element();
	await settle(on);
	await settle(node());

	expect(getComputedStyle(on).backgroundColor).toBe(system('Highlight'));
	expect(getComputedStyle(node()).backgroundColor).not.toBe(system('Highlight'));
});

test('in forced colors a switch that is turned on shows its Highlight track and HighlightText thumb at once', async (context) => {
	const system = await forcedColors(context);
	await render(SwitchHarness);

	node().click();
	await frame();
	expect(root().dataset.state).toBe('checked');
	expect.soft(getComputedStyle(node()).backgroundColor, 'track').toBe(system('Highlight'));
	expect
		.soft(getComputedStyle(root(), '::after').backgroundColor, 'thumb')
		.toBe(system('HighlightText'));
});
