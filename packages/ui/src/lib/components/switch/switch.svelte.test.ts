import axe from 'axe-core';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { resolve, settle } from '../style.test.utils.js';
import SwitchHarness from './SwitchHarness.test.svelte';

const egress = () => page.getByRole('switch', { name: 'Allow egress' });
const notify = () => page.getByRole('switch', { name: 'Notify the owner' });
const node = () => egress().element() as HTMLInputElement;
const root = () => node().parentElement as HTMLElement;
const state = () => page.getByTestId('state');
const submitted = () => page.getByTestId('submitted');
const form = () => page.getByTestId('form').element() as HTMLFormElement;
const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

/** The thumb's edges, in pixels from the start of the track. */
const edges = (element: Element = root()) => {
	const style = getComputedStyle(element);
	return ['start', 'end'].map(
		(edge) => Math.round(parseFloat(style.getPropertyValue(`--palta-switch-${edge}`)) * 100) / 100
	);
};

/** The transitions of the thumb's edges, by edge. */
const thumb = (element: Element = root()) =>
	Object.fromEntries(
		element
			.getAnimations()
			.filter((animation): animation is CSSTransition => animation instanceof CSSTransition)
			.map((animation) => [animation.transitionProperty.replace('--palta-switch-', ''), animation])
	);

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
	expect(getComputedStyle(node()).boxShadow).toContain(
		resolve('color-mix(in oklab, var(--palta-color-status-danger) 40%, transparent)', node())
	);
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

test('a disabled switch takes no click or focus, and has the disabled look on', async () => {
	await render(SwitchHarness, { disabled: true, checked: true });

	await expect.element(egress()).toBeDisabled();
	node().click();
	await expect.element(egress()).toBeChecked();
	await page.getByRole('textbox', { name: 'Start' }).click();
	await userEvent.tab();
	await expect.element(notify()).toHaveFocus();
	const style = getComputedStyle(node());
	expect(style.backgroundColor).toBe(resolve('var(--palta-color-state-selected)', node()));
	expect(style.cursor).toBe('not-allowed');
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

test('the corners of the thumb are those of the track less the inset, rounded or pill', async () => {
	const radii = (input: Element) => [
		getComputedStyle(input).borderRadius,
		getComputedStyle(input.parentElement!, '::after').borderRadius
	];
	const { rerender } = await render(SwitchHarness);

	expect(radii(node())).toEqual(['4px', '1px']);
	expect(radii(notify().element())).toEqual(['4px', '2px']);
	await rerender({ shape: 'pill' });
	await expect.element(root()).toHaveAttribute('data-shape', 'pill');
	expect(radii(node())).toEqual(['999px', '996px']);
});

test('the thumb springs across, the leading edge sooner than the other, and the track fills', async () => {
	await render(SwitchHarness);

	node().click();
	await frame();
	const on = thumb();
	for (const animation of [on.start, on.end]) {
		expect(animation.effect!.getTiming().easing).toMatch(/^linear\(/);
	}
	expect(Number(on.end.effect!.getTiming().duration)).toBeLessThan(
		Number(on.start.effect!.getTiming().duration)
	);
	await settle(root());
	expect(edges()).toEqual([14, 26]);
	expect(getComputedStyle(node()).backgroundColor).toBe(
		resolve('color-mix(in oklab, var(--palta-color-action) 30%, transparent)', node())
	);

	node().click();
	await frame();
	const off = thumb();
	expect(Number(off.start.effect!.getTiming().duration)).toBeLessThan(
		Number(off.end.effect!.getTiming().duration)
	);
	await settle(root());
	expect(edges()).toEqual([0, 12]);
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

test('a toggle mid-travel turns the thumb back from where it is, with no jump', async () => {
	await render(SwitchHarness);
	const samples: { time: number; edges: number[] }[] = [];
	let sampling = true;
	const sample = (time: number) => {
		samples.push({ time, edges: edges() });
		if (sampling) requestAnimationFrame(sample);
	};

	node().click();
	requestAnimationFrame(sample);
	await expect.poll(() => edges()[1], { interval: 5 }).toBeGreaterThan(20);
	node().click();
	await frame();
	// The start edge keeps going toward on for a moment before it turns.
	const easing = thumb().start.effect!.getTiming().easing;
	expect(Number(/^linear\(\s*0[^,]*,\s*(-?[\d.]+)/.exec(easing ?? '')?.[1])).toBeLessThan(0);
	await settle(root());
	await frame();
	sampling = false;

	expect(edges()).toEqual([0, 12]);
	const turned = samples.findIndex(
		(entry, index) => index > 0 && entry.edges[1] < samples[index - 1].edges[1]
	);
	expect(turned).toBeGreaterThan(0);
	// A frame longer than 1/60 s counts as the movement over 1/60 s at the same speed.
	for (const edge of [0, 1]) {
		const steps = samples
			.slice(1)
			.map(
				(entry, index) =>
					Math.abs(entry.edges[edge] - samples[index].edges[edge]) *
					Math.min(1, 1000 / 60 / (entry.time - samples[index].time))
			);
		expect(Math.max(...steps)).toBeLessThan(5);
	}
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

test('every state has no axe violations in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		for (const props of [
			{},
			{ checked: true },
			{ error: 'Required for this kit.', required: true },
			{ disabled: true, checked: true },
			{ shape: 'pill' as const, checked: true }
		]) {
			const { container, unmount } = await render(SwitchHarness, { theme, ...props });
			expect((await axe.run(container)).violations).toEqual([]);
			await unmount();
		}
	}
});
