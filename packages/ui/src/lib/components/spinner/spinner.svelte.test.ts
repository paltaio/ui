import axe from 'axe-core';
import { expect, onTestFinished, test } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Spinner from './Spinner.svelte';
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

test('merges class values after its own class', async () => {
	const { container } = await render(Spinner, { class: ['extra', { active: true }] });

	expect([...(container.querySelector('[data-slot="spinner"]')?.classList ?? [])]).toEqual([
		'palta-spinner',
		'extra',
		'active'
	]);
});
