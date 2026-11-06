import { expect, test } from '@playwright/test';
import { openForced } from './forced-colors.js';

test('in forced colors a fallback avatar in a group has a Canvas fill, CanvasText initials and edge, and a 2px Canvas ring', async ({
	page
}) => {
	await openForced(page, '/avatar');
	const avatar = page
		.locator('[data-slot="avatar-group"] [data-slot="avatar"][data-status="none"]')
		.filter({ hasText: /\S/ })
		.first();
	await avatar.scrollIntoViewIfNeeded();

	const seen = await avatar.evaluate((node) => {
		/** The computed styles of a box with `css` that keeps its own colors in forced colors. */
		const probe = (css: string) => {
			const el = document.createElement('div');
			el.style.cssText = `forced-color-adjust: none; ${css}`;
			document.body.append(el);
			const { backgroundColor, color, boxShadow } = getComputedStyle(el);
			el.remove();
			return { backgroundColor, color, boxShadow };
		};
		const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, {
			acceptNode: (text) =>
				text.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
		});
		const initials = walker.nextNode()?.parentElement;
		const style = getComputedStyle(node);
		return {
			fill: style.backgroundColor,
			image: style.backgroundImage,
			ring: style.boxShadow,
			text: initials ? getComputedStyle(initials).color : null,
			edge: getComputedStyle(node, '::after').boxShadow,
			canvas: probe('background-color: Canvas').backgroundColor,
			canvasText: probe('color: CanvasText').color,
			wantedEdge: probe('box-shadow: inset 0 0 0 1px CanvasText').boxShadow,
			wantedRing: probe('box-shadow: 0 0 0 2px Canvas').boxShadow
		};
	});

	expect(seen.fill).toBe(seen.canvas);
	expect(seen.image).toBe('none');
	expect(seen.text).toBe(seen.canvasText);
	expect(seen.edge).toBe(seen.wantedEdge);
	expect(seen.ring).toBe(seen.wantedRing);
});

test('in forced colors a loaded image avatar has a CanvasText inset edge on its ::after', async ({
	page
}) => {
	await openForced(page, '/avatar');
	const avatar = page.locator('[data-slot="avatar"][data-status="loaded"]').first();
	await avatar.scrollIntoViewIfNeeded();

	const { edge, wanted } = await avatar.evaluate((node) => {
		const probe = document.createElement('div');
		probe.style.cssText = 'forced-color-adjust: none; box-shadow: inset 0 0 0 1px CanvasText';
		document.body.append(probe);
		const wanted = getComputedStyle(probe).boxShadow;
		probe.remove();
		return { edge: getComputedStyle(node, '::after').boxShadow, wanted };
	});

	expect(edge).toBe(wanted);
});
