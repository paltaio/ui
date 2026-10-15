import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame, frames, hoverStart, start, wait } from '../shared.test.utils.js';
import ScrollAreaRevealHarness from './ScrollAreaRevealHarness.test.svelte';
import { parts } from './scroll-area.test.utils.js';

afterEach(hoverStart);

const area = '[data-testid="area"]';

/** Whether the bar shows: not hidden, and not fully transparent. */
const shown = (bar: HTMLElement) => {
	const style = getComputedStyle(bar);
	return style.visibility !== 'hidden' && parseFloat(style.opacity) > 0;
};

/** The content wrapper of the area. */
function content() {
	const node = parts().viewport.querySelector<HTMLElement>('[data-slot="scroll-area-content"]');
	if (!node) throw new Error('no content wrapper');
	return node;
}

/** Moves the mouse `px` pixels in from the area's inline end edge, halfway down. */
async function pointFromEdge(px: number, dir: 'ltr' | 'rtl') {
	const box = parts().area.getBoundingClientRect();
	const x = dir === 'ltr' ? (box.width - px) / box.width : px / box.width;
	await commands.mouse({ to: { selector: area, x, y: 0.5 } });
}

for (const dir of ['ltr', 'rtl'] as const) {
	test(`${dir}, with reveal, a mouse 20px from the edge shows the bar within 2 frames, 30px does not, and leaving hides it`, async () => {
		await render(ScrollAreaRevealHarness, { reveal: true, dir });
		const { bar } = parts();
		await commands.mouse({ to: { selector: '[aria-label="Start"]', x: 0.5, y: 0.5 } });
		await wait(300);
		expect(shown(bar), 'hidden at rest').toBe(false);

		await pointFromEdge(30, dir);
		await wait(300);
		expect(shown(bar), '30px from the edge').toBe(false);
		await pointFromEdge(20, dir);
		await frames(2);
		expect(getComputedStyle(bar).visibility, '20px from the edge').toBe('visible');
		await expect.element(bar).toHaveAttribute('data-state', 'visible');
		await pointFromEdge(30, dir);
		await expect.poll(() => shown(bar), { message: 'after leaving the zone' }).toBe(false);
	});

	test(`${dir}, with reveal, the content keeps a gutter as wide as the zone on the bar's side`, async () => {
		await render(ScrollAreaRevealHarness, { reveal: true, dir });
		const zone = parseFloat(
			getComputedStyle(parts().area).getPropertyValue('--palta-scroll-area-reveal')
		);
		expect(zone, 'the zone width').toBe(24);
		expect(parseFloat(getComputedStyle(content()).paddingInlineEnd), 'the gutter').toBe(zone);
	});
}

test('without reveal the content has no gutter, and the bar does not show near the edge', async () => {
	await render(ScrollAreaRevealHarness);
	const style = getComputedStyle(content());
	expect(parseFloat(style.paddingInlineEnd)).toBe(0);
	expect(parseFloat(style.paddingBlockEnd)).toBe(0);
	const { bar } = parts();
	await pointFromEdge(20, 'ltr');
	await wait(300);
	expect(shown(bar), '20px from the edge, type scroll').toBe(false);
});

test('with reveal, a press 1px inside the content edge reaches the button there, not the bar', async () => {
	const onCopy = vi.fn();
	await render(ScrollAreaRevealHarness, { reveal: true, onCopy });
	const { area: root, viewport } = parts();
	const wrapper = content();
	const edge =
		wrapper.getBoundingClientRect().right - parseFloat(getComputedStyle(wrapper).paddingRight);
	const button = page.getByRole('button', { name: 'Copy' }).element().getBoundingClientRect();
	expect(button.right, 'the button ends at the content edge').toBeCloseTo(edge, 0);
	const box = root.getBoundingClientRect();
	const top = viewport.scrollTop;

	await commands.mouse({
		to: {
			selector: area,
			x: (edge - 1 - box.left) / box.width,
			y: (button.top + button.height / 2 - box.top) / box.height
		},
		button: 'down'
	});
	await commands.mouse({ button: 'up' });
	expect(onCopy).toHaveBeenCalledTimes(1);
	expect(root.hasAttribute('data-dragging')).toBe(false);
	expect(viewport.scrollTop).toBe(top);
});

for (const reveal of [true, false]) {
	test(`${reveal ? 'with' : 'without'} reveal, a text drag from the middle of a line to the area's edge selects to the line end`, async (context) => {
		// In Chromium the mouse moves sent to the test frame leave the selection a caret; the
		// gallery's e2e drags text into the gutter there.
		if (server.browser === 'chromium') context.skip('Chromium leaves a caret in the test frame');
		await render(ScrollAreaRevealHarness, { reveal });
		const row = page.getByTestId('row-3').element() as HTMLElement;
		const box = parts().area.getBoundingClientRect();
		const line = row.getBoundingClientRect();
		const y = (line.top + line.height / 2 - box.top) / box.height;
		onTestFinished(() => commands.mouse({ button: 'up' }));

		await commands.mouse({
			to: { selector: '[data-testid="row-3"]', x: 0.2, y: 0.5 },
			button: 'down'
		});
		for (const share of [0.02, 0.05, 0.1, 0.2, 0.4, 0.6, 0.8, 1]) {
			const x = (line.left + line.width * 0.2 - box.left) / box.width;
			const to = (box.width - 4) / box.width;
			await commands.mouse({ to: { selector: area, x: x + (to - x) * share, y } });
		}
		await commands.mouse({ button: 'up' });
		const text = document.getSelection()?.toString().trim() ?? '';
		expect(text.length, 'something is selected').toBeGreaterThan(0);
		expect(text.endsWith('days'), `selected "${text}"`).toBe(true);
	});
}

test('with reveal, the zone is part of the bar, and the wheel over it scrolls the viewport', async () => {
	await render(ScrollAreaRevealHarness, { reveal: true });
	const { area: root, viewport, bar } = parts();
	const box = root.getBoundingClientRect();
	const hit = document.elementFromPoint(box.right - 20, box.top + box.height / 2);
	expect(hit !== null && bar.contains(hit), '20px from the edge is the bar').toBe(true);
	hit?.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true }));
	await expect.poll(() => viewport.scrollTop).toBeGreaterThan(0);
});

test('on a touch-only screen, reveal adds no zone and no gutter', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	await render(ScrollAreaRevealHarness, { reveal: true });
	expect(matchMedia('(hover: hover) and (pointer: fine)').matches).toBe(false);
	expect(parseFloat(getComputedStyle(content()).paddingInlineEnd), 'the gutter').toBe(0);
	const { bar } = parts();
	const before = getComputedStyle(bar, '::before');
	expect(
		before.content === 'none' || before.display === 'none' || before.pointerEvents === 'none',
		'no zone'
	).toBe(true);
});

test('data-following keeps the bar hidden through scroll events and pointer moves over the content', async () => {
	await render(ScrollAreaRevealHarness, { reveal: true, following: true, type: 'hover' });
	const { viewport, bar } = parts();
	await commands.mouse({ to: { selector: area, x: 0.3, y: 0.5 } });
	for (let i = 0; i < 10; i++) {
		viewport.scrollTop += 20;
		await frame();
		expect(shown(bar), `scroll ${i + 1}`).toBe(false);
	}
	await wait(300);
	expect(shown(bar)).toBe(false);
});

test('data-following lets the bar show in its zone, through a thumb drag, and while the viewport has a focus ring', async () => {
	await render(ScrollAreaRevealHarness, { reveal: true, following: true, type: 'hover' });
	const { area: root, viewport, bar, thumb } = parts();

	await pointFromEdge(8, 'ltr');
	await frames(2);
	expect(getComputedStyle(bar).visibility, 'in the zone').toBe('visible');

	onTestFinished(() => commands.mouse({ button: 'up' }));
	const t = thumb.getBoundingClientRect();
	const box = root.getBoundingClientRect();
	await commands.mouse({
		to: {
			selector: area,
			x: (t.left + t.width / 2 - box.left) / box.width,
			y: (t.top + t.height / 2 - box.top) / box.height
		},
		button: 'down'
	});
	await commands.mouse({ to: { selector: area, x: 0.3, y: 0.9 } });
	await wait(300);
	expect(root.hasAttribute('data-dragging'), 'dragging').toBe(true);
	expect(shown(bar), 'while the thumb drags').toBe(true);
	await commands.mouse({ button: 'up' });
	await expect.poll(() => shown(bar), { message: 'after the drag' }).toBe(false);

	await start().click();
	await userEvent.tab();
	await expect.element(viewport).toHaveFocus();
	await expect.poll(() => shown(bar), { message: 'with a focus ring' }).toBe(true);
});

test('data-following set while the bar shows hides it after the hide delay and the fade', async () => {
	const { rerender } = await render(ScrollAreaRevealHarness, {
		reveal: true,
		type: 'hover',
		scrollHideDelay: 400
	});
	const { bar } = parts();
	await commands.mouse({ to: { selector: area, x: 0.3, y: 0.5 } });
	await expect.poll(() => shown(bar), { message: 'hovered' }).toBe(true);

	await rerender({ reveal: true, type: 'hover', scrollHideDelay: 400, following: true });
	const at = performance.now();
	await wait(200);
	expect(shown(bar), 'still shown during the delay').toBe(true);
	await expect
		.poll(() => shown(bar), { message: 'hidden after the delay and the fade' })
		.toBe(false);
	expect(performance.now() - at, 'not before the delay').toBeGreaterThanOrEqual(400);
});

test('data-following set while the bar shows hides it after the hide delay with no fade under reduced motion', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	const { rerender } = await render(ScrollAreaRevealHarness, {
		reveal: true,
		type: 'hover',
		scrollHideDelay: 400
	});
	const { bar } = parts();
	await commands.mouse({ to: { selector: area, x: 0.3, y: 0.5 } });
	await expect.poll(() => shown(bar), { message: 'hovered' }).toBe(true);

	await rerender({ reveal: true, type: 'hover', scrollHideDelay: 400, following: true });
	await wait(200);
	expect(shown(bar), 'still shown during the delay').toBe(true);
	await wait(350);
	expect(shown(bar), 'hidden right after the delay').toBe(false);
});
