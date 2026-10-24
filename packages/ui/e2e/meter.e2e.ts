import { expect, test, type Locator } from '@playwright/test';
import { axeViolations } from './axe.js';
import { example, open } from './gallery.js';

const titles = [
	'Usage',
	'Small and over',
	'In a list',
	'Progress',
	'Smooth',
	'Reduced motion',
	'Right to left'
];

for (const theme of ['carbon', 'graphite']) {
	test(`every example has no axe violations in ${theme}`, async ({ page }) => {
		await open(page, '/meter');
		await page.evaluate(
			(theme) => document.documentElement.setAttribute('data-theme', theme),
			theme
		);
		for (const title of titles) {
			expect(await axeViolations(page, example(page, title)), title).toEqual([]);
		}
	});
}

/** The fill's color, the track's background and outline, and CanvasText, as the bar computes them. */
const colors = (bar: Locator) =>
	bar.evaluate((track) => {
		const fill = track.querySelector('[data-slot$="-fill"]');
		if (!fill) throw new Error('no fill');
		const probe = document.createElement('span');
		probe.style.cssText = 'background-color: CanvasText; forced-color-adjust: none';
		track.after(probe);
		const canvasText = getComputedStyle(probe).backgroundColor;
		probe.remove();
		const style = getComputedStyle(track);
		return {
			fill: getComputedStyle(fill).backgroundColor,
			track: style.backgroundColor,
			outline: { style: style.outlineStyle, width: style.outlineWidth, color: style.outlineColor },
			canvasText
		};
	});

test('in forced colors every fill, whatever its tone, is CanvasText inside a CanvasText outline', async ({
	page
}) => {
	await page.emulateMedia({ forcedColors: 'active' });
	await open(page, '/meter');
	const forced = await page.evaluate(() => matchMedia('(forced-colors: active)').matches);
	test.skip(!forced, 'the engine does not emulate forced colors');

	const usage = example(page, 'Usage');
	const bars = [
		usage.getByRole('meter', { name: 'Context' }),
		usage.getByRole('meter', { name: 'Spend this month' }),
		usage.getByRole('meter', { name: 'Storage' }),
		example(page, 'Progress').locator('[data-slot="progress"][data-state="complete"]').first()
	];
	for (const bar of bars) {
		const what =
			(await bar.getAttribute('aria-labelledby')) ?? (await bar.getAttribute('data-slot'));
		const { fill, track, outline, canvasText } = await colors(bar);
		expect(fill, `${what}: fill`).toBe(canvasText);
		expect(fill, `${what}: fill against the track`).not.toBe(track);
		expect(outline.style, `${what}: track outline`).not.toBe('none');
		expect(outline.width, `${what}: track outline width`).toBe('1px');
		expect(outline.color, `${what}: track outline color`).toBe(canvasText);
	}
});
