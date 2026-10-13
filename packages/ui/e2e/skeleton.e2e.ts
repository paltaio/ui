import { expect, test, type Locator } from '@playwright/test';
import { example, open } from './gallery.js';

const loadedSwitch = (region: Locator) => region.getByRole('switch', { name: 'Loaded' });

interface Box {
	left: number;
	top: number;
	width: number;
	height: number;
}

const boxes = (target: Locator) =>
	target.evaluateAll((els) =>
		els.map((el): Box => {
			const r = el.getBoundingClientRect();
			return { left: r.left, top: r.top, width: r.width, height: r.height };
		})
	);

interface Frame {
	boxes: Box[];
	/** The top of the next example's heading. */
	below: number;
}

/**
 * Turns the switch on in the page, which swaps the skeleton for the content, and measures the
 * elements that match `selector` in the example on every frame for 700ms once they render.
 */
const swap = (region: Locator, selector: string) =>
	loadedSwitch(region).evaluate(
		(input, selector) =>
			new Promise<Frame[]>((resolve) => {
				const section = input.closest('section');
				const next = section?.nextElementSibling?.querySelector('h2');
				const frames: Frame[] = [];
				const start = performance.now();
				(input as HTMLInputElement).click();
				const tick = () => {
					const els = [...(section?.querySelectorAll(selector) ?? [])];
					if (els.length > 0) {
						frames.push({
							boxes: els.map((el) => {
								const r = el.getBoundingClientRect();
								return { left: r.left, top: r.top, width: r.width, height: r.height };
							}),
							below: next?.getBoundingClientRect().top ?? 0
						});
					}
					if (performance.now() - start < 700) requestAnimationFrame(tick);
					else resolve(frames);
				};
				requestAnimationFrame(tick);
			}),
		selector
	);

function expectNoShift(before: Box[], below: number, frames: Frame[], keys: (keyof Box)[]) {
	expect(frames.length).toBeGreaterThan(10);
	frames.forEach((frame, i) => {
		expect(frame.boxes.length, `frame ${i + 1}`).toBe(before.length);
		before.forEach((box, j) => {
			for (const key of keys) {
				expect(
					Math.abs(frame.boxes[j][key] - box[key]),
					`frame ${i + 1}, item ${j + 1} ${key}`
				).toBeLessThanOrEqual(0.5);
			}
		});
		expect(Math.abs(frame.below - below), `frame ${i + 1}, the next example`).toBeLessThanOrEqual(
			0.5
		);
	});
}

/**
 * Turns the switch off, which mounts the skeleton again, and samples the opacity of the new
 * Root on every frame for 1.2 seconds, with the time since the click.
 */
const remount = (region: Locator) =>
	loadedSwitch(region).evaluate(
		(input) =>
			new Promise<[number, number][]>((resolve) => {
				const section = input.closest('section');
				const samples: [number, number][] = [];
				const start = performance.now();
				(input as HTMLInputElement).click();
				const tick = () => {
					const root = section?.querySelector('[data-slot="skeleton"]');
					if (root)
						samples.push([performance.now() - start, Number(getComputedStyle(root).opacity)]);
					if (performance.now() - start < 1200) requestAnimationFrame(tick);
					else resolve(samples);
				};
				requestAnimationFrame(tick);
			})
	);

/** The pulse animations of the items in a Root, without the Root's own fade. */
const pulses = (root: Locator) =>
	root.evaluate((el) =>
		el
			.getAnimations({ subtree: true })
			.filter((animation) => (animation.effect as KeyframeEffect | null)?.target !== el)
			.map((animation) => ({
				start: Number(animation.startTime),
				end: Number(animation.effect?.getComputedTiming().endTime),
				state: animation.playState
			}))
	);

test.beforeEach(async ({ page }) => {
	await open(page, '/skeleton');
});

test.describe('swapping to content', { tag: '@motion' }, () => {
	const nextHeading = (region: Locator) =>
		region.evaluate(
			(el) => el.nextElementSibling?.querySelector('h2')?.getBoundingClientRect().top ?? 0
		);

	test('the session rows arrive where their placeholders were', async ({ page }) => {
		const region = example(page, 'Session list in a sidebar');
		await loadedSwitch(region).scrollIntoViewIfNeeded();
		const group = region.getByRole('group', { name: 'Recent' });
		await expect(group).toHaveAttribute('aria-busy', 'true');
		const placeholders = await boxes(region.locator('[data-slot="skeleton"] > div'));
		expect(placeholders).toHaveLength(6);

		const frames = await swap(region, '[role="group"] a');
		await expect(group).toHaveAttribute('aria-busy', 'false');
		await expect(region.locator('[data-slot="skeleton"]')).toHaveCount(0);
		expectNoShift(placeholders, await nextHeading(region), frames, ['top', 'height']);
	});

	test('the file tree takes the same space as its placeholder', async ({ page }) => {
		const region = example(page, 'File tree');
		await loadedSwitch(region).scrollIntoViewIfNeeded();
		const before = await boxes(region.locator('[aria-busy]'));
		const below = await nextHeading(region);

		const frames = await swap(region, '[aria-busy]');
		await expect(region.getByRole('tree', { name: 'Files' })).toBeVisible();
		expectNoShift(before, below, frames, ['top', 'height', 'width']);
	});

	test('the table keeps its columns and rows when the hosts arrive', async ({ page }) => {
		const region = example(page, 'Table');
		await loadedSwitch(region).scrollIntoViewIfNeeded();
		await expect(region.getByText('Loading hosts')).toHaveCount(1);
		await expect(region.getByRole('table')).toHaveCount(0);
		const heads = await boxes(region.locator('th'));
		const rows = await boxes(region.locator('tbody tr'));
		const below = await nextHeading(region);

		const headFrames = await swap(region, 'th');
		await expect(region.getByRole('table', { name: 'Hosts' })).toBeVisible();
		expectNoShift(heads, below, headFrames, ['left', 'width', 'top', 'height']);
		await loadedSwitch(region).click();
		await expect(region.getByRole('table')).toHaveCount(0);
		const rowFrames = await swap(region, 'tbody tr');
		expectNoShift(rows, below, rowFrames, ['top', 'height']);
	});
});

test.describe('shapes', () => {
	test('a text item is one line box of its text tall', async ({ page }) => {
		const items = page.locator('[data-slot="skeleton-item"][data-shape="text"]:not([data-lines])');
		expect(await items.count()).toBeGreaterThan(5);
		const sizes = await items.evaluateAll((els) =>
			els.map((el) => ({
				height: el.getBoundingClientRect().height,
				line: parseFloat(getComputedStyle(el).lineHeight)
			}))
		);
		for (const { height, line } of sizes) expect(height).toBeCloseTo(line, 0);
	});

	test('lines holds one line each, the last at 60%', async ({ page }) => {
		const region = example(page, 'Transcript');
		for (const count of [3, 2]) {
			const lines = await boxes(
				region.locator(
					`[data-slot="skeleton-item"][data-lines="${count}"] [data-slot="skeleton-line"]`
				)
			);
			expect(lines).toHaveLength(count);
			const first = lines[0];
			const last = lines[count - 1];
			expect(last.width).toBeCloseTo(first.width * 0.6, 0);
			expect(last.top).toBeGreaterThan(first.top);
		}
	});

	test('block is a control tall and circle an icon square', async ({ page }) => {
		const size = (name: string) =>
			page.evaluate((name) => {
				const probe = document.createElement('div');
				probe.style.blockSize = `var(${name})`;
				document.body.append(probe);
				const px = probe.getBoundingClientRect().height;
				probe.remove();
				return px;
			}, name);
		const region = example(page, 'Shapes');
		const block = await boxes(region.locator('[data-shape="block"]'));
		const circle = await boxes(region.locator('[data-shape="circle"]'));
		expect(block[0].height).toBeCloseTo(await size('--palta-control-md'), 0);
		const icon = await size('--palta-icon-md');
		expect(circle[0].height).toBeCloseTo(icon, 0);
		expect(circle[0].width).toBeCloseTo(icon, 0);
	});
});

test.describe('accessibility', () => {
	test('screen readers read the label of the Root and skip the items', async ({ page }) => {
		const region = example(page, 'Session list in a sidebar');
		const root = region.locator('[data-slot="skeleton"]');
		const label = root.locator('[data-slot="skeleton-label"]');
		await expect(label).toHaveText('Loading sessions');
		const size = await label.evaluate((el) => el.getBoundingClientRect());
		expect(size.width).toBeLessThanOrEqual(1);
		expect(size.height).toBeLessThanOrEqual(1);
		const items = root.locator('[data-slot="skeleton-item"]');
		expect(await items.count()).toBe(18);
		for (const item of await items.all()) await expect(item).toHaveAttribute('aria-hidden', 'true');
		expect(await root.evaluate((el) => getComputedStyle(el).cursor)).toBe('progress');

		await expect(
			example(page, 'Shapes').locator('[data-slot="skeleton-label"]').first()
		).toHaveText('Loading');
	});
});

test.describe('motion', () => {
	test(
		'the Root stays transparent for the delay, then fades in',
		{ tag: '@motion' },
		async ({ page }) => {
			const region = example(page, 'Session list in a sidebar');
			await loadedSwitch(region).click();
			await expect(region.locator('[data-slot="skeleton"]')).toHaveCount(0);
			const samples = await remount(region);
			expect(samples.length).toBeGreaterThan(10);
			for (const [ms, opacity] of samples) if (ms < 250) expect(opacity, `${ms}ms`).toBe(0);
			expect(samples.at(-1)?.[1]).toBe(1);
			expect(samples.some(([, opacity]) => opacity > 0 && opacity < 1)).toBe(true);
		}
	);

	test(
		'the items pulse in phase and stop at full opacity 4.8 seconds after the mount',
		{ tag: '@motion' },
		async ({ page }) => {
			const root = example(page, 'Transcript').locator('[data-slot="skeleton"]');
			const running = await pulses(root);
			expect(running.length).toBeGreaterThan(1);
			for (const pulse of running) {
				expect(pulse.start).toBeCloseTo(running[0].start, 0);
				expect(pulse.end).toBeCloseTo(4800, -1);
			}
			await expect
				.poll(async () => (await pulses(root)).every((pulse) => pulse.state === 'finished'), {
					timeout: 10_000
				})
				.toBe(true);
			const opacities = await root
				.locator('[data-slot="skeleton-item"]')
				.evaluateAll((els) => els.map((el) => getComputedStyle(el).opacity));
			expect(new Set(opacities)).toEqual(new Set(['1']));
		}
	);

	test('data-rm stops the pulse', async ({ page }) => {
		const root = example(page, 'Reduced motion').locator('[data-slot="skeleton"]');
		const running = (await pulses(root)).filter((pulse) => pulse.state === 'running');
		expect(running).toEqual([]);
	});

	test.describe('reduced motion', () => {
		test.use({ reducedMotion: 'reduce' });

		test(
			'the Root appears after the delay without a fade, and the items do not pulse',
			{ tag: '@motion' },
			async ({ page }) => {
				const region = example(page, 'Session list in a sidebar');
				await loadedSwitch(region).click();
				await expect(region.locator('[data-slot="skeleton"]')).toHaveCount(0);
				const samples = await remount(region);
				for (const [ms, opacity] of samples) if (ms < 250) expect(opacity, `${ms}ms`).toBe(0);
				expect(samples.at(-1)?.[1]).toBe(1);
				expect(samples.filter(([, opacity]) => opacity > 0 && opacity < 1)).toEqual([]);

				const root = region.locator('[data-slot="skeleton"]');
				expect((await pulses(root)).filter((pulse) => pulse.state === 'running')).toEqual([]);
			}
		);
	});
});
