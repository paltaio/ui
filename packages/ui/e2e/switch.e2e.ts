import { expect, test, type Locator, type Page } from '@playwright/test';
import { waitForAnimations } from './animation.js';
import { expectFieldRing } from './controls.js';
import { openForced, still } from './forced-colors.js';
import { example, open } from './gallery.js';
import { box, center, line, rect } from './geometry.js';
import { click, record, type Frame } from './motion.js';
import { brightnessAlong, colorAt, reach } from './paint.js';
import { Finger, hitAt, mouseThrough } from './pointer.js';

const control = (page: Page, name: string) => page.getByRole('switch', { name, exact: true });
const label = (page: Page, text: string) =>
	page.locator('[data-slot="field-label"]', { hasText: new RegExp(`^${text}$`) });
/** The `<span>` around the track; its `::after` is the thumb. */
const frame = (input: Locator) => input.locator('xpath=..');

interface Thumb {
	start: number;
	end: number;
	top: number;
	height: number;
}

/** The thumb's box relative to the track, read from the styles of the `::after`. */
const thumb = (input: Locator): Promise<Thumb> =>
	input.evaluate((el) => {
		const s = getComputedStyle(el.parentElement!, '::after');
		const start = parseFloat(s.left);
		return {
			start,
			end: start + parseFloat(s.width),
			top: parseFloat(s.top),
			height: parseFloat(s.height)
		};
	});

const round = (t: Thumb) => ({
	start: Math.round(t.start * 10) / 10,
	width: Math.round((t.end - t.start) * 10) / 10
});

type Sample = Frame<{ start: number; end: number }>;

/** Reads the thumb on every animation frame while `act` runs, and for `ms` after it. */
const sample = (input: Locator, act: () => Promise<unknown>, ms: number): Promise<Sample[]> =>
	record(
		input,
		(el) => {
			const s = getComputedStyle(el.parentElement!, '::after');
			const start = parseFloat(s.left);
			return { start, end: start + parseFloat(s.width) };
		},
		act,
		ms
	);

/** The largest move of either edge in one 60 Hz frame. */
const fastest = (samples: Sample[]) => {
	let max = 0;
	for (let i = 1; i < samples.length; i++) {
		const [a, b] = [samples[i - 1], samples[i]];
		const frames = Math.max((b.t - a.t) / (1000 / 60), 1);
		const moved = Math.max(
			Math.abs(b.value.start - a.value.start),
			Math.abs(b.value.end - a.value.end)
		);
		max = Math.max(max, moved / frames);
	}
	return max;
};

/** The thumb one frame after now. */
const nextFrame = (input: Locator) =>
	input.evaluate(
		(el) =>
			new Promise<number>((resolve) =>
				requestAnimationFrame(() =>
					resolve(parseFloat(getComputedStyle(el.parentElement!, '::after').left))
				)
			)
	);

test.beforeEach(async ({ page }) => {
	await open(page, '/switch');
});

test.describe('toggling', () => {
	test('Space stretches the thumb while held and toggles on release', async ({ page }) => {
		const egress = control(page, 'Outbound network access');
		await egress.focus();
		await page.keyboard.down('Space');
		await expect(frame(egress)).toHaveAttribute('data-pressed');
		await expect.poll(async () => round(await thumb(egress))).toEqual({ start: 3, width: 15 });
		await expect(egress).not.toBeChecked();
		await page.keyboard.up('Space');
		await expect(egress).toBeChecked();
		await expect(frame(egress)).not.toHaveAttribute('data-pressed');
		await expect.poll(async () => round(await thumb(egress))).toEqual({ start: 17, width: 12 });
	});

	test('focus from the keyboard draws the field ring around the track', async ({ page }) => {
		await control(page, 'Automatic updates').focus();
		await page.keyboard.press('Tab');
		await expect(control(page, 'Outbound network access')).toBeFocused();
		await expectFieldRing(page, control(page, 'Outbound network access'), 'focus');
	});
});

test.describe('thumb', () => {
	test('the thumb settles inside the track on the side of the state', async ({ page }) => {
		const cases = [
			['Medium', 32, 18, 3],
			['Small', 26, 14, 2],
			['Rounded, off', 32, 18, 3]
		] as const;
		for (const [name, width, height, inset] of cases) {
			const input = control(page, name);
			const track = await box(input);
			expect([track.width, track.height], `${name}: track`).toEqual([width, height]);
			const on = await input.isChecked();
			const t = await thumb(input);
			const size = height - 2 * inset;
			expect(t.top, `${name}: top`).toBeCloseTo(inset, 1);
			expect(t.height, `${name}: height`).toBeCloseTo(size, 1);
			expect(t.end - t.start, `${name}: width`).toBeCloseTo(size, 1);
			expect(t.start, `${name}: side`).toBeCloseTo(on ? width - inset - size : inset, 1);
		}
	});

	test('toggling moves neither the switch nor its label and description', async ({ page }) => {
		const input = control(page, 'Outbound network access');
		const parts = () =>
			Promise.all([
				box(input),
				box(label(page, 'Outbound network access')),
				box(page.getByText('Jobs can reach addresses outside the private network.'))
			]);
		const rest = await parts();
		await input.click();
		await waitForAnimations(frame(input));
		expect(await parts()).toEqual(rest);
	});

	test.describe('at 3x', () => {
		test.use({ deviceScaleFactor: 3 });

		test('off and on, the thumb paints nothing above its box', async ({ page }) => {
			const input = control(page, 'Rounded, off');
			await input.scrollIntoViewIfNeeded();
			/**
			 * Device pixels painted above the thumb, read against the empty end of the track. The top is
			 * the side its drop shadows do not reach.
			 */
			const above = async () => {
				await page.mouse.move(0, 0);
				await waitForAnimations(frame(input));
				const track = await rect(frame(input));
				const t = await thumb(input);
				const empty = (await input.isChecked()) ? track.x + 5 : track.x + track.width - 5;
				const { top, scale } = await reach(
					page,
					{ x: track.x + t.start, y: track.y + t.top, width: t.end - t.start, height: t.height },
					{ margin: 2, lighter: false, ground: { x: empty, y: center(track).y } }
				);
				return top * scale;
			};
			expect(await above(), 'off').toBeLessThan(1);
			await input.click();
			await expect(input).toBeChecked();
			expect(await above(), 'on').toBeLessThan(1);
		});

		test('a thumb that is on is no darker at its sides than in its middle', async ({ page }) => {
			const input = control(page, 'Rounded');
			await expect(input).toBeChecked();
			await input.scrollIntoViewIfNeeded();
			await page.mouse.move(0, 0);
			await waitForAnimations(frame(input));
			const track = await rect(frame(input));
			const t = await thumb(input);
			const y = track.y + t.top + t.height / 2;
			const from = { x: track.x + t.start, y };
			const { values, scale } = await brightnessAlong(page, from, { x: track.x + t.end, y });
			// The row starts on the device pixel the thumb starts in. The outermost pixel on each side
			// blends the thumb into the track.
			const offset = (from.x - Math.floor(from.x)) * scale;
			const inside = values.slice(
				Math.ceil(offset) + 1,
				Math.floor(offset + (t.end - t.start) * scale) - 1
			);
			const middle = inside[Math.floor(inside.length / 2)];
			expect(
				Math.min(...inside),
				`brightness across the thumb: ${inside.map(Math.round).join(' ')}`
			).toBeGreaterThanOrEqual(middle - 6);
		});
	});

	test('in forced colors a switch that is on looks different from when it is off, and a disabled thumb looks the same on and off', async ({
		page
	}) => {
		await openForced(page, '/switch');
		const input = control(page, 'Rounded, off');
		await input.scrollIntoViewIfNeeded();
		const off = await still(frame(input));

		await input.click();
		await expect(input).toBeChecked();
		expect((await still(frame(input))).equals(off), 'on and off are the same pixels').toBe(false);

		// A disabled thumb is GrayText, on or off.
		const thumbColor = async (name: string) => {
			const disabled = control(page, name);
			await disabled.scrollIntoViewIfNeeded();
			await page.mouse.move(0, 0);
			await waitForAnimations(frame(disabled));
			const track = await rect(frame(disabled));
			const t = await thumb(disabled);
			return colorAt(page, {
				x: track.x + (t.start + t.end) / 2,
				y: track.y + t.top + t.height / 2
			});
		};
		expect(await thumbColor('Audit log'), 'a disabled switch that is on').toEqual(
			await thumbColor('Public link')
		);
	});
});

test.describe('press and drag', () => {
	test('a small switch stretches 2px', async ({ page }) => {
		const input = control(page, 'Small');
		await input.scrollIntoViewIfNeeded();
		const at = center(await box(input));
		await page.mouse.move(at.x, at.y);
		await page.mouse.down();
		await expect.poll(async () => round(await thumb(input))).toEqual({ start: 12, width: 12 });
		await page.mouse.up();
		await expect(input).not.toBeChecked();
	});
});

test.describe('right to left', () => {
	/** Presses the middle of the thumb, drags it to the other end of the track and releases. */
	const dragAcross = async (page: Page, input: Locator) => {
		const track = await box(input);
		const { start, end } = await thumb(input);
		const y = track.y + track.height / 2;
		const from = { x: track.x + (start + end) / 2, y };
		const to = { x: start < track.width / 2 ? track.x + track.width - 2 : track.x + 2, y };
		await page.mouse.move(from.x, from.y);
		await page.mouse.down();
		await mouseThrough(page, line(from, to, 6), 0);
		await page.mouse.up();
	};

	test('with dir="rtl" on an ancestor, the thumb starts on the right and a drag to the left turns it on', async ({
		page
	}) => {
		await example(page, 'Settings').evaluate((el) => el.setAttribute('dir', 'rtl'));
		const input = control(page, 'Outbound network access');
		await expect(input).not.toBeChecked();
		expect(round(await thumb(input))).toEqual({ start: 17, width: 12 });
		await dragAcross(page, input);
		await expect(input).toBeChecked();
		await expect.poll(async () => round(await thumb(input))).toEqual({ start: 3, width: 12 });
	});

	test('with direction: rtl set only in CSS, dragging the thumb to the far end turns it on', async ({
		page
	}) => {
		await example(page, 'Settings').evaluate((el) => (el.style.direction = 'rtl'));
		const input = control(page, 'Outbound network access');
		await expect(input).not.toBeChecked();
		await dragAcross(page, input);
		await expect(input).toBeChecked();
	});
});

test.describe('motion', () => {
	test('the thumb springs across without jumping', { tag: '@motion' }, async ({ page }) => {
		const input = control(page, 'Spring');
		const toggle = example(page, 'Motion').getByRole('button', { name: 'Toggle', exact: true });
		const frames = await sample(input, () => click(toggle), 700);
		expect(fastest(frames), 'px per frame').toBeLessThanOrEqual(4);
		expect(frames.at(-1)!.value.start).toBeCloseTo(17, 1);
		const widths = frames.map((f) => f.value.end - f.value.start);
		expect(Math.max(...widths), 'it stretches on the way').toBeGreaterThan(12.5);
	});

	test(
		'inside a reduced-motion subtree the thumb moves at once',
		{ tag: '@motion' },
		async ({ page }) => {
			const reduced = control(page, 'Reduced motion');
			await example(page, 'Motion').getByRole('button', { name: 'Toggle', exact: true }).click();
			expect(await nextFrame(reduced)).toBeCloseTo(17, 1);
		}
	);

	test.describe('reduced motion', () => {
		test.use({ reducedMotion: 'reduce' });

		test(
			'the thumb moves at once, and a press does not stretch it',
			{ tag: '@motion' },
			async ({ page }) => {
				const spring = control(page, 'Spring');
				await example(page, 'Motion').getByRole('button', { name: 'Toggle', exact: true }).click();
				expect(await nextFrame(spring)).toBeCloseTo(17, 1);

				const input = control(page, 'Outbound network access');
				await input.scrollIntoViewIfNeeded();
				const at = center(await box(input));
				await page.mouse.move(at.x, at.y);
				await page.mouse.down();
				await nextFrame(input);
				expect(round(await thumb(input))).toEqual({ start: 3, width: 12 });
				await page.mouse.up();
				await expect(input).toBeChecked();
				expect(await nextFrame(input)).toBeCloseTo(17, 1);
			}
		);
	});
});

test.describe('touch', () => {
	test(
		'in a Field, a tap 2px above a track toggles it, and 4px above is outside it',
		{ tag: '@touch' },
		async ({ page }) => {
			const medium = example(page, 'Sizes').getByRole('switch', { name: 'Medium', exact: true });
			await expect(medium).toBeChecked();
			await medium.scrollIntoViewIfNeeded();
			const b = await rect(medium);
			const x = b.x + b.width / 2;

			expect(await hitAt(medium, { x, y: b.y - 4 }), '4px above').toBe(false);
			expect(await hitAt(medium, { x, y: b.y - 2 }), '2px above').toBe(true);
			await page.touchscreen.tap(x, b.y - 2);
			await expect(medium).not.toBeChecked();
		}
	);

	test('tapping the track or its label toggles it', { tag: '@touch' }, async ({ page }) => {
		const input = control(page, 'Pause idle sessions');
		await input.tap();
		await expect(input).not.toBeChecked();
		await label(page, 'Pause idle sessions').tap();
		await expect(input).toBeChecked();
		await expect.poll(async () => round(await thumb(input))).toEqual({ start: 17, width: 12 });
	});

	test(
		'a horizontal touch drag toggles once; a vertical one scrolls the page',
		{ tag: '@touch' },
		async ({ page }) => {
			const input = control(page, 'Outbound network access');
			await input.scrollIntoViewIfNeeded();
			const finger = await Finger.on(page);

			let track = await box(input);
			let y = track.y + track.height / 2;
			await finger.down({ x: track.x + 9, y });
			for (let x = track.x + 12; x <= track.x + 27; x += 3) await finger.through([{ x, y }], 0);
			await finger.up();
			await expect(input).toBeChecked();
			await expect.poll(async () => round(await thumb(input))).toEqual({ start: 17, width: 12 });
			await expect(input).toBeChecked();

			track = await box(input);
			y = track.y + track.height / 2;
			await finger.down({ x: track.x + 9, y });
			for (let dy = 10; dy <= 120; dy += 10) {
				await finger.through([{ x: track.x + 9, y: y - dy }], 0);
			}
			await finger.up();
			await expect
				.poll(async () => (await box(input)).y, 'the page scrolled')
				.not.toBeCloseTo(track.y, 0);
			await expect(input).toBeChecked();
			await expect.poll(async () => round(await thumb(input))).toEqual({ start: 17, width: 12 });
		}
	);

	test(
		'a short touch drag across the middle toggles it once',
		{ tag: '@touch' },
		async ({ page }) => {
			const input = control(page, 'Outbound network access');
			await input.scrollIntoViewIfNeeded();
			const finger = await Finger.on(page);
			const track = await box(input);
			const y = track.y + track.height / 2;
			await finger.down({ x: track.x + 9, y });
			for (let x = track.x + 11; x <= track.x + 17; x += 2) await finger.through([{ x, y }], 0);
			await finger.up();
			await expect.poll(async () => round(await thumb(input))).toEqual({ start: 17, width: 12 });
			await expect(input).toBeChecked();
		}
	);

	test(
		'after a touch drag that the system cancels, a tap toggles it',
		{ tag: '@touch' },
		async ({ page }) => {
			const input = control(page, 'Outbound network access');
			await input.scrollIntoViewIfNeeded();
			const finger = await Finger.on(page);
			const track = await box(input);
			const y = track.y + track.height / 2;
			await finger.down({ x: track.x + 9, y });
			for (let x = track.x + 12; x <= track.x + 18; x += 3) await finger.through([{ x, y }], 0);
			await finger.cancel();
			await expect(input).not.toBeChecked();
			await input.tap();
			await expect(input).toBeChecked();
		}
	);

	test(
		'after a touch drag across, a tap on the label toggles it back',
		{ tag: '@touch' },
		async ({ page }) => {
			const input = control(page, 'Outbound network access');
			await input.scrollIntoViewIfNeeded();
			const finger = await Finger.on(page);
			const track = await box(input);
			const y = track.y + track.height / 2;
			await finger.down({ x: track.x + 9, y });
			for (let x = track.x + 12; x <= track.x + 27; x += 3) await finger.through([{ x, y }], 0);
			await finger.up();
			await expect(input).toBeChecked();
			await label(page, 'Outbound network access').tap();
			await expect(input).not.toBeChecked();
		}
	);
});
