import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { defaultMessages } from '../../config/messages.js';
import { formatCount } from '../../format/count.js';
import { expectNoAxe } from '../axe.test.utils.js';
import { start } from '../shared.test.utils.js';
import { near, rect, resolve } from '../style.test.utils.js';
import CountBadgeHarness from './CountBadgeHarness.test.svelte';

const host = () => page.getByTestId('host').element();

/** The mark of an anchor, or of the anchor around a control. */
function markOf(node: Element) {
	const mark = node
		.closest('[data-slot="count-anchor"]')
		?.querySelector(':scope > :is([data-slot="count-badge"], [data-slot="count-dot"])');
	if (!mark) throw new Error('the anchor has no mark');
	return mark;
}

const tint = (mark: Element) =>
	getComputedStyle(mark).getPropertyValue('--palta-count-badge-tint').trim();

test('a count shows in the locale digits, and above max as the countOver message around max', async () => {
	const over = (max: number, locale: string) =>
		defaultMessages.countOver.replace('{count}', formatCount(max, locale));
	const cases = [
		[{ count: 5 }, formatCount(5, 'en')],
		[{ count: 120 }, over(99, 'en')],
		[{ count: 1500, max: 9999, locale: 'de' }, formatCount(1500, 'de')]
	] as const;

	for (const [props, text] of cases) {
		const { unmount } = await render(CountBadgeHarness, { view: 'count', ...props });
		const badge = host().firstElementChild;

		expect(badge?.getAttribute('data-slot')).toBe('count-badge');
		expect(badge?.textContent, JSON.stringify(props)).toBe(text);
		await unmount();
	}
});

test('a count of 0 or 0.5 renders no element', async () => {
	for (const count of [0, 0.5]) {
		const { unmount } = await render(CountBadgeHarness, { view: 'count', count });

		expect(host().children.length, `count ${count}`).toBe(0);
		await unmount();
	}
});

test('both marks are hidden from assistive technology, and a control named by its text keeps that name', async () => {
	await render(CountBadgeHarness, { view: 'names' });
	const runs = page.getByTestId('runs');

	await expect.element(runs).toHaveAccessibleName('Runs');
	const marks = [
		markOf(page.getByRole('button', { name: 'Inbox, 3 unread' }).element()),
		markOf(runs.element().querySelector('svg') as Element),
		markOf(page.getByRole('button', { name: 'Inbox, new messages' }).element())
	];
	expect(marks.map((mark) => mark.getAttribute('data-slot'))).toEqual([
		'count-badge',
		'count-badge',
		'count-dot'
	]);
	for (const mark of marks) {
		expect(mark.getAttribute('aria-hidden')).toBe('true');
		expect(mark.getAttribute('role')).toBeNull();
		expect(mark.getAttribute('aria-label')).toBeNull();
	}
});

test('an anchored mark straddles the top end corner of its child by half its height in both directions, and leaves the child box as it was', async () => {
	for (const dir of ['ltr', 'rtl'] as const) {
		for (const mark of ['count', 'dot'] as const) {
			const what = `${dir} ${mark}`;
			const { rerender, unmount } = await render(CountBadgeHarness, {
				view: 'place',
				dir,
				mark,
				count: 140
			});
			const child = page.getByTestId('child').element();
			const box = rect(markOf(child));
			const corner = rect(child);
			const half = box.height / 2;

			expect(box.height, what).toBeGreaterThan(0);
			near(box.top, corner.top - half, `${what} top`, 0.5);
			if (dir === 'ltr') near(box.right, corner.right + half, `${what} right`, 0.5);
			else near(box.left, corner.left - half, `${what} left`, 0.5);

			await rerender({ mark: 'none' });
			const bare = rect(child);
			near(bare.left, corner.left, `${what} child left`, 0.5);
			near(bare.top, corner.top, `${what} child top`, 0.5);
			near(bare.width, corner.width, `${what} child width`, 0.5);
			near(bare.height, corner.height, `${what} child height`, 0.5);
			await unmount();
		}
	}
});

test('every gallery example has no axe violations in both themes, with the sidebar expanded and collapsed', async () => {
	await expectNoAxe(CountBadgeHarness, [{ view: 'examples' }, { view: 'examples', open: false }]);
});

test('keyboard focus on a control in an anchor tints its mark with the focus ring color, and the tint is unset before', async () => {
	await render(CountBadgeHarness, { view: 'names' });
	const counted = page.getByRole('button', { name: 'Inbox, 3 unread' });
	const dotted = page.getByRole('button', { name: 'Inbox, new messages' });
	const badge = markOf(counted.element());
	const dot = markOf(dotted.element());

	expect(tint(badge)).toBe('');
	expect(tint(dot)).toBe('');

	await start().click();
	await userEvent.tab();
	await expect.element(counted).toHaveFocus();
	const ring = getComputedStyle(counted.element()).outlineColor;
	expect(tint(badge)).not.toBe('');
	expect(resolve(tint(badge), badge)).toBe(resolve(ring, badge));
	expect(tint(dot)).toBe('');

	await userEvent.tab();
	await userEvent.tab();
	await expect.element(dotted).toHaveFocus();
	expect(tint(dot)).not.toBe('');
	expect(resolve(tint(dot), dot)).toBe(
		resolve(getComputedStyle(dotted.element()).outlineColor, dot)
	);
	expect(tint(badge)).toBe('');
});
