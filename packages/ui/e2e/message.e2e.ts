import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, pass } from './animation.js';
import { axeViolations } from './axe.js';
import { example, open, serverRendered } from './gallery.js';
import { center, rect, visibleBox } from './geometry.js';
import { click, record } from './motion.js';
import { tokenDuration } from './tokens.js';

const titles = ['Chat turns', 'Actions on hover', 'Streaming', 'Editing', 'Agent turn'];

const hoverExample = (page: Page) => example(page, 'Actions on hover');
const message = (page: Page, name: string) =>
	hoverExample(page).getByRole('article', { name, exact: true });
const actionsOf = (message: Locator) => message.locator('[data-slot="message-actions"]');
const opacity = (target: Locator) => target.evaluate((el) => Number(getComputedStyle(el).opacity));
const presses = (page: Page, name: string, count: number) =>
	hoverExample(page).getByText(`${name} pressed ${count} ${count === 1 ? 'time' : 'times'}`, {
		exact: true
	});

/** Brings the hover example into view and rests the mouse on its title, away from the messages. */
async function rest(page: Page) {
	const title = hoverExample(page).getByRole('heading', { name: 'Actions on hover' });
	await title.scrollIntoViewIfNeeded();
	const at = center(await visibleBox(title));
	await page.mouse.move(at.x, at.y);
}

/** Waits, from once the input that starts a hover fade has landed, for the fade and two frames. */
async function afterFade(page: Page) {
	await pass(page, await tokenDuration(page, '--palta-duration-hover'));
	await frames(page, 2);
}

async function expectFinePointer(page: Page) {
	const fine = await page.evaluate(
		() =>
			matchMedia('(hover: hover) and (pointer: fine)').matches &&
			!matchMedia('(any-pointer: coarse)').matches
	);
	expect(fine, 'the primary pointer is fine and hovers').toBe(true);
}

test.describe('accessibility', () => {
	for (const theme of ['carbon', 'graphite']) {
		test(`every example has no axe violations in ${theme}, with hover actions at rest`, async ({
			page
		}) => {
			await open(page, '/message');
			await page.evaluate(
				(theme) => document.documentElement.setAttribute('data-theme', theme),
				theme
			);
			await page.locator('h1').hover();
			for (const title of titles) {
				expect(await axeViolations(page, example(page, title)), title).toEqual([]);
			}
		});
	}
});

test.describe('server render', () => {
	// A zone away from UTC, so a time formatted in the browser's zone differs from the server's.
	test.use({ timezoneId: 'Pacific/Auckland' });

	test('the time reads the same from the server, after hydration, and after a client render', async ({
		page
	}) => {
		const time = () =>
			example(page, 'Chat turns')
				.getByRole('article', { name: /^Assistant\b/ })
				.locator('[data-slot="message-time"]');
		const release = await serverRendered(page, '/message');
		const text = await time().textContent();
		const local = await time().evaluate((el) =>
			new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(
				new Date(el.getAttribute('datetime') ?? NaN)
			)
		);
		expect(text, 'the server text').toBeTruthy();
		expect(local, 'the browser zone gives another time').not.toBe(text);

		release();
		await page.waitForLoadState('networkidle');
		await expect(time()).toHaveText(text ?? '');

		await page.getByRole('link', { name: 'Prose', exact: true }).click();
		await expect(page).toHaveURL(/\/prose$/);
		await page.getByRole('link', { name: 'Message', exact: true }).click();
		await expect(page).toHaveURL(/\/message$/);
		await expect(time()).toHaveText(text ?? '');
	});
});

test.describe('actions on hover', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/message');
	});

	test('show while the pointer is over their message, and a click after hovering presses once', async ({
		page
	}) => {
		await expectFinePointer(page);
		await rest(page);
		const first = message(page, 'Hover message 1');
		const second = message(page, 'Hover message 2');
		const always = message(page, 'Always visible message');
		await afterFade(page);
		expect(await opacity(actionsOf(first)), 'first, at rest').toBe(0);
		expect(await opacity(actionsOf(always)), 'always visible, at rest').toBe(1);

		const body = center(await visibleBox(first.locator('[data-slot="message-body"]')));
		await page.mouse.move(body.x, body.y);
		await afterFade(page);
		expect(await opacity(actionsOf(first)), 'first, hovered').toBe(1);
		expect(await opacity(actionsOf(second)), 'second, while the first is hovered').toBe(0);

		await first.getByRole('button', { name: 'Retry' }).click();
		await expect(presses(page, 'Retry', 1)).toBeVisible();

		await rest(page);
		await afterFade(page);
		expect(await opacity(actionsOf(first)), 'first, after the pointer left').toBe(0);
	});

	test('Tab onto an action shows its row in the next frame with no fade, and Shift+Tab out hides it', async ({
		page
	}) => {
		await expectFinePointer(page);
		await rest(page);
		const first = message(page, 'Hover message 1');
		const row = actionsOf(first);
		const copy = first.getByRole('button', { name: 'Copy' });
		const focusInside = () => first.evaluate((el) => el.contains(document.activeElement));
		const duration = await tokenDuration(page, '--palta-duration-hover');

		// From the first action, back to the last control before the example.
		await copy.focus();
		await page.keyboard.press('Shift+Tab');
		expect(await focusInside(), 'Copy is the first control of the message').toBe(false);
		await afterFade(page);
		expect(await opacity(row), 'at rest').toBe(0);

		let nextFrame = NaN;
		const values = (
			await record(
				row,
				(el) => Number(getComputedStyle(el).opacity),
				async () => {
					await page.keyboard.press('Tab');
					await frames(page, 1);
					nextFrame = await opacity(row);
				},
				duration + 100
			)
		).map((frame) => frame.value);
		await expect(copy).toBeFocused();
		expect(
			values.filter((value) => value > 0 && value < 1),
			'frames between hidden and shown'
		).toEqual([]);
		expect(nextFrame, 'the frame after Tab').toBe(1);
		expect(await copy.evaluate((el) => el.matches(':focus-visible'))).toBe(true);

		await page.keyboard.press('Shift+Tab');
		await afterFade(page);
		expect(await focusInside()).toBe(false);
		expect(await opacity(row), 'after Shift+Tab out').toBe(0);
	});
});

test.describe('on a touch screen', () => {
	test.use({
		hasTouch: true,
		// Firefox has no mobile emulation.
		isMobile: async ({ browserName }, use) => use(browserName !== 'firefox'),
		viewport: { width: 390, height: 844 }
	});

	test.beforeEach(async ({ page }) => {
		await open(page, '/message');
		const touch = await page.evaluate(
			() => matchMedia('(hover: none)').matches || matchMedia('(any-pointer: coarse)').matches
		);
		test.skip(!touch, 'the engine matches neither (hover: none) nor (any-pointer: coarse) here');
	});

	test('hover actions show without input, and one tap presses an action', async ({ page }) => {
		const first = message(page, 'Hover message 1');
		const retry = first.getByRole('button', { name: 'Retry' });
		await retry.scrollIntoViewIfNeeded();

		expect(await opacity(actionsOf(first))).toBe(1);
		await retry.tap();
		await expect(presses(page, 'Retry', 1)).toBeVisible();
	});

	test('a tap just outside an action presses it, and never its neighbor', async ({ page }) => {
		const coarse = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
		test.skip(!coarse, 'the primary pointer is not coarse here');
		const first = message(page, 'Hover message 1');
		const copy = first.getByRole('button', { name: 'Copy' });
		const retry = first.getByRole('button', { name: 'Retry' });
		await retry.scrollIntoViewIfNeeded();
		const r = await visibleBox(retry);
		const c = await visibleBox(copy);
		expect(c.x + c.width, 'Copy comes before Retry').toBeLessThanOrEqual(r.x);

		await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height + 6);
		await expect(presses(page, 'Retry', 1), 'Retry, 6 px below it').toBeVisible();

		await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2);
		await expect(presses(page, 'Copy', 1), 'Copy, at its center').toBeVisible();

		await page.touchscreen.tap(c.x + c.width + 6, c.y + c.height / 2);
		await expect(presses(page, 'Copy', 2), 'Copy, 6 px toward Retry').toBeVisible();
		await expect(presses(page, 'Retry', 1)).toBeVisible();
	});
});

const original = 'Run the storage suite on the arm64 runner too, and post the timings here.';

const editingExample = (page: Page) => example(page, 'Editing');
const editedMessage = (page: Page) =>
	editingExample(page).getByRole('article', { name: 'You said', exact: true });
const bubbleOf = (message: Locator) => message.locator('[data-slot="message-body"]');
const editButton = (page: Page) =>
	editedMessage(page).getByRole('button', { name: 'Edit', exact: true });
const editField = (page: Page) =>
	editedMessage(page).getByRole('textbox', { name: 'Edit message' });

/**
 * Edits the message with the mouse and the keyboard: a draft that Cancel drops, one that Escape
 * drops, then one that Save keeps. Checks the text and where focus lands at each step.
 */
async function expectEditFlow(page: Page) {
	const message = editedMessage(page);
	const text = bubbleOf(message).locator('p');
	const edit = editButton(page);
	const field = editField(page);

	await edit.click();
	await expect(field, 'Edit puts focus in the field').toBeFocused();
	await expect(field).toHaveValue(original);
	await page.keyboard.type(' Dropped.');
	await message.getByRole('button', { name: 'Cancel' }).click();
	await expect(field).toHaveCount(0);
	await expect(text, 'Cancel keeps the text').toHaveText(original);
	await expect(edit, 'Cancel returns focus to Edit').toBeFocused();

	await page.keyboard.press('Enter');
	await expect(field, 'Enter on Edit puts focus in the field').toBeFocused();
	await expect(field, 'the cancelled draft is gone').toHaveValue(original);
	await page.keyboard.press('ControlOrMeta+End');
	await page.keyboard.type(' Dropped.');
	await page.keyboard.press('Enter');
	await expect(field, 'Enter in the field adds a line').toHaveValue(`${original} Dropped.\n`);
	await page.keyboard.press('Escape');
	await expect(field, 'Escape closes the field').toHaveCount(0);
	await expect(text, 'Escape keeps the text').toHaveText(original);
	await expect(edit, 'Escape returns focus to Edit').toBeFocused();

	await page.keyboard.press('Enter');
	await expect(field).toBeFocused();
	await page.keyboard.press('ControlOrMeta+End');
	await page.keyboard.type(' Today.');
	await message.getByRole('button', { name: 'Save' }).click();
	await expect(field).toHaveCount(0);
	await expect(text, 'Save shows the new text').toHaveText(`${original} Today.`);
	await expect(edit, 'Save returns focus to Edit').toBeFocused();
}

interface Transition {
	/** The bubble's view-transition-name while the transition runs. */
	name: string;
	/** The first animation on the bubble's `::view-transition-group`. */
	group: { duration: number; height: number } | null;
	/** Whether the `::view-transition-old` of the row named `__oldRow` shows in its first frame. */
	oldRowShown: boolean | null;
	skipped: boolean;
	finished: boolean;
}

type TransitionWindow = Window & {
	__transitions?: Transition[];
	__bubble?: Element;
	__oldRow?: string;
};

/**
 * Records each view transition the page starts. Once its animations are ready: the bubble's
 * view-transition-name, the duration and starting height of the animation on its group, and
 * whether the old snapshot of the row named in `__oldRow` shows in its first frame. Engines without view
 * transitions record nothing.
 */
const recordTransitions = (page: Page) =>
	page.addInitScript(() => {
		const start = Document.prototype.startViewTransition;
		if (!start) return;
		const w = window as TransitionWindow;
		const seen: Transition[] = (w.__transitions = []);
		Document.prototype.startViewTransition = function (
			this: Document,
			...args: Parameters<typeof start>
		) {
			const transition = start.apply(this, args);
			const entry: Transition = {
				name: '',
				group: null,
				oldRowShown: null,
				skipped: false,
				finished: false
			};
			seen.push(entry);
			transition.ready.then(
				() => {
					entry.name = w.__bubble ? getComputedStyle(w.__bubble).viewTransitionName : '';
					const pseudo = `::view-transition-group(${entry.name})`;
					for (const animation of document.getAnimations()) {
						const effect = animation.effect;
						if (!(effect instanceof KeyframeEffect) || effect.pseudoElement !== pseudo) continue;
						const from = effect.getKeyframes()[0] ?? {};
						entry.group = {
							duration: Number(effect.getComputedTiming().duration),
							height: parseFloat(String(from.height))
						};
						break;
					}
					if (w.__oldRow) {
						// WebKit can resolve `ready` after a short animation has ended, so the row is read
						// with its animations rewound to their first frame.
						const old = `::view-transition-old(${w.__oldRow})`;
						const rows = document
							.getAnimations()
							.filter((a) => a.effect instanceof KeyframeEffect && a.effect.pseudoElement === old);
						const states = rows.map((a) => ({ time: a.currentTime, state: a.playState }));
						for (const a of rows) {
							a.pause();
							a.currentTime = 0;
						}
						const style = getComputedStyle(document.documentElement, old);
						entry.oldRowShown =
							style.display !== 'none' &&
							style.visibility !== 'hidden' &&
							Number(style.opacity) > 0;
						rows.forEach((a, i) => {
							a.currentTime = states[i].time;
							if (states[i].state === 'finished') a.finish();
							else a.play();
						});
					}
				},
				() => (entry.skipped = true)
			);
			transition.finished.finally(() => (entry.finished = true));
			return transition;
		};
	});

const transitions = (page: Page) =>
	page.evaluate(() => (window as TransitionWindow).__transitions ?? []);

const hasViewTransitions = (page: Page) =>
	page.evaluate(() => typeof document.startViewTransition === 'function');

/**
 * Clicks `button` from page script and reports, in the next animation frame, the label of the
 * focused element: an immediate swap has already moved focus by then.
 */
const focusAfterOneFrame = (button: Locator) =>
	button.evaluate(async (el) => {
		(el as HTMLElement).click();
		await new Promise(requestAnimationFrame);
		return document.activeElement?.getAttribute('aria-label') ?? null;
	});

test.describe('editing', () => {
	test('Edit swaps the text for a field, Cancel and Save swap it back with focus on Edit', async ({
		page
	}) => {
		await open(page, '/message');
		await expectEditFlow(page);
	});

	test('without view transitions, Edit and Cancel swap at once with focus moved', async ({
		page,
		browserName
	}) => {
		test.skip(browserName !== 'chromium', 'every engine takes the same path without the API');
		await page.addInitScript(() => {
			delete (Document.prototype as Partial<Document>).startViewTransition;
		});
		await open(page, '/message');
		expect(await hasViewTransitions(page)).toBe(false);
		await editButton(page).click();
		await expect(editField(page)).toBeFocused();
		await editedMessage(page).getByRole('button', { name: 'Cancel' }).click();
		await expect(editField(page)).toHaveCount(0);
		await expect(editButton(page)).toBeFocused();
	});

	test('entering and leaving the editor morph the bubble between its two sizes', async ({
		page
	}) => {
		await recordTransitions(page);
		await open(page, '/message');
		test.skip(!(await hasViewTransitions(page)), 'the engine has no view transitions');
		const bubble = bubbleOf(editedMessage(page));
		await bubble.evaluate((el) => ((window as TransitionWindow).__bubble = el));

		for (const [step, button] of [
			['Edit', editButton(page)],
			['Cancel', editedMessage(page).getByRole('button', { name: 'Cancel' })]
		] as const) {
			const before = await rect(bubble);
			const count = (await transitions(page)).length;
			await click(button);
			await expect
				.poll(async () => (await transitions(page)).length, {
					message: `${step} starts a view transition`,
					timeout: 2000
				})
				.toBeGreaterThan(count);
			await page.waitForFunction(
				(n) => (window as TransitionWindow).__transitions?.[n]?.finished,
				count
			);
			const after = await rect(bubble);
			const transition = (await transitions(page))[count];
			expect(transition.skipped, `${step}: the transition ran`).toBe(false);
			expect(transition.name, `${step}: the bubble's view-transition-name`).not.toMatch(
				/^(none|root|auto|match-element|)$/
			);
			const group = transition.group;
			expect(group, `${step}: a group animation for the bubble`).not.toBeNull();
			expect(group!.duration, `${step}: it takes time`).toBeGreaterThan(0);
			expect(
				Math.abs(group!.height - before.height),
				`${step}: starts at the old height`
			).toBeLessThan(1);
			expect(Math.abs(after.height - before.height), `${step}: resizes`).toBeGreaterThan(4);
		}
	});

	test('leaving the editor hides its buttons at once', async ({ page }) => {
		await recordTransitions(page);
		await open(page, '/message');
		test.skip(!(await hasViewTransitions(page)), 'the engine has no view transitions');
		await editButton(page).click();
		const cancel = editedMessage(page).getByRole('button', { name: 'Cancel' });
		await expect(cancel).toBeVisible();
		const row = await cancel.evaluate((el) => {
			const name = getComputedStyle(el.parentElement!).viewTransitionName;
			(window as TransitionWindow).__oldRow = name;
			return name;
		});
		expect(row, 'the row of buttons has a view-transition-name').not.toMatch(
			/^(none|root|auto|match-element|)$/
		);
		const count = (await transitions(page)).length;
		await click(cancel);
		await page.waitForFunction(
			(n) => (window as TransitionWindow).__transitions?.[n]?.finished,
			count
		);
		expect((await transitions(page))[count].oldRowShown).toBe(false);
	});

	for (const [reduced, setup] of [
		['prefers-reduced-motion', (page: Page) => page.emulateMedia({ reducedMotion: 'reduce' })],
		[
			'the gallery Reduced motion switch',
			(page: Page) =>
				page.addInitScript(() =>
					localStorage.setItem(
						'palta-ui.gallery.appearance',
						JSON.stringify({ reducedMotion: true })
					)
				)
		]
	] as const) {
		test(`with ${reduced}, the swap is immediate and no view transition runs`, async ({ page }) => {
			await recordTransitions(page);
			await setup(page);
			await open(page, '/message');
			test.skip(!(await hasViewTransitions(page)), 'the engine has no view transitions');

			expect(await focusAfterOneFrame(editButton(page)), 'after Edit').toBe('Edit message');
			const cancel = editedMessage(page).getByRole('button', { name: 'Cancel' });
			expect(await focusAfterOneFrame(cancel), 'after Cancel').toBe('Edit');
			expect(await transitions(page)).toEqual([]);
		});
	}

	test('the editing bubble keeps one inset on every side, with corners concentric to the field', async ({
		page
	}) => {
		await open(page, '/message');
		await editButton(page).click();
		const field = editField(page);
		await expect(field).toBeFocused();
		const bubble = bubbleOf(editedMessage(page));
		const save = editedMessage(page).getByRole('button', { name: 'Save' });
		const [b, f, s] = await Promise.all([rect(bubble), rect(field), rect(save)]);
		const inset = f.y - b.y;
		expect(inset, 'the inset').toBeGreaterThan(0);
		const insets = {
			'field start': f.x - b.x,
			'field end': b.x + b.width - (f.x + f.width),
			'Save end': b.x + b.width - (s.x + s.width),
			'Save bottom': b.y + b.height - (s.y + s.height)
		};
		for (const [side, value] of Object.entries(insets)) {
			expect(Math.abs(value - inset), `${side} inset matches the top`).toBeLessThan(0.5);
		}

		const corners = (el: Element) => {
			const s = getComputedStyle(el);
			return [
				s.borderTopLeftRadius,
				s.borderTopRightRadius,
				s.borderBottomRightRadius,
				s.borderBottomLeftRadius
			].map(parseFloat);
		};
		const fieldRadius = (await field.evaluate(corners))[0];
		for (const radius of await bubble.evaluate(corners)) {
			expect(
				Math.abs(radius - (fieldRadius + inset)),
				'bubble radius is field radius plus inset'
			).toBeLessThan(0.5);
		}
	});
});
