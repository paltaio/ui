import axe from 'axe-core';
import { expect, onTestFinished, test } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frames } from '../shared.test.utils.js';
import Spinner from './Spinner.svelte';
import SpinnerAnchorHarness from './SpinnerAnchorHarness.test.svelte';
import SpinnerEdgeHarness from './SpinnerEdgeHarness.test.svelte';
import SpinnerHarness from './SpinnerHarness.test.svelte';

const violations = async (container: HTMLElement) => (await axe.run(container)).violations;

const iconAnimation = (container: HTMLElement) => {
	const icon = container.querySelector('[data-slot="spinner"] [data-slot="icon"]');
	if (!icon) throw new Error('spinner icon not rendered');
	return getComputedStyle(icon).animationName;
};

test('is a status named by the loading message', async () => {
	const { container } = await render(Spinner);
	const status = page.getByRole('status');

	await expect.element(status).toHaveTextContent('Loading');
	await expect.element(status).toHaveAttribute('data-slot', 'spinner');
	expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
	expect(await violations(container)).toEqual([]);
});

test('label overrides the loading message', async () => {
	const { container } = await render(Spinner, { label: 'Saving' });

	await expect.element(page.getByRole('status')).toHaveTextContent('Saving');
	expect(await violations(container)).toEqual([]);
});

test('reads the loading message from Config', async () => {
	await render(SpinnerHarness, { messages: { loading: 'Cargando' } });

	await expect.element(page.getByRole('status')).toHaveTextContent('Cargando');
});

test('rotates, and stops under a data-rm ancestor', async () => {
	const { container, rerender } = await render(SpinnerHarness);
	await expect.element(page.getByRole('status')).toBeInTheDocument();
	expect(iconAnimation(container)).toBe('palta-spinner-turn');

	await rerender({ reducedMotion: true });
	expect(iconAnimation(container)).toBe('none');
});

test('stops rotating when the user prefers reduced motion', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	const { container } = await render(Spinner);
	expect(iconAnimation(container)).toBe('palta-spinner-turn');

	await commands.emulateReducedMotion(true);
	expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true);
	expect(iconAnimation(container)).toBe('none');
});

test('a turning spinner at the top of a scrolled view leaves the view where it is', async () => {
	const { rerender } = await render(SpinnerAnchorHarness);
	const scroller = page.getByTestId('scroller').element() as HTMLElement;
	const icon = scroller.querySelector('[data-slot="spinner"] [data-slot="icon"]')!;
	// The icon's top 4px above the top of the view, so the line holding it is cut off there.
	scroller.scrollTop += icon.getBoundingClientRect().top - scroller.getBoundingClientRect().top + 4;
	// Two moments of the turn an eighth of a turn apart, with the view laid out at each.
	const [turn] = icon.getAnimations();
	turn.pause();
	turn.currentTime = 0;
	await rerender({ grow: 1 });
	await frames(2);
	const before = scroller.scrollTop;
	expect(before).toBeGreaterThan(0);

	turn.currentTime = Number(turn.effect?.getComputedTiming().duration) / 8;
	await rerender({ grow: 100 });
	await frames(2);
	expect(scroller.scrollTop).toBe(before);
});

test('a spinner an eighth of a turn in, at the inline end of a box that scrolls, adds no overflow to it', async () => {
	await render(SpinnerEdgeHarness);
	const box = page.getByTestId('box').element() as HTMLElement;
	const [turn] = box.querySelector('[data-slot="spinner"] [data-slot="icon"]')!.getAnimations();

	expect(turn.effect?.getComputedTiming().progress, 'turn').toBeCloseTo(1 / 8);
	expect(box.scrollWidth).toBe(box.clientWidth);
});

test('merges class values after its own class', async () => {
	await render(Spinner, { class: ['extra', { active: true }] });

	expect([...page.getByRole('status').element().classList]).toEqual([
		'palta-spinner',
		'extra',
		'active'
	]);
});
