import type { Locator, Page } from '@playwright/test';

/** Whether the element's content is wider than its box. */
export const overflows = (target: Locator) =>
	target.evaluate((el) => el.scrollWidth > el.clientWidth);

export const scrollTop = (locator: Locator) => locator.evaluate((el) => el.scrollTop);

/**
 * How visible an element is: its opacity times its ancestors', or 0 when one of them is hidden.
 * The walk ends at the ancestor that matches `end.through`, which counts, or just below the one
 * that matches `end.below`.
 */
export const shownAmount = (loc: Locator, end: { through: string } | { below: string }) =>
	loc.evaluate((el, end) => {
		let amount = 1;
		for (let n: Element | null = el; n; n = n.parentElement) {
			if ('below' in end && n.matches(end.below)) break;
			const s = getComputedStyle(n);
			if (s.visibility === 'hidden' || s.display === 'none') return 0;
			amount *= parseFloat(s.opacity);
			if ('through' in end && n.matches(end.through)) break;
		}
		return amount;
	}, end);

/** The name of the focused element, or its tag and slot when it is not a link or a button. */
export const focusedName = (page: Page) =>
	page.evaluate(() => {
		const el = document.activeElement;
		if (!el || el === document.body) return 'nothing';
		const label = el.getAttribute('aria-label');
		if (label) return label;
		if (el.matches('a, button')) return el.textContent?.trim().replace(/\s+/g, ' ') ?? '';
		return `<${el.tagName.toLowerCase()} data-slot="${el.getAttribute('data-slot') ?? ''}">`;
	});
