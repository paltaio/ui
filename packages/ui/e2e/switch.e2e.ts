import { expect, test, type Locator, type Page } from '@playwright/test';
import { waitForAnimations } from './animation.js';
import { expectFieldRing } from './controls.js';
import { example, open } from './gallery.js';
import { box, center } from './geometry.js';
import { click, record, type Frame } from './motion.js';
import { Finger } from './pointer.js';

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
	test('a click on the track or its label toggles it', async ({ page }) => {
		const updates = control(page, 'Automatic updates');
		const status = example(page, 'Settings').getByRole('status');
		await expect(updates).toBeChecked();
		await expect(updates).toHaveAttribute('aria-checked', 'true');
		await expect(status).toHaveText('2 of 4 on');
		await updates.click();
		await expect(updates).not.toBeChecked();
		await expect(updates).toHaveAttribute('aria-checked', 'false');
		await expect(status).toHaveText('1 of 4 on');
		await label(page, 'Automatic updates').click();
		await expect(updates).toBeChecked();
		await expect(status).toHaveText('2 of 4 on');
	});

	test('the description is read with the switch', async ({ page }) => {
		await expect(control(page, 'Outbound network access')).toHaveAccessibleDescription(
			'Jobs can reach addresses outside the private network.'
		);
	});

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

	test('disabled switches do not toggle', async ({ page }) => {
		for (const [name, on] of [
			['Audit log', true],
			['Public link', false]
		] as const) {
			const input = control(page, name);
			await expect(input).toBeDisabled();
			await input.click({ force: true });
			await label(page, name).click({ force: true });
			expect(await input.isChecked(), name).toBe(on);
		}
	});

	test('focus from the keyboard draws the field ring around the track', async ({ page }) => {
		await control(page, 'Automatic updates').focus();
		await page.keyboard.press('Tab');
		await expect(control(page, 'Outbound network access')).toBeFocused();
		await expectFieldRing(page, control(page, 'Outbound network access'), 'accent');
	});
});

test.describe('thumb', () => {
	test('the thumb settles inside the track on the side of the state', async ({ page }) => {
		const cases = [
			['Medium', 32, 18, 3],
			['Small', 26, 14, 2],
			['Rounded, off', 32, 18, 3],
			['Pill, small', 26, 14, 2]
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

	test('toggling moves the thumb to the other end', async ({ page }) => {
		const input = control(page, 'Medium');
		await input.click();
		await expect(input).not.toBeChecked();
		await expect.poll(async () => round(await thumb(input))).toEqual({ start: 3, width: 12 });
		await input.click();
		await expect.poll(async () => round(await thumb(input))).toEqual({ start: 17, width: 12 });
	});

	test('rounded corners nest inside the track, and a pill has a round thumb', async ({ page }) => {
		const corners = (input: Locator) =>
			input.evaluate((el) => ({
				track: parseFloat(getComputedStyle(el).borderTopLeftRadius),
				thumb: parseFloat(getComputedStyle(el.parentElement!, '::after').borderTopLeftRadius)
			}));
		const rounded = await corners(control(page, 'Rounded'));
		expect(rounded.thumb, 'concentric').toBeCloseTo(Math.max(rounded.track - 3, 0), 1);
		expect(rounded.track).toBeLessThan(9);
		const pill = await corners(control(page, 'Pill'));
		expect(pill.track, 'pill track').toBeGreaterThanOrEqual(9);
		expect(pill.thumb, 'round thumb').toBeGreaterThanOrEqual(6);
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
});

test.describe('press and drag', () => {
	test('pressing stretches the thumb 3px toward the other side, and releasing toggles', async ({
		page
	}) => {
		const input = control(page, 'Outbound network access');
		const at = center(await box(input));
		await page.mouse.move(at.x, at.y);
		await page.mouse.down();
		await expect(frame(input)).toHaveAttribute('data-pressed');
		await expect.poll(async () => round(await thumb(input))).toEqual({ start: 3, width: 15 });
		await expect(input).not.toBeChecked();
		await page.mouse.up();
		await expect(input).toBeChecked();
		await expect.poll(async () => round(await thumb(input))).toEqual({ start: 17, width: 12 });

		await page.mouse.down();
		await expect
			.poll(async () => round(await thumb(input)), 'toward the start')
			.toEqual({
				start: 14,
				width: 15
			});
		await page.mouse.up();
		await expect(input).not.toBeChecked();
	});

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

	test('a press that ends away from the switch without a drag puts the thumb back', async ({
		page
	}) => {
		const input = control(page, 'Outbound network access');
		const at = center(await box(input));
		await page.mouse.move(at.x, at.y);
		await page.mouse.down();
		await expect.poll(async () => round(await thumb(input))).toEqual({ start: 3, width: 15 });
		await page.mouse.move(at.x, at.y - 120, { steps: 6 });
		await page.mouse.up();
		await expect(frame(input)).not.toHaveAttribute('data-pressed');
		await expect.poll(async () => round(await thumb(input))).toEqual({ start: 3, width: 12 });
		await expect(input).not.toBeChecked();
	});

	test('dragging the thumb past the middle takes that side, and the release does not toggle again', async ({
		page
	}) => {
		const input = control(page, 'Outbound network access');
		const track = await box(input);
		const y = track.y + track.height / 2;
		await page.mouse.move(track.x + 9, y);
		await page.mouse.down();
		await page.mouse.move(track.x + 18, y, { steps: 6 });
		await expect(frame(input)).toHaveAttribute('data-dragging');
		await page.mouse.move(track.x + 27, y, { steps: 6 });
		await expect(frame(input), 'the state follows the side').toHaveAttribute(
			'data-state',
			'checked'
		);
		await page.mouse.up();
		await expect(input).toBeChecked();
		await expect(frame(input)).not.toHaveAttribute('data-dragging');
		await expect.poll(async () => round(await thumb(input))).toEqual({ start: 17, width: 12 });
		await expect(input).toBeChecked();
		await expect(example(page, 'Settings').getByRole('status')).toHaveText('3 of 4 on');
	});

	test('dragging back before the release keeps the state', async ({ page }) => {
		const input = control(page, 'Outbound network access');
		const track = await box(input);
		const y = track.y + track.height / 2;
		await page.mouse.move(track.x + 9, y);
		await page.mouse.down();
		await page.mouse.move(track.x + 27, y, { steps: 8 });
		await expect(frame(input)).toHaveAttribute('data-state', 'checked');
		await page.mouse.move(track.x + 6, y, { steps: 8 });
		await expect(frame(input)).toHaveAttribute('data-state', 'unchecked');
		await page.mouse.up();
		await expect(input).not.toBeChecked();
		await expect.poll(async () => round(await thumb(input))).toEqual({ start: 3, width: 12 });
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
		'a toggle while moving turns the thumb back from where it is',
		{ tag: '@motion' },
		async ({ page }) => {
			for (const name of ['Spring', 'Spring, pill']) {
				await open(page, '/switch');
				const input = control(page, name);
				const button = example(page, 'Motion').getByRole('button', {
					name: 'Toggle and turn back'
				});
				const frames = await sample(input, () => click(button), 900);
				const furthest = Math.max(...frames.map((f) => f.value.start));
				expect(furthest, `${name}: it set off`).toBeGreaterThan(4);
				expect(furthest, `${name}: it turned before the end`).toBeLessThan(17);
				expect(fastest(frames), `${name}: px per frame`).toBeLessThanOrEqual(4);
				expect(frames.at(-1)!.value.start, `${name}: back at the start`).toBeCloseTo(3, 1);
			}
		}
	);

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
});
