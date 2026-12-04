import type { Locator, Page } from '@playwright/test';

/** The text as a regular expression source that matches it literally. */
export const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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

/** The focused element, by its place in the document, and its name. */
export const focusedElement = (page: Page) =>
	page.evaluate(() => {
		const el = document.activeElement;
		if (!el || el === document.body) return 'the page';
		const index = [...document.querySelectorAll('*')].indexOf(el);
		return `${el.tagName.toLowerCase()} ${index} "${el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 30)}"`;
	});

type Counting = Element & { counts?: Record<string, number> };

/**
 * Counts, from now on, the changes to `attribute` on the element that leave it at `value`, or
 * remove it when `value` is null. Resolves to a function that reads the count.
 */
export async function countChanges(target: Locator, attribute: string, value: string | null) {
	const key = `${attribute}=${value}`;
	await target.evaluate(
		(el: Counting, [attribute, value, key]) => {
			const counts = (el.counts ??= {});
			counts[key] = 0;
			new MutationObserver(() => {
				if (el.getAttribute(attribute) === value) counts[key]++;
			}).observe(el, { attributes: true, attributeFilter: [attribute] });
		},
		[attribute, value, key] as const
	);
	return () =>
		target.evaluate((el: Counting, key) => {
			const count = el.counts?.[key];
			if (count === undefined) throw new Error(`nothing counts ${key} on the element`);
			return count;
		}, key);
}

/** Records, from now on, each new text of the element. Resolves to a function that reads them. */
export async function textChanges(target: Locator) {
	const texts = await target.evaluateHandle((el) => {
		const seen: string[] = [];
		let last = el.textContent;
		new MutationObserver(() => {
			if (el.textContent === last) return;
			last = el.textContent;
			seen.push(last ?? '');
		}).observe(el, { subtree: true, childList: true, characterData: true });
		return seen;
	});
	return () => texts.evaluate((seen) => [...seen]);
}
