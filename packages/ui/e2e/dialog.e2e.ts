import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, pageRunning, waitForStillPage } from './animation.js';
import { scrollTop } from './dom.js';
import { open } from './gallery.js';
import { center, line, visibleBox, type Box, type Point } from './geometry.js';
import { expectInViewport, expectStill, inset, track, viewport, type Side } from './overlay.js';
import { Drag, record, type Frame } from './motion.js';
import { Finger, mouseThrough } from './pointer.js';
import { pixels } from './tokens.js';

/** Page buttons are found while a dialog makes the page inert. */
const button = (page: Page, name: string) =>
	page.getByRole('button', { name, exact: true, includeHidden: true });

const capital = (side: Side) => side[0].toUpperCase() + side.slice(1);

async function openDialog(page: Page, trigger: string, name = trigger) {
	await button(page, trigger).click();
	const dialog = page.getByRole('dialog', { name });
	await expect(dialog).toBeVisible();
	return dialog;
}

/** What the page's focus is on: nothing, an element inside an open dialog, or a page element. */
const focusPlace = (page: Page) =>
	page.evaluate(() => {
		const active = document.activeElement;
		if (!active || active === document.body || active === document.documentElement) return 'none';
		if (active.closest('dialog[open]')) return 'dialog';
		return `page: ${active.outerHTML.slice(0, 80)}`;
	});

/** The alpha the backdrop is drawn with: its color's alpha times its opacity. */
const backdropAlpha = (dialog: Locator) =>
	dialog.evaluate((el) => {
		const style = getComputedStyle(el, '::backdrop');
		const color = style.backgroundColor;
		let alpha = 1;
		const slash = color.match(/\/\s*([\d.]+)(%?)\s*\)$/);
		const rgba = color.match(/^rgba\(([^)]+)\)$/);
		if (color === 'transparent') alpha = 0;
		else if (slash) alpha = parseFloat(slash[1]) / (slash[2] ? 100 : 1);
		else if (rgba) alpha = parseFloat(rgba[1].split(',')[3]);
		return alpha * Number(style.opacity);
	});

/** The sheet comes back to where it rested; a spring can take a few frames. */
async function backAtRest(dialog: Locator, rest: Box) {
	await expect.poll(async () => (await visibleBox(dialog)).x).toBeCloseTo(rest.x, 0);
	await expect.poll(async () => (await visibleBox(dialog)).y).toBeCloseTo(rest.y, 0);
}

/** What one frame shows of a dialog. */
interface Look {
	/** Milliseconds from the first click. */
	t: number;
	/** Whether the dialog is in the page and shown. */
	shown: boolean;
	opacity: number;
	/** The alpha the backdrop is drawn with. */
	backdrop: number;
	box: Box;
	modal: boolean;
	/** Where focus is: on nothing, inside an open dialog, or on the page behind. */
	focus: 'none' | 'dialog' | 'page';
}

interface Cue {
	/** The button to click, by name: one of the dialog's own when it has one, else one on the page. */
	press: string;
	/** Clicks on the first frame where a value of the shown dialog passes a number; without it, at once. */
	when?: { key: 'opacity' | 'x'; above?: number; below?: number };
}

/**
 * Clicks a button for each cue, in order, and reads the dialog named `name` on every animation
 * frame until it has held still for 10 frames after the last click. The clicks come from page
 * script, on the frame their cue names, which input from Playwright cannot hit. `cuedAt` holds the
 * index of the first frame after each click.
 */
function film(page: Page, name: string, cues: Cue[]) {
	return page.evaluate(
		({ name, cues }) =>
			new Promise<{ looks: Look[]; cuedAt: number[] }>((resolve, reject) => {
				const find = () =>
					[...document.querySelectorAll('dialog')].find((d) => {
						const id = d.getAttribute('aria-labelledby');
						return !!id && document.getElementById(id)?.textContent?.trim() === name;
					});
				const label = (b: Element) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim();
				const button = (n: string) => {
					const d = find();
					const own = d?.open
						? [...d.querySelectorAll('button')].find(
								(b) => label(b) === n && b.closest('dialog') === d
							)
						: undefined;
					const any = own ?? [...document.querySelectorAll('button')].find((b) => label(b) === n);
					if (!any) throw new Error(`no button named ${n}`);
					return any;
				};
				const alpha = (d: Element) => {
					const style = getComputedStyle(d, '::backdrop');
					const color = style.backgroundColor;
					const slash = color.match(/\/\s*([\d.]+)(%?)\s*\)$/);
					const rgba = color.match(/^rgba\(([^)]+)\)$/);
					let a = 1;
					if (color === 'transparent') a = 0;
					else if (slash) a = parseFloat(slash[1]) / (slash[2] ? 100 : 1);
					else if (rgba) a = parseFloat(rgba[1].split(',')[3]);
					return a * Number(style.opacity);
				};
				const looks: Look[] = [];
				const cuedAt: number[] = [];
				let next = 0;
				let still = 0;
				let start = 0;
				const fire = () => {
					button(cues[next].press).click();
					next++;
					cuedAt.push(looks.length);
				};
				const read = (t: number): Look => {
					const d = find();
					const shown = !!d?.open;
					const r = d?.getBoundingClientRect();
					const active = document.activeElement;
					return {
						t,
						shown,
						opacity: d && shown ? Number(getComputedStyle(d).opacity) : 0,
						backdrop: d && shown ? alpha(d) : 0,
						box:
							r && shown
								? { x: r.x, y: r.y, width: r.width, height: r.height }
								: { x: 0, y: 0, width: 0, height: 0 },
						modal: !!d?.matches(':modal'),
						focus:
							!active || active === document.body || active === document.documentElement
								? 'none'
								: active.closest('dialog[open]')
									? 'dialog'
									: 'page'
					};
				};
				const step = (now: number) => {
					try {
						const look = read(now - start);
						const last = looks.at(-1);
						looks.push(look);
						const when = cues[next]?.when;
						if (when && look.shown) {
							const value = when.key === 'x' ? look.box.x : look.opacity;
							if (when.above !== undefined ? value > when.above : value < (when.below ?? -Infinity))
								fire();
						}
						const same =
							!!last &&
							last.shown === look.shown &&
							Math.abs(last.opacity - look.opacity) < 0.001 &&
							Math.abs(last.backdrop - look.backdrop) < 0.001 &&
							Math.abs(last.box.x - look.box.x) < 0.01 &&
							Math.abs(last.box.y - look.box.y) < 0.01;
						still = next >= cues.length && same ? still + 1 : 0;
						if (still >= 10 || looks.length >= 600) resolve({ looks, cuedAt });
						else requestAnimationFrame(step);
					} catch (error) {
						reject(error);
					}
				};
				start = performance.now();
				if (!cues[0].when) fire();
				requestAnimationFrame(step);
			}),
		{ name, cues }
	);
}

/**
 * Gives an open dialog a duration, and an easing, through the custom properties its `duration`
 * and `easing` props set, so a gallery example moves slowly enough to measure. Then waits for the
 * page to hold still.
 */
async function retime(dialog: Locator, ms: number, easing?: string) {
	await dialog.evaluate(
		(el, [ms, easing]) => {
			const style = (el as HTMLElement).style;
			style.setProperty('--palta-dialog-duration', `${ms}ms`);
			if (easing) style.setProperty('--palta-dialog-easing', easing);
		},
		[ms, easing] as const
	);
	await waitForStillPage(dialog.page());
}

/**
 * Fails on a step between two frames larger than a linear motion over all of `span` in `ms`
 * covers in the time between them, with room for one dropped frame: a jump.
 */
function expectNoJump(looks: Look[], value: (look: Look) => number, span: number, ms: number) {
	for (let i = 1; i < looks.length; i++) {
		const [a, b] = [looks[i - 1], looks[i]];
		if (!a.shown || !b.shown) continue;
		const reach = (Math.abs(span) * 1.5 * (b.t - a.t)) / ms + Math.abs(span) * 0.03;
		expect(Math.abs(value(b) - value(a)), `frame ${i} steps`).toBeLessThanOrEqual(reach);
	}
}

/** One value of each look: its opacity, its backdrop's alpha, or its top. */
const series = (looks: Look[], key: 'opacity' | 'backdrop' | 'y') =>
	looks.map((look) => (key === 'y' ? look.box.y : look[key]));

/** Fails on a value that moves against `direction`, 1 for up and -1 for down, by more than `slack`. */
function expectHeading(values: number[], direction: 1 | -1, slack: number, what: string) {
	for (let i = 1; i < values.length; i++)
		expect((values[i] - values[i - 1]) * direction, `${what}, frame ${i}`).toBeGreaterThanOrEqual(
			-slack
		);
}

interface Spot {
	connected: boolean;
	state: string | null;
	x: number;
	y: number;
}

/** Where a dialog is and its state, for `record`. */
const spot = (el: Element): Spot => {
	const r = el.getBoundingClientRect();
	return { connected: el.isConnected, state: el.getAttribute('data-state'), x: r.x, y: r.y };
};

/**
 * Fails unless a sheet released while moving fast toward its edge goes on from the release point
 * at no less than the speed it had over its last frames, `offset` being its distance from rest
 * toward the edge. Up to two frames held at the release point, while the browser starts the exit,
 * are allowed.
 */
function expectThrown(frames: Frame<Spot>[], offset: (s: Spot) => number, size: number) {
	const open = frames.findLastIndex((f) => f.value.state === 'open');
	const at = (f: Frame<Spot>) => offset(f.value);
	// The last frame the drag moved the sheet, and its speed over the six frames before.
	const moved = frames.findLastIndex((f, i) => i <= open && i > 0 && at(f) !== at(frames[i - 1]));
	expect(moved, 'frames of the drag').toBeGreaterThan(6);
	const [a, b] = [frames[moved - 6], frames[moved]];
	const speed = (at(b) - at(a)) / (b.t - a.t);
	expect(speed, 'pixels per millisecond at the release').toBeGreaterThan(0.4);

	const exit = frames
		.slice(open)
		.filter((f) => f.value.connected)
		.map((f) => ({ t: f.t, at: at(f) }));
	let held = 0;
	while (held + 1 < exit.length && exit[held + 1].at <= exit[0].at + 0.5) held++;
	expect(held, 'frames held at the release point').toBeLessThanOrEqual(2);
	for (let i = held + 1; i <= held + 2 && i < exit.length && exit[i].at < size - 1; i++) {
		const pace = (exit[i].at - exit[held].at) / (exit[i].t - exit[held].t);
		expect(pace, `pixels per millisecond ${i - held} frames into the exit`).toBeGreaterThanOrEqual(
			speed * 0.75
		);
	}
	expectHeading(
		exit.map((f) => f.at),
		1,
		0.5,
		'the exit'
	);
}

/**
 * Takes out the `@starting-style` rules and `transition-behavior` declarations of the page's
 * style sheets, and any `transition` that names `allow-discrete`, as a browser without them
 * drops them.
 */
const dropNewTransitions = (page: Page) =>
	page.evaluate(() => {
		const walk = (owner: CSSStyleSheet | CSSGroupingRule | CSSStyleRule) => {
			for (let i = owner.cssRules.length - 1; i >= 0; i--) {
				const rule = owner.cssRules[i];
				if (rule.constructor.name === 'CSSStartingStyleRule') {
					owner.deleteRule(i);
					continue;
				}
				if (rule instanceof CSSStyleRule) {
					if (rule.style.getPropertyValue('transition').includes('allow-discrete'))
						rule.style.removeProperty('transition');
					rule.style.removeProperty('transition-behavior');
				}
				if ('cssRules' in rule) walk(rule as CSSGroupingRule);
			}
		};
		for (const sheet of document.styleSheets) walk(sheet);
	});

test.beforeEach(async ({ page }) => {
	await open(page, '/dialog');
});

test.describe('dialog', () => {
	test('a click opens it with focus on the first field, and the trigger points at it', async ({
		page
	}) => {
		const trigger = button(page, 'Group settings');
		await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');

		const dialog = await openDialog(page, 'Group settings');
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(trigger).toHaveAttribute('aria-controls', (await dialog.getAttribute('id')) ?? '');
		await expect(dialog).toHaveAccessibleDescription('Applies to the 6 hosts in the group.');
		await expect(dialog.getByRole('textbox', { name: 'Name' })).toBeFocused();
	});

	for (const key of ['Enter', ' ']) {
		test(`${key === ' ' ? 'Space' : key} on the trigger opens it`, async ({ page }) => {
			const trigger = button(page, 'Group settings');
			await trigger.focus();
			await page.keyboard.press(key);
			const dialog = page.getByRole('dialog', { name: 'Group settings' });
			await expect(dialog).toBeVisible();
			await expect(dialog.getByRole('textbox', { name: 'Name' })).toBeFocused();
		});
	}

	test('Escape closes it, takes it out of the page, and returns focus to the trigger', async ({
		page
	}) => {
		const trigger = button(page, 'Group settings');
		const dialog = await openDialog(page, 'Group settings');
		await page.keyboard.press('Escape');
		await expect(dialog).toHaveCount(0);
		await expect(page.locator('dialog')).toHaveCount(0);
		await expect(trigger).toBeFocused();
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	});

	for (const name of ['Cancel', 'Close']) {
		test(`the ${name} button closes it and returns focus to the trigger`, async ({ page }) => {
			const dialog = await openDialog(page, 'Group settings');
			await dialog.getByRole('button', { name, exact: true }).click();
			await expect(dialog).toHaveCount(0);
			await expect(button(page, 'Group settings')).toBeFocused();
		});
	}

	test('a press on the backdrop closes it and returns focus to the trigger', async ({ page }) => {
		const dialog = await openDialog(page, 'Group settings');
		await waitForStillPage(page);
		const box = await visibleBox(dialog);
		await page.mouse.click(box.x / 2, box.y + box.height / 2);
		await expect(dialog).toHaveCount(0);
		await expect(button(page, 'Group settings')).toBeFocused();
	});

	test('a press that starts inside and ends on the backdrop leaves it open', async ({ page }) => {
		const dialog = await openDialog(page, 'Group settings');
		await waitForStillPage(page);
		const text = await visibleBox(dialog.getByText('Applies to the 6 hosts in the group.'));
		const start = { x: text.x + 4, y: text.y + text.height / 2 };
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		await mouseThrough(page, line(start, { x: 10, y: 10 }, 8));
		await page.mouse.up();
		await frames(page, 3);
		await expect(dialog).toBeVisible();
		await expect(dialog).toHaveAttribute('data-state', 'open');
	});

	test('Tab and Shift+Tab keep focus out of the page and come back to the dialog', async ({
		page
	}) => {
		const dialog = await openDialog(page, 'Group settings');
		const name = dialog.getByRole('textbox', { name: 'Name' });
		await expect(name).toBeFocused();
		for (const key of ['Tab', 'Shift+Tab']) {
			let returned = false;
			for (let i = 0; i < 8; i++) {
				await page.keyboard.press(key);
				expect(await focusPlace(page), `${key} ${i + 1}`).not.toMatch(/^page/);
				if (await name.evaluate((el) => el === document.activeElement)) returned = true;
			}
			expect(returned, `${key} comes back to the first field`).toBe(true);
		}
		await expect(dialog).toBeVisible();
	});

	test('the page behind does not scroll or move while it is open', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 400 });
		const scroller = inset(page);
		const trigger = button(page, 'Snapshot schedules');
		await trigger.scrollIntoViewIfNeeded();
		await page.mouse.move(700, 200);
		const top = await scrollTop(scroller);
		await page.mouse.wheel(0, 120);
		await expect.poll(() => scrollTop(scroller), 'the page scrolls while closed').not.toBe(top);

		await trigger.scrollIntoViewIfNeeded();
		const before = await visibleBox(trigger);
		const dialog = await openDialog(page, 'Snapshot schedules');
		await waitForStillPage(page);
		const opened = await scrollTop(scroller);
		expect(await visibleBox(trigger), 'the page does not move on open').toEqual(before);

		const box = await visibleBox(dialog);
		for (const p of [{ x: box.x / 2, y: 200 }, center(box)]) {
			await page.mouse.move(p.x, p.y);
			await page.mouse.wheel(0, 300);
			await page.mouse.wheel(0, -100);
		}
		await frames(page, 30);
		expect(await scrollTop(scroller)).toBe(opened);
		expect(await visibleBox(trigger)).toEqual(before);
		await expect(dialog).toBeVisible();
	});

	test(
		'at rest it stays still, centered, at the dialog width',
		{ tag: '@motion' },
		async ({ page }) => {
			const dialog = await openDialog(page, 'Group settings');
			await waitForStillPage(page);
			await expectStill(dialog);
			const box = await visibleBox(dialog);
			const vp = await viewport(page);
			expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThanOrEqual(1);
			expect(box.width).toBeCloseTo(await pixels(page, '--palta-measure-dialog'), 0);
		}
	);

	test('content taller than the viewport scrolls inside a dialog that fits it', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1280, height: 400 });
		const dialog = await openDialog(page, 'Update policy');
		await waitForStillPage(page);
		const margin = await pixels(page, '--palta-space-8');
		await expectInViewport(page, await visibleBox(dialog), margin);
		await expectInViewport(
			page,
			await visibleBox(dialog.getByRole('heading', { name: 'Update policy' }))
		);
		await expectInViewport(page, await visibleBox(dialog.getByRole('button', { name: 'Done' })));

		const last = dialog.getByRole('heading', { name: 'Kernel updates' });
		await expect(last).not.toBeInViewport();
		const policy = await visibleBox(dialog.getByLabel('Policy'));
		await page.mouse.move(policy.x + policy.width / 2, policy.y + policy.height / 2);
		await expect(async () => {
			await page.mouse.wheel(0, 400);
			await expect(last).toBeInViewport({ timeout: 500 });
		}).toPass();
		await expect(dialog).toBeVisible();
	});

	test('a tooltip inside it renders inside the dialog, above the backdrop', async ({ page }) => {
		const dialog = await openDialog(page, 'Group settings');
		await waitForStillPage(page);
		await dialog.getByRole('button', { name: 'Close' }).hover();
		const tooltip = dialog.getByRole('tooltip');
		await expect(tooltip).toBeVisible();
		await expect(tooltip).toHaveText(/Close\s*Esc/);
	});

	test('under reduced motion it opens and closes at once, also with a duration', async ({
		page
	}) => {
		const dialog = page.getByRole('dialog', { name: '600 ms, linear' });
		await button(page, '600 ms, linear').click();
		await expect(dialog).toBeVisible();
		expect(await pageRunning(page), 'the dialog animates without reduced motion').toBeGreaterThan(
			0
		);
		await dialog.getByRole('button', { name: 'Close' }).click();
		await expect(dialog).toHaveCount(0);

		await page.emulateMedia({ reducedMotion: 'reduce' });
		await button(page, '600 ms, linear').click();
		await expect(dialog).toBeVisible();
		expect(await pageRunning(page)).toBe(0);
		expect(await dialog.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
		await dialog.getByRole('button', { name: 'Close' }).click();
		expect(await pageRunning(page)).toBe(0);
		await expect(dialog).toHaveCount(0);
		await expect(button(page, '600 ms, linear')).toBeFocused();
	});

	test(
		'it fades and lifts in while the backdrop fades in, over several frames',
		{ tag: '@motion' },
		async ({ page }) => {
			const { looks } = await film(page, '600 ms, linear', [{ press: '600 ms, linear' }]);
			const shown = looks.filter((look) => look.shown);
			const rest = shown.at(-1)!;
			expect(rest.opacity).toBe(1);
			expect(rest.backdrop).toBeGreaterThan(0);
			expect(rest.focus, 'focus moves into the dialog').toBe('dialog');

			const first = shown[0];
			expect(first.opacity, 'the first frame').toBeLessThan(0.2);
			expect(first.backdrop, 'the first frame').toBeLessThan(rest.backdrop * 0.2);
			expect(first.box.y - rest.box.y, 'the first frame sits lower').toBeGreaterThan(3);

			expectHeading(series(shown, 'opacity'), 1, 0.005, 'opacity');
			expectHeading(series(shown, 'backdrop'), 1, 0.005, 'backdrop');
			expectHeading(series(shown, 'y'), -1, 0.25, 'top');
			const between = shown.filter((look) => look.opacity > 0.05 && look.opacity < 0.95);
			expect(between.length, 'frames between').toBeGreaterThan(5);
			for (const look of between) {
				expect(look.backdrop).toBeGreaterThan(0);
				expect(look.backdrop).toBeLessThan(rest.backdrop);
				expect(look.box.y).toBeGreaterThan(rest.box.y);
			}
		}
	);

	test(
		'closing fades it out over several frames, and it stays modal, with focus off the page, until the exit ends',
		{ tag: '@motion' },
		async ({ page }) => {
			await openDialog(page, '600 ms, linear');
			await waitForStillPage(page);
			const { looks } = await film(page, '600 ms, linear', [{ press: 'Close' }]);
			const shown = looks.filter((look) => look.shown);

			expectHeading(series(shown, 'opacity'), -1, 0.005, 'opacity');
			expectHeading(series(shown, 'backdrop'), -1, 0.005, 'backdrop');
			expect(
				shown.filter((look) => look.opacity > 0.05 && look.opacity < 0.95).length,
				'frames between'
			).toBeGreaterThan(5);
			expect(shown.at(-1)!.opacity, 'the last frame shown').toBeLessThan(0.2);
			shown.forEach((look, i) => {
				expect(look.modal, `frame ${i} is modal`).toBe(true);
				expect(look.focus, `frame ${i}: focus`).not.toBe('page');
			});
			expect(looks.at(-1)!.shown).toBe(false);
			await expect(page.getByRole('dialog')).toHaveCount(0);
			await expect(button(page, '600 ms, linear')).toBeFocused();
		}
	);

	test(
		'while it closes, a press on the page behind and keys do nothing',
		{ tag: '@motion' },
		async ({ page }) => {
			const behind = button(page, 'Default');
			await behind.scrollIntoViewIfNeeded();
			const point = center(await visibleBox(behind));
			const dialog = await openDialog(page, '600 ms, linear');
			await retime(dialog, 3000, 'linear');
			await dialog.getByRole('button', { name: 'Close' }).click();
			await expect(dialog).toHaveAttribute('data-state', 'closed');

			await page.mouse.click(point.x, point.y);
			for (const key of ['Tab', 'Enter', 'Space']) {
				await page.keyboard.press(key);
				expect(await focusPlace(page), key).not.toMatch(/^page/);
			}
			expect(await dialog.count(), 'the input came while it closed').toBe(1);
			await expect(dialog).toHaveCount(0, { timeout: 8000 });
			await expect(page.getByRole('dialog')).toHaveCount(0);
			await expect(button(page, '600 ms, linear')).toBeFocused();

			// Once it has closed, the same press reaches the page.
			await page.mouse.click(point.x, point.y);
			await expect(page.getByRole('dialog', { name: 'Default' })).toBeVisible();
		}
	);

	test(
		'closing while it opens, and opening while it closes, turn around from where it is',
		{ tag: '@motion' },
		async ({ page }) => {
			const trigger = '600 ms, linear';
			const { looks, cuedAt } = await film(page, trigger, [
				{ press: trigger },
				{ press: 'Close', when: { key: 'opacity', above: 0.5 } },
				{ press: trigger, when: { key: 'opacity', below: 0.25 } }
			]);
			expect(cuedAt, 'both turns happened').toHaveLength(3);
			const [, closing, reopening] = cuedAt;
			expect(looks.slice(0, reopening).every((look) => look.shown)).toBe(true);
			const rest = looks.at(-1)!;
			expect(rest.opacity).toBe(1);
			const lift = looks[0].box.y - rest.box.y;
			expect(lift).toBeGreaterThan(3);

			// Each part heads one way from where the one before it stopped, with no step larger than
			// the motion makes in the time between frames.
			const parts = [
				looks.slice(0, closing),
				looks.slice(closing - 1, reopening),
				looks.slice(reopening - 1)
			];
			parts.forEach((part, i) => {
				const way = i === 1 ? -1 : 1;
				expectHeading(series(part, 'opacity'), way, 0.005, `part ${i + 1} opacity`);
				expectHeading(series(part, 'backdrop'), way, 0.005, `part ${i + 1} backdrop`);
				expectHeading(series(part, 'y'), -way as 1 | -1, 0.25, `part ${i + 1} top`);
			});
			expectNoJump(looks, (look) => look.opacity, 1, 600);
			expectNoJump(looks, (look) => look.backdrop, rest.backdrop, 600);
			expectNoJump(looks, (look) => look.box.y, lift, 600);

			expect(rest.modal).toBe(true);
			expect(rest.focus, 'focus is back in the dialog').toBe('dialog');
			await page.keyboard.press('Escape');
			await expect(page.getByRole('dialog')).toHaveCount(0);
			await expect(button(page, trigger)).toBeFocused();
		}
	);

	test(
		'under reduced motion every frame shows it at rest or gone, also with a duration',
		{ tag: '@motion' },
		async ({ page }) => {
			await page.emulateMedia({ reducedMotion: 'reduce' });
			const vp = await viewport(page);
			/** Whether a frame draws nothing of the dialog: it is transparent or out of the viewport. */
			const unseen = ({ opacity, box }: Look) =>
				opacity < 0.001 ||
				box.x >= vp.width - 0.5 ||
				box.y >= vp.height - 0.5 ||
				box.x + box.width <= 0.5 ||
				box.y + box.height <= 0.5;
			for (const [trigger, name] of [
				['600 ms, linear', '600 ms, linear'],
				['Right', 'Navigation']
			]) {
				// As a click does, which page script leaves out.
				await button(page, trigger).focus();
				const opening = (await film(page, name, [{ press: trigger }])).looks;
				const rest = opening.at(-1)!;
				expect(rest.opacity, trigger).toBe(1);
				expect(opening[0].shown, `${trigger}: shown on the first frame`).toBe(true);
				for (const look of opening) {
					expect(look.opacity, trigger).toBe(1);
					expect(look.backdrop, trigger).toBeCloseTo(rest.backdrop, 3);
					expect(look.box, trigger).toEqual(rest.box);
				}

				const closing = (await film(page, name, [{ press: 'Close' }])).looks;
				const gone = closing.findIndex((look) => !look.shown);
				expect(gone, `${trigger}: gone`).toBeGreaterThanOrEqual(0);
				expect(closing[gone].t, `${trigger}: gone well before the duration`).toBeLessThan(200);
				for (const look of closing.slice(0, gone))
					if (!unseen(look)) {
						expect(look.opacity, `${trigger}: at rest or unseen`).toBe(1);
						expect(look.box, `${trigger}: at rest or unseen`).toEqual(rest.box);
						expect(look.backdrop, `${trigger}: at rest or unseen`).toBeCloseTo(rest.backdrop, 3);
					}
				await expect(button(page, trigger)).toBeFocused();
			}
		}
	);

	test('without @starting-style or discrete transitions it opens at rest, and closes and gives focus back', async ({
		page
	}) => {
		await dropNewTransitions(page);
		const dialog = await openDialog(page, 'Group settings');
		await expect(dialog.getByRole('textbox', { name: 'Name' })).toBeFocused();
		await waitForStillPage(page);
		expect(await dialog.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
		const box = await visibleBox(dialog);
		const vp = await viewport(page);
		expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThanOrEqual(1);
		await page.keyboard.press('Escape');
		await expect(dialog).toHaveCount(0);
		await expect(button(page, 'Group settings')).toBeFocused();

		const sheet = await openDialog(page, 'Right', 'Navigation');
		await waitForStillPage(page);
		const edge = await visibleBox(sheet);
		expect(edge.x + edge.width).toBeCloseTo(vp.width, 0);
		await sheet.getByRole('button', { name: 'Close' }).click();
		await expect(sheet).toHaveCount(0);
		await expect(button(page, 'Right')).toBeFocused();
	});

	test('a dialog opened by a click closes with one Escape, every time', async ({ page }) => {
		const dialog = page.getByRole('dialog', { name: '600 ms, linear' });
		for (let round = 1; round <= 3; round++) {
			await button(page, '600 ms, linear').click();
			await expect(dialog).toBeVisible();
			await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
			await expect(
				page.getByRole('tooltip'),
				`round ${round}: focus moved by the dialog after a click shows no tooltip`
			).toHaveCount(0);
			await page.keyboard.press('Escape');
			await expect(dialog, `round ${round}`).toHaveCount(0);
		}
	});
});

test.describe('nested dialogs', () => {
	async function openBoth(page: Page) {
		const outer = await openDialog(page, 'Snapshot schedules');
		await outer.getByRole('button', { name: 'Add schedule' }).click();
		const inner = page.getByRole('dialog', { name: 'Add schedule' });
		await expect(inner).toBeVisible();
		await expect(inner.getByRole('textbox', { name: 'Name' })).toBeFocused();
		return { outer, inner };
	}

	test('Escape closes only the topmost, and focus goes back one step each time', async ({
		page
	}) => {
		const { outer, inner } = await openBoth(page);
		await page.keyboard.press('Escape');
		await expect(inner).toHaveCount(0);
		await expect(outer).toBeVisible();
		await expect(outer.getByRole('button', { name: 'Add schedule' })).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(outer).toHaveCount(0);
		await expect(button(page, 'Snapshot schedules')).toBeFocused();
	});

	test('a press on the backdrop closes only the topmost', async ({ page }) => {
		const { outer, inner } = await openBoth(page);
		await waitForStillPage(page);
		await page.mouse.click(10, 10);
		await expect(inner).toHaveCount(0);
		await expect(outer).toBeVisible();
		await waitForStillPage(page);
		await page.mouse.click(10, 10);
		await expect(outer).toHaveCount(0);
	});

	test('the nested dialog has a backdrop at 40% of the outer one', async ({ page }) => {
		const outer = await openDialog(page, 'Snapshot schedules');
		await waitForStillPage(page);
		const outerAlpha = await backdropAlpha(outer);
		expect(outerAlpha).toBeGreaterThan(0);
		await outer.getByRole('button', { name: 'Add schedule' }).click();
		const inner = page.getByRole('dialog', { name: 'Add schedule' });
		await expect(inner).toBeVisible();
		await waitForStillPage(page);
		expect(await backdropAlpha(inner)).toBeCloseTo(outerAlpha * 0.4, 2);
	});

	test(
		'the nested dialog keeps its own timing when the outer one has a slow one',
		{ tag: '@motion' },
		async ({ page }) => {
			const outer = await openDialog(page, 'Snapshot schedules');
			await waitForStillPage(page);
			await retime(outer, 1500, 'linear');

			/** Milliseconds from the click to the last frame that moved. */
			const takes = (looks: Look[]) => looks.at(-11)!.t;
			const opening = (await film(page, 'Add schedule', [{ press: 'Add schedule' }])).looks;
			expect(opening.at(-1)!.opacity).toBe(1);
			expect(opening.filter((look) => look.shown).length).toBeGreaterThan(3);
			expect(takes(opening), 'the nested dialog opens in its own time').toBeLessThan(900);
			const closing = (await film(page, 'Add schedule', [{ press: 'Close' }])).looks;
			expect(closing.at(-1)!.shown).toBe(false);
			expect(takes(closing), 'the nested dialog closes in its own time').toBeLessThan(900);

			const outerClosing = (await film(page, 'Snapshot schedules', [{ press: 'Done' }])).looks;
			expect(outerClosing.at(-1)!.shown).toBe(false);
			expect(takes(outerClosing), 'the outer dialog closes in its slow time').toBeGreaterThan(1200);
		}
	);
});

test.describe('sheets', () => {
	const axis = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] } as const;

	async function openSheet(page: Page, side: Side) {
		const dialog = await openDialog(page, capital(side), 'Navigation');
		await waitForStillPage(page);
		return { dialog, rest: await visibleBox(dialog) };
	}

	/**
	 * A point on the sheet away from its controls and text: the grab bar of a top or bottom
	 * sheet, the empty space under the links of a side sheet.
	 */
	async function grabPoint(dialog: Locator, side: Side, rest: Box): Promise<Point> {
		if (side === 'top' || side === 'bottom')
			return center(await visibleBox(dialog.locator('[data-slot="dialog-handle"]')));
		return { x: rest.x + rest.width / 2, y: rest.y + rest.height - 40 };
	}

	const offset = (box: Box, rest: Box) => ({ x: box.x - rest.x, y: box.y - rest.y });
	const along = (side: Side, box: Box, rest: Box) => {
		const [dx, dy] = axis[side];
		const o = offset(box, rest);
		return o.x * dx + o.y * dy;
	};
	const size = (side: Side, rest: Box) =>
		side === 'top' || side === 'bottom' ? rest.height : rest.width;
	const toward = (side: Side, p: Point, distance: number): Point => ({
		x: p.x + axis[side][0] * distance,
		y: p.y + axis[side][1] * distance
	});

	/** How far a drag from `start` can go toward the edge and stay in the viewport. */
	async function room(page: Page, side: Side, start: Point) {
		const vp = await viewport(page);
		return (
			{ top: start.y, right: vp.width - start.x, bottom: vp.height - start.y, left: start.x }[
				side
			] - 2
		);
	}

	for (const side of ['top', 'right', 'bottom', 'left'] as const) {
		test(
			`the ${side} sheet lies along its edge, and has a grab bar only on top and bottom`,
			{ tag: '@motion' },
			async ({ page }) => {
				const { dialog, rest } = await openSheet(page, side);
				await expectStill(dialog);
				const vp = await viewport(page);
				const sheet = await pixels(page, '--palta-measure-sheet');
				if (side === 'top' || side === 'bottom') {
					expect(rest.x).toBeCloseTo(0, 0);
					expect(rest.width).toBeCloseTo(vp.width, 0);
					if (side === 'top') expect(rest.y).toBeCloseTo(0, 0);
					else expect(rest.y + rest.height).toBeCloseTo(vp.height, 0);
				} else {
					expect(rest.y).toBeCloseTo(0, 0);
					expect(rest.height).toBeCloseTo(vp.height, 0);
					expect(rest.width).toBeCloseTo(Math.min(sheet, vp.width), 0);
					if (side === 'left') expect(rest.x).toBeCloseTo(0, 0);
					else expect(rest.x + rest.width).toBeCloseTo(vp.width, 0);
				}

				const radii = await dialog.evaluate((el) => {
					const s = getComputedStyle(el);
					return {
						topLeft: parseFloat(s.borderTopLeftRadius),
						topRight: parseFloat(s.borderTopRightRadius),
						bottomLeft: parseFloat(s.borderBottomLeftRadius),
						bottomRight: parseFloat(s.borderBottomRightRadius)
					};
				});
				const handle = dialog.locator('[data-slot="dialog-handle"]');
				if (side === 'top' || side === 'bottom') {
					const inner = side === 'top' ? ['bottomLeft', 'bottomRight'] : ['topLeft', 'topRight'];
					for (const [corner, radius] of Object.entries(radii)) {
						if (inner.includes(corner)) expect(radius, corner).toBeGreaterThan(0);
						else expect(radius, corner).toBe(0);
					}
					await expect(handle).toBeVisible();
					await expect(handle).toHaveAttribute('aria-hidden', 'true');
					const bar = await visibleBox(handle);
					const gap = await pixels(page, '--palta-space-2');
					expect(Math.abs(bar.x + bar.width / 2 - (rest.x + rest.width / 2))).toBeLessThanOrEqual(
						1
					);
					expect(bar.width).toBeCloseTo(await pixels(page, '--palta-space-8'), 0);
					if (side === 'bottom') expect(bar.y - rest.y).toBeCloseTo(gap, 0);
					else expect(rest.y + rest.height - (bar.y + bar.height)).toBeCloseTo(gap, 0);
				} else {
					expect(Object.values(radii)).toEqual([0, 0, 0, 0]);
					await expect(handle).toBeHidden();
				}

				await page.keyboard.press('Escape');
				await expect(dialog).toHaveCount(0);
				await expect(button(page, capital(side))).toBeFocused();
			}
		);

		test(`a slow drag of the ${side} sheet past a quarter of it closes it and returns focus`, async ({
			page
		}) => {
			const { dialog, rest } = await openSheet(page, side);
			const start = await grabPoint(dialog, side, rest);
			const distance = Math.min(size(side, rest) / 4 + 60, await room(page, side, start));
			expect(distance, 'the drag can pass a quarter of the sheet').toBeGreaterThan(
				size(side, rest) / 4 + 10
			);
			await page.mouse.move(start.x, start.y);
			await page.mouse.down();
			await mouseThrough(page, line(start, toward(side, start, distance), 30));
			const moved = along(side, await visibleBox(dialog), rest);
			expect(moved, 'the sheet follows the pointer').toBeGreaterThan(distance - 16);
			expect(moved).toBeLessThanOrEqual(distance + 1);
			await page.mouse.up();
			await expect(dialog).toHaveCount(0);
			await expect(button(page, capital(side))).toBeFocused();
		});
	}

	for (const side of ['right', 'bottom'] as const) {
		test(
			`a short slow drag of the ${side} sheet springs back without a jump`,
			{ tag: '@motion' },
			async ({ page }) => {
				const { dialog, rest } = await openSheet(page, side);
				const start = await grabPoint(dialog, side, rest);
				const distance = Math.round(size(side, rest) / 8) + 10;
				await page.mouse.move(start.x, start.y);
				await page.mouse.down();
				const steps = line(start, toward(side, start, distance), 20);
				let previous = 0;
				for (const p of steps) {
					await mouseThrough(page, [p]);
					const moved = along(side, await visibleBox(dialog), rest);
					const pointer = Math.abs(p.x - start.x) + Math.abs(p.y - start.y);
					expect(moved, 'never ahead of the pointer').toBeLessThanOrEqual(pointer + 1);
					expect(moved - previous, 'no jump while dragging').toBeLessThanOrEqual(
						distance / steps.length + 16
					);
					previous = moved;
				}
				expect(previous, 'the sheet follows the pointer').toBeGreaterThan(distance - 16);

				const path = track(dialog, 40);
				await page.mouse.up();
				const offsets = (await path).map((box) => (box ? along(side, box, rest) : NaN));
				for (let i = 1; i < offsets.length; i++)
					expect(
						Math.abs(offsets[i] - offsets[i - 1]),
						`frame ${i} after release: ${offsets.join(', ')}`
					).toBeLessThan(previous * 0.6);
				for (const [i, moved] of offsets.entries())
					expect(moved, `frame ${i} after release does not pass rest`).toBeGreaterThanOrEqual(-0.5);
				await backAtRest(dialog, rest);
				await expect(dialog).toHaveAttribute('data-state', 'open');
			}
		);
	}

	test(
		'each sheet slides in from its edge, and out through it',
		{ tag: '@motion' },
		async ({ page }) => {
			// The timing the `duration` and `easing` props set. Headless WebKit can draw no frames for a
			// few hundred milliseconds after a click, longer than a sheet takes by default.
			await page.addStyleTag({
				content:
					'.palta-dialog-content[data-side] { --palta-dialog-duration: 600ms; --palta-dialog-easing: linear; }'
			});
			for (const side of ['top', 'right', 'bottom', 'left'] as const) {
				await button(page, capital(side)).focus();
				const opening = (await film(page, 'Navigation', [{ press: capital(side) }])).looks.filter(
					(look) => look.shown
				);
				const rest = opening.at(-1)!.box;
				const full = size(side, rest);
				const vertical = side === 'top' || side === 'bottom';
				const offsets = opening.map((look) => along(side, look.box, rest));
				expect(offsets[0], `${side}: the first frame is near the edge`).toBeGreaterThan(full * 0.6);
				expectHeading(offsets, -1, 0.5, `${side} opening`);
				expect(
					offsets.filter((o) => o > 1 && o < full - 1).length,
					`${side}: frames between`
				).toBeGreaterThan(2);
				for (const look of opening)
					expect(vertical ? look.box.x : look.box.y, `${side}: across the axis`).toBeCloseTo(
						vertical ? rest.x : rest.y,
						0
					);

				const closing = (await film(page, 'Navigation', [{ press: 'Close' }])).looks.filter(
					(look) => look.shown
				);
				const out = closing.map((look) => along(side, look.box, rest));
				expectHeading(out, 1, 0.5, `${side} closing`);
				expect(Math.max(...out), `${side}: it leaves at the edge`).toBeGreaterThan(full * 0.9);
				await expect(page.getByRole('dialog')).toHaveCount(0);
				await expect(button(page, capital(side))).toBeFocused();
			}
		}
	);

	test(
		'a sheet closed while it opens, or opened while it closes, turns around from where it is',
		{ tag: '@motion' },
		async ({ page }) => {
			const { dialog, rest } = await openSheet(page, 'right');
			await retime(dialog, 600, 'linear');
			const { looks, cuedAt } = await film(page, 'Navigation', [
				{ press: 'Close' },
				{ press: 'Right', when: { key: 'x', above: rest.x + rest.width * 0.5 } },
				{ press: 'Close', when: { key: 'x', below: rest.x + rest.width * 0.25 } }
			]);
			expect(cuedAt, 'both turns happened').toHaveLength(3);
			const [, reopening, closing] = cuedAt;
			expect(looks[reopening].t, 'the close runs at the set timing').toBeGreaterThan(150);
			const shown = looks.filter((look) => look.shown);
			expect(shown.length).toBe(looks.findIndex((look) => !look.shown));
			const x = (look: Look) => look.box.x - rest.x;
			expectHeading(looks.slice(0, reopening).map(x), 1, 0.5, 'closing');
			expectHeading(looks.slice(reopening - 1, closing).map(x), -1, 0.5, 'opening again');
			expectHeading(shown.slice(closing - 1).map(x), 1, 0.5, 'closing again');
			expectNoJump(looks, x, rest.width, 600);
			await expect(dialog).toHaveCount(0);
			await expect(button(page, 'Right')).toBeFocused();
		}
	);

	test('a press on the backdrop beside the right sheet closes it and returns focus', async ({
		page
	}) => {
		const { dialog, rest } = await openSheet(page, 'right');
		await page.mouse.click(rest.x / 2, rest.y + rest.height / 2);
		await expect(dialog).toHaveCount(0);
		await expect(button(page, 'Right')).toBeFocused();
	});

	test(
		'a fast swipe closes the right sheet going on at the release speed, with no slowdown first',
		{ tag: '@motion' },
		async ({ page }) => {
			const { dialog, rest } = await openSheet(page, 'right');
			// A slow exit shows a slowdown that a quick one hides.
			await retime(dialog, 600);
			const start = await grabPoint(dialog, 'right', rest);
			const frames = await record(
				dialog,
				spot,
				() => new Drag(dialog).run(start, line(start, toward('right', start, 168), 7)),
				900
			);
			expectThrown(frames, (s) => s.x - rest.x, rest.width);
			await expect(dialog).toHaveCount(0);
			await expect(button(page, 'Right')).toBeFocused();
		}
	);

	test(
		'a slow swipe of the right sheet past a quarter, held before the release, closes it from where it is',
		{ tag: '@motion' },
		async ({ page }) => {
			const { dialog, rest } = await openSheet(page, 'right');
			// Long enough to see frames between the release and the edge on a loaded machine.
			await retime(dialog, 600);
			const start = await grabPoint(dialog, 'right', rest);
			const points = line(start, toward('right', start, rest.width / 4 + 40), 30);
			const frames = await record(
				dialog,
				spot,
				() => new Drag(dialog).run(start, points, { rest: 150 }),
				600
			);
			const open = frames.findLastIndex((f) => f.value.state === 'open');
			const released = frames[open].value.x - rest.x;
			expect(released, 'released past a quarter').toBeGreaterThan(rest.width / 4);
			const exit = frames
				.slice(open)
				.filter((f) => f.value.connected)
				.map((f) => f.value.x - rest.x);
			expectHeading(exit, 1, 0.5, 'the exit');
			expect(
				exit.filter((o) => o > released + 1 && o < rest.width - 1).length,
				'frames between the release and the edge'
			).toBeGreaterThan(1);
			await expect(dialog).toHaveCount(0);
			await expect(button(page, 'Right')).toBeFocused();
		}
	);

	test(
		'a short swipe pulled back fast toward rest settles there without passing it',
		{ tag: '@motion' },
		async ({ page }) => {
			const { dialog, rest } = await openSheet(page, 'right');
			const start = await grabPoint(dialog, 'right', rest);
			const out = toward('right', start, rest.width / 4);
			const points = [...line(start, out, 16), toward('right', start, 20)];
			const frames = await record(dialog, spot, () => new Drag(dialog).run(start, points), 600);
			const offsets = frames.map((f) => f.value.x - rest.x);
			expect(Math.max(...offsets), 'the sheet followed the pointer').toBeGreaterThan(
				rest.width / 4 - 16
			);
			for (const [i, moved] of offsets.entries())
				expect(moved, `frame ${i} does not pass rest`).toBeGreaterThanOrEqual(-0.5);
			await backAtRest(dialog, rest);
			await expect(dialog).toHaveAttribute('data-state', 'open');
		}
	);

	test('a quick flick of the right sheet toward its edge closes it', async ({ page }) => {
		const { dialog, rest } = await openSheet(page, 'right');
		const start = await grabPoint(dialog, 'right', rest);
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		await mouseThrough(page, line(start, toward('right', start, rest.width / 8 + 12), 3), 0);
		await page.mouse.up();
		await expect(dialog).toHaveCount(0);
	});

	test('dragged away from its edge, the right sheet gives a few pixels at most', async ({
		page
	}) => {
		const { dialog, rest } = await openSheet(page, 'right');
		const start = await grabPoint(dialog, 'right', rest);
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		await mouseThrough(page, line(start, { x: start.x - 150, y: start.y }, 20));
		const box = await visibleBox(dialog);
		expect(box.x).toBeGreaterThanOrEqual(rest.x - 12);
		expect(box.x).toBeLessThanOrEqual(rest.x + 0.5);
		await page.mouse.up();
		await expect.poll(async () => (await visibleBox(dialog)).x).toBeCloseTo(rest.x, 0);
		await expect(dialog).toHaveAttribute('data-state', 'open');
	});

	test('a drag that starts on a link, on text, or across the axis leaves the sheet in place', async ({
		page
	}) => {
		const { dialog, rest } = await openSheet(page, 'right');
		const link = center(await visibleBox(dialog.getByRole('link', { name: 'Snapshots' })));
		const title = await visibleBox(dialog.getByRole('heading', { name: 'Navigation' }));
		const empty = await grabPoint(dialog, 'right', rest);
		const cases: [string, Point, Point][] = [
			['link', link, { x: link.x + 150, y: link.y }],
			[
				'text',
				{ x: title.x + 3, y: title.y + title.height / 2 },
				{ x: title.x + 153, y: title.y + 30 }
			],
			['across', empty, { x: empty.x + 10, y: empty.y - 200 }]
		];
		for (const [what, from, to] of cases) {
			await page.mouse.move(from.x, from.y);
			await page.mouse.down();
			await mouseThrough(page, line(from, to, 20));
			expect((await visibleBox(dialog)).x, what).toBeCloseTo(rest.x, 0);
			await page.mouse.up();
			await expect(dialog, what).toHaveAttribute('data-state', 'open');
			expect((await visibleBox(dialog)).x, what).toBeCloseTo(rest.x, 0);
			if (what === 'text')
				expect(await page.evaluate(() => getSelection()?.toString() ?? '')).toContain('Navi');
		}
	});

	test('a centered dialog does not move with a drag', async ({ page }) => {
		const dialog = await openDialog(page, 'Group settings');
		await waitForStillPage(page);
		const rest = await visibleBox(dialog);
		const start = { x: rest.x + rest.width / 2, y: rest.y + rest.height - 6 };
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		await mouseThrough(page, line(start, { x: start.x, y: start.y + 200 }, 20));
		expect(await visibleBox(dialog)).toEqual(rest);
		await page.mouse.up();
		await frames(page, 3);
		await expect(dialog).toHaveAttribute('data-state', 'open');
	});

	test(
		'under reduced motion a drag still moves the sheet, and the release ends at once',
		{ tag: '@motion' },
		async ({ page }) => {
			await page.emulateMedia({ reducedMotion: 'reduce' });
			const { dialog, rest } = await openSheet(page, 'right');
			const start = await grabPoint(dialog, 'right', rest);
			const vp = await viewport(page);

			// A short drag goes back in one step.
			await page.mouse.move(start.x, start.y);
			await page.mouse.down();
			await mouseThrough(page, line(start, toward('right', start, 50), 15));
			const dragged = (await visibleBox(dialog)).x;
			expect(dragged - rest.x, 'the sheet follows the pointer').toBeGreaterThan(50 - 16);
			let path = track(dialog, 12);
			await page.mouse.up();
			for (const box of await path)
				expect([dragged, rest.x].some((x) => Math.abs((box?.x ?? NaN) - x) < 0.5)).toBe(true);
			expect((await visibleBox(dialog)).x).toBeCloseTo(rest.x, 0);

			// A long one closes it in one step.
			await page.mouse.move(start.x, start.y);
			await page.mouse.down();
			await mouseThrough(page, line(start, toward('right', start, 160), 30));
			const far = (await visibleBox(dialog)).x;
			path = track(dialog, 12);
			await page.mouse.up();
			for (const box of await path)
				if (box && Math.abs(box.x - far) >= 0.5)
					expect(box.x, 'no frame between the drag and the edge').toBeGreaterThanOrEqual(
						vp.width - 0.5
					);
			await expect(dialog).toHaveCount(0);
			await expect(button(page, 'Right')).toBeFocused();
		}
	);

	test.describe('on a touch screen', { tag: '@touch' }, () => {
		async function openDetails(page: Page) {
			await button(page, 'Deploy details').tap();
			const dialog = page.getByRole('dialog', { name: 'Deploy 4.18.2' });
			await expect(dialog).toBeVisible();
			await waitForStillPage(page);
			return { dialog, rest: await visibleBox(dialog) };
		}

		/** The file list's scroll container in the bottom sheet. */
		async function fileList(dialog: Locator) {
			const list = dialog.getByRole('tabpanel', { name: 'Files' });
			await expect(list).toBeVisible();
			const index = await list.evaluate((el) => {
				const all = [el, ...el.querySelectorAll('*')];
				return all.findIndex((n) => n.scrollHeight > n.clientHeight + 20);
			});
			expect(index, 'the file list is long enough to scroll').toBeGreaterThanOrEqual(0);
			return index === 0 ? list : list.locator('*').nth(index - 1);
		}

		test('a swipe down on the grab bar past a quarter closes the sheet', async ({ page }) => {
			const { dialog, rest } = await openDetails(page);
			const finger = await Finger.on(page);
			const start = center(await visibleBox(dialog.locator('[data-slot="dialog-handle"]')));
			const end = { x: start.x, y: start.y + rest.height / 4 + 60 };
			await finger.down(start);
			await finger.through(line(start, end, 30));
			expect((await visibleBox(dialog)).y - rest.y, 'the sheet follows the finger').toBeGreaterThan(
				end.y - start.y - 16
			);
			await finger.up();
			await expect(dialog).toHaveCount(0);
			await expect(button(page, 'Deploy details')).toBeFocused();
		});

		test(
			'a fast swipe down closes the sheet going on at the release speed, with no slowdown first',
			{ tag: '@motion' },
			async ({ page }) => {
				const { dialog, rest } = await openDetails(page);
				await retime(dialog, 600);
				const finger = await Finger.on(page);
				const start = center(await visibleBox(dialog.locator('[data-slot="dialog-handle"]')));
				const frames = await record(
					dialog,
					spot,
					async () => {
						await finger.down(start);
						await finger.through(line(start, { x: start.x, y: start.y + 288 }, 8));
						await finger.up();
					},
					900
				);
				expectThrown(frames, (s) => s.y - rest.y, rest.height);
				await expect(dialog).toHaveCount(0);
			}
		);

		test('a short swipe springs back and the sheet stays open', async ({ page }) => {
			const { dialog, rest } = await openDetails(page);
			const finger = await Finger.on(page);
			const start = center(await visibleBox(dialog.locator('[data-slot="dialog-handle"]')));
			await finger.drag(start, { x: start.x, y: start.y + 50 }, { steps: 25 });
			await backAtRest(dialog, rest);
			await expect(dialog).toHaveAttribute('data-state', 'open');
		});

		test('a swipe right on the right sheet closes it', async ({ page }) => {
			await button(page, 'Right').tap();
			const dialog = page.getByRole('dialog', { name: 'Navigation' });
			await expect(dialog).toBeVisible();
			await waitForStillPage(page);
			const rest = await visibleBox(dialog);
			const start = { x: rest.x + rest.width / 2, y: rest.y + rest.height - 40 };
			const finger = await Finger.on(page);
			const vp = await viewport(page);
			await finger.drag(
				start,
				{ x: Math.min(start.x + rest.width / 4 + 60, vp.width - 2), y: start.y },
				{ steps: 30 }
			);
			await expect(dialog).toHaveCount(0);
		});

		test('a swipe inside the file list scrolls the list and leaves the sheet in place', async ({
			page
		}) => {
			const { dialog, rest } = await openDetails(page);
			const list = await fileList(dialog);
			const box = await visibleBox(list);
			const finger = await Finger.on(page);
			const mid = center(box);

			await finger.drag({ x: mid.x, y: mid.y + 80 }, { x: mid.x, y: mid.y - 80 }, { steps: 20 });
			await expect.poll(() => scrollTop(list)).toBeGreaterThan(40);
			const scrolled = await scrollTop(list);
			await backAtRest(dialog, rest);

			// Down while the list is not at its top scrolls the list back, not the sheet.
			await finger.down({ x: mid.x, y: mid.y - 40 });
			await finger.through(line({ x: mid.x, y: mid.y - 40 }, { x: mid.x, y: mid.y }, 10));
			expect((await visibleBox(dialog)).y).toBeCloseTo(rest.y, 0);
			await finger.up();
			await expect.poll(() => scrollTop(list)).toBeLessThan(scrolled);
			await backAtRest(dialog, rest);
			await expect(dialog).toHaveAttribute('data-state', 'open');
		});

		test('with the list at its top, a swipe down inside it moves and closes the sheet', async ({
			page
		}) => {
			const { dialog, rest } = await openDetails(page);
			const list = await fileList(dialog);
			expect(await scrollTop(list)).toBe(0);
			const box = await visibleBox(list);
			const start = { x: box.x + box.width / 2, y: box.y + 20 };
			const finger = await Finger.on(page);
			await finger.down(start);
			await finger.through(line(start, { x: start.x, y: start.y + rest.height / 4 + 60 }, 30));
			expect((await visibleBox(dialog)).y - rest.y).toBeGreaterThan(rest.height / 4);
			await finger.up();
			await expect(dialog).toHaveCount(0);
		});
	});
});
