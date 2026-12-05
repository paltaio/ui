import { expect, onTestFinished, test } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ResizableHarness from './ResizableHarness.test.svelte';
import {
	handle,
	focusHandle,
	line,
	recorder,
	path,
	alpha,
	opacity,
	gripOf,
	beside
} from './resizable.test.utils.js';

test('collapsed by a drag at the outer edge, the line fades as the edge nears the end of the spring and is gone when it gets there', async () => {
	await render(ResizableHarness, { collapsible: true, duration: 220 });
	const node = handle().element();
	const full = alpha(line(node));
	const drag = recorder();

	await drag.down();
	await drag.to(...path(150, 54, 6));
	const crossed = drag.frames.length;
	await drag.to(...path(48, 0, 6));
	await drag.hold(20);
	const closing = drag.frames.slice(crossed);
	expect(closing[0].collapsed).toBe(true);
	expect(alpha(closing[0].color)).toBeCloseTo(full, 2);
	// It fades while the edge still moves, before the spring ends.
	const moving = closing.filter((frame) => frame.width >= 2);
	expect(moving.some((frame) => alpha(frame.color) < full * 0.8)).toBe(true);
	expect(alpha(closing.at(-1)!.color)).toBe(0);

	await drag.up();
	await drag.hold(5);
	expect(alpha(line(node))).toBe(0);
	await expect.element(handle()).toHaveAttribute('data-edge', 'end');
});

test('with grip off, the handle has no grip', async () => {
	await render(ResizableHarness, { grip: 'off', collapsible: true, duration: 220 });
	const node = handle().element() as HTMLElement;
	expect(node.querySelector('[data-slot="resizable-grip"]')).toBeNull();
	expect(node.getAttribute('data-grip')).toBeNull();
});

for (const grip of ['always', 'near'] as const) {
	test(`with grip ${grip}, the grip and the collapsed pill never show together while the panel collapses and opens`, async () => {
		await render(ResizableHarness, { grip, collapsible: true, duration: 220 });
		const node = handle().element() as HTMLElement;
		const dots = node.querySelector('[data-slot="resizable-grip"]')!;
		expect(dots).not.toBeNull();
		expect(node.getAttribute('data-grip')).toBe(grip);
		await beside(-200);
		await expect.poll(() => opacity(dots)).toBe(grip === 'near' ? '0' : '1');
		await beside(-10);
		await expect.poll(() => opacity(dots)).toBe('1');

		const frames: { grip: number; pill: number }[] = [];
		const sample = async (count: number) => {
			for (let index = 0; index < count; index++) {
				await new Promise(requestAnimationFrame);
				frames.push({
					grip: Number(opacity(dots)),
					pill: node.hasAttribute('data-collapsed')
						? Number(getComputedStyle(node, '::after').opacity)
						: 0
				});
			}
		};

		focusHandle();
		await userEvent.keyboard('{Enter}');
		await sample(40);
		expect(frames.at(-1)).toEqual({ grip: 0, pill: 1 });
		await userEvent.keyboard('{Enter}');
		await sample(40);
		expect(frames.at(-1)).toEqual({ grip: 1, pill: 0 });
		expect(frames.filter((frame) => frame.grip > 0 && frame.pill > 0)).toEqual([]);
	});
}

test('the pill and the grip fade over a collapse on the panel duration, and switch at once under reduced motion', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	const { rerender } = await render(ResizableHarness, {
		grip: 'always',
		collapsible: true,
		duration: 1000
	});
	const node = handle().element();
	const dots = gripOf();
	const pill = () => getComputedStyle(node, '::after');
	const seconds = (style: CSSStyleDeclaration) => parseFloat(style.transitionDuration);
	const frames: { pill: number; grip: number }[] = [];
	const sample = async (count: number) => {
		frames.length = 0;
		for (let index = 0; index < count; index++) {
			await new Promise(requestAnimationFrame);
			frames.push({ pill: Number(pill().opacity), grip: Number(opacity(dots)) });
		}
	};
	const fading = (key: 'pill' | 'grip') =>
		frames.filter((frame) => frame[key] > 0 && frame[key] < 1).length;

	await beside(-200);
	await rerender({ collapsed: true });
	expect.soft(seconds(pill()), 'pill').toBeGreaterThan(0);
	expect.soft(seconds(getComputedStyle(dots)), 'grip').toBeGreaterThan(0);
	await sample(70);
	expect(fading('pill')).toBeGreaterThanOrEqual(3);
	expect(fading('grip')).toBeGreaterThanOrEqual(3);
	expect(frames.at(-1)).toEqual({ pill: 1, grip: 0 });

	for (const reduce of ['prop', 'media'] as const) {
		await commands.emulateReducedMotion(reduce === 'media');
		await rerender({ collapsed: false, reducedMotion: reduce === 'prop' });
		await expect.poll(() => opacity(dots)).toBe('1');
		await rerender({ collapsed: true });
		expect(seconds(pill()), reduce).toBe(0);
		expect(seconds(getComputedStyle(dots)), reduce).toBe(0);
		await sample(1);
		expect(frames[0], reduce).toEqual({ pill: 1, grip: 0 });
	}
});
