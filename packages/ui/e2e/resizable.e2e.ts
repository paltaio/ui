import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames } from './animation.js';
import { example, open } from './gallery.js';
import { center, line, rect, type Point } from './geometry.js';
import {
	between,
	click,
	Drag,
	expectFalling,
	expectRising,
	press as key,
	record,
	type Frame
} from './motion.js';
import { Finger } from './pointer.js';

const detailsHandle = (page: Page) =>
	example(page, 'App shell').getByRole('separator', { name: 'Resize details' });
const terminalHandle = (page: Page) =>
	example(page, 'Editor and terminal').getByRole('separator', { name: 'Resize terminal' });
const stateNote = (page: Page) =>
	example(page, 'Editor and terminal').getByText(/^Terminal state:/);

/** The panel a handle resizes, from its `aria-controls`. */
async function panelOf(handle: Locator) {
	const id = await handle.getAttribute('aria-controls');
	if (!id) throw new Error('the handle names no panel');
	return handle.page().locator(`[id="${id}"]`);
}

const value = async (handle: Locator) => Number(await handle.getAttribute('aria-valuenow'));

/** The group a panel lays out in. */
const groupOf = (panel: Locator) => panel.locator('xpath=..');

/** Presses the main mouse button on the middle of the handle's line. */
async function press(page: Page, handle: Locator) {
	await handle.scrollIntoViewIfNeeded();
	const { x, y } = center(await rect(handle));
	await page.mouse.move(x, y);
	await page.mouse.down();
	return { x, y };
}

async function drag(page: Page, handle: Locator, dx: number, dy: number) {
	const start = await press(page, handle);
	await page.mouse.move(start.x + dx, start.y + dy, { steps: 12 });
	await page.mouse.up();
}

/** The scroll position of every ancestor of the target and of the window. */
const scrolls = (target: Locator) =>
	target.evaluate((el) => {
		const tops = [scrollX, scrollY];
		for (let node = el.parentElement; node; node = node.parentElement) {
			tops.push(node.scrollTop, node.scrollLeft);
		}
		return tops.join(',');
	});

/** Collects the text of the editor example's state note on every change. */
async function recordStates(page: Page) {
	const note = stateNote(page);
	await note.evaluate((el: HTMLElement & { states?: string[] }) => {
		const states: string[] = [];
		el.states = states;
		const read = () => (el.textContent ?? '').replace('Terminal state:', '').trim();
		new MutationObserver(() => {
			const state = read();
			if (states.at(-1) !== state) states.push(state);
		}).observe(el, { characterData: true, childList: true, subtree: true });
	});
	return () => note.evaluate((el: HTMLElement & { states?: string[] }) => el.states ?? []);
}

/** Lengths along a group of a panel that fills, a handle, and the sized panel after it. */
interface Split {
	panel: number;
	other: number;
	line: number;
	group: number;
	/** From the end of the panel that fills to the line, and from the line to the sized panel. */
	seams: number[];
	/** The sized panel's content, and how far its start lies from the panel's start. */
	content: number;
	offset: number;
}

/** Measures a group of a panel that fills, a handle, and a sized panel. Runs in the page. */
const split = (group: Element): Split => {
	const vertical = group.getAttribute('data-direction') === 'vertical';
	const span = (el: Element) => {
		const r = el.getBoundingClientRect();
		return vertical ? [r.top, r.bottom] : [r.left, r.right];
	};
	const parts = group.querySelectorAll(
		':scope > [data-slot="resizable-panel"], :scope > [data-slot="resizable-handle"]'
	);
	const [other, line, panel] = [...parts].map(span);
	const content = span(parts[2].querySelector('[data-slot="resizable-panel-content"]')!);
	const [start, end] = span(group);
	return {
		panel: panel[1] - panel[0],
		other: other[1] - other[0],
		line: line[1] - line[0],
		group: end - start,
		seams: [line[0] - other[1], panel[0] - line[1]],
		content: content[1] - content[0],
		offset: content[0] - panel[0]
	};
};

const lengths = (seen: Frame<Split>[]) => seen.map((frame) => frame.value.panel);

/**
 * The largest change of the panel's length from one frame to the next. A change after a frame
 * longer than 1/60 s counts as the change over 1/60 s at the same speed, so a browser that draws
 * fewer frames under load still passes. A frame measures what a motion driven from frame callbacks
 * drew in the frame before, so the longer of the two frames counts.
 */
const largestStep = (seen: Frame<Split>[]) =>
	Math.max(
		...seen.slice(1).map((frame, i) => {
			const last = frame.t - seen[i].t;
			const before = i > 0 ? seen[i].t - seen[i - 1].t : 0;
			const scale = Math.min(1, 1000 / 60 / Math.max(last, before));
			return Math.abs(frame.value.panel - seen[i].value.panel) * scale;
		})
	);

/** The panel's lengths, rounded, with the milliseconds between frames, for a failure message. */
const trace = (seen: Frame<Split>[]) =>
	seen
		.map(
			(frame, i) =>
				`${Math.round(frame.value.panel)}+${Math.round(frame.t - (seen[i - 1]?.t ?? frame.t))}ms`
		)
		.join(' ');

/**
 * Fails unless the panel moves from `from` to `to` through frames between the two, at most 40px a
 * frame, and ends there: falling all the way to collapse, and rising to expand, past `to` by at
 * most 1%. At 60 frames a second the 40px cap spreads the motion over several frames; a browser
 * that draws fewer under load shows fewer.
 */
function expectSpring(seen: Frame<Split>[], from: number, to: number, label: string) {
	const values = lengths(seen);
	expect(Math.abs(values.at(-1)! - to), `${label}: ends at ${to}`).toBeLessThan(0.5);
	expect(
		between(values, Math.min(from, to), Math.max(from, to)).length,
		`${label}: frames in motion, ${trace(seen)}`
	).toBeGreaterThan(0);
	expect(largestStep(seen), `${label}: largest step, ${trace(seen)}`).toBeLessThanOrEqual(40);
	if (to < from) {
		expectFalling(values, from + 0.5);
	} else {
		const peak = values.indexOf(Math.max(...values));
		expectRising(values.slice(0, peak + 1), from - 0.5);
		expect(values[peak], `${label}: overshoot`).toBeLessThanOrEqual(to + Math.max(0.5, to / 100));
	}
}

/** Where a press lands on the line of a panel collapsed at the outer edge: inside the group. */
async function collapsedLine(handle: Locator): Promise<Point> {
	await handle.scrollIntoViewIfNeeded();
	const { x, y } = center(await rect(handle));
	return { x: x - 4, y };
}

test.describe('mouse', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/resizable');
	});

	test('a drag moves the line with the pointer and sets the size on release', async ({ page }) => {
		const handle = detailsHandle(page);
		const panel = await panelOf(handle);
		await expect(handle).toHaveAttribute('aria-valuenow', '320');
		await expect(handle).toHaveAttribute('aria-valuetext', '320 pixels');

		const start = await press(page, handle);
		for (const dx of [-10, -35, -60]) {
			await page.mouse.move(start.x + dx, start.y, { steps: 4 });
			await expect
				.poll(
					async () => Math.abs(center(await rect(handle)).x - (start.x + dx)),
					`line at ${dx}px`
				)
				.toBeLessThanOrEqual(1);
		}
		// The pointer can leave the handle while it drags.
		await page.mouse.move(start.x - 60, start.y + 150, { steps: 4 });
		await expect
			.poll(async () => Math.abs(center(await rect(handle)).x - (start.x - 60)))
			.toBeLessThanOrEqual(1);
		await page.mouse.up();

		await expect.poll(() => value(handle)).toBeCloseTo(380, 0);
		await expect(handle).toHaveAttribute('aria-valuetext', `${await value(handle)} pixels`);
		expect(Math.abs((await rect(panel)).width - 380)).toBeLessThanOrEqual(1);
	});

	test('past maxSize the edge stretches and springs back on release', async ({ page }) => {
		const handle = detailsHandle(page);
		const panel = await panelOf(handle);
		const start = await press(page, handle);
		await page.mouse.move(start.x - 200, start.y, { steps: 12 });

		const overlay = page.locator('[data-slot="resizable-overlay"]');
		await expect(overlay).toHaveCount(1);
		await expect(overlay).toHaveAttribute('data-limit', /^[nesw]$/);
		await expect.poll(() => overlay.evaluate((el) => getComputedStyle(el).cursor)).toBe('e-resize');
		// 80px past the limit stretches 0.3 of that, capped at 12px.
		await expect.poll(async () => Math.round((await rect(panel)).width)).toBe(452);

		await page.mouse.up();
		await expect.poll(async () => (await rect(panel)).width).toBeCloseTo(440, 0);
		await expect(handle).toHaveAttribute('aria-valuenow', '440');
		await expect(overlay).toHaveCount(0);
	});

	test('past minSize of a panel that does not collapse the edge stretches and springs back', async ({
		page
	}) => {
		const handle = example(page, 'Persisted size').getByRole('separator', {
			name: 'Resize host details'
		});
		const panel = await panelOf(handle);
		const group = groupOf(panel);
		const groupWidth = (await rect(group)).width;
		const min = groupWidth * 0.25;

		const start = await press(page, handle);
		await page.mouse.move(start.x + 400, start.y, { steps: 12 });
		await expect.poll(async () => (await rect(panel)).width - min).toBeCloseTo(-12, 0);
		await page.mouse.up();

		await expect.poll(async () => (await rect(panel)).width - min).toBeCloseTo(0, 0);
		await expect(handle).toHaveAttribute('aria-valuenow', '25');
	});

	test('toward minSize a collapsible panel resists and fades, and springs back short of the collapse point', async ({
		page
	}) => {
		const handle = detailsHandle(page);
		const panel = await panelOf(handle);
		const content = panel.locator('[data-slot="resizable-panel-content"]');

		const start = await press(page, handle);
		// The pointer asks for 260px, 28px under minSize: the edge gives 0.3 of that.
		await page.mouse.move(start.x + 60, start.y, { steps: 12 });
		await expect.poll(async () => (await rect(panel)).width).toBeCloseTo(288 - 0.3 * 28, 0);
		const opacity = Number(await content.evaluate((el) => getComputedStyle(el).opacity));
		expect(opacity).toBeLessThan(1);
		expect(opacity).toBeGreaterThanOrEqual(0.6);

		await page.mouse.up();
		await expect.poll(async () => (await rect(panel)).width).toBeCloseTo(288, 0);
		await expect(handle).toHaveAttribute('aria-valuenow', '288');
		await expect.poll(() => content.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
	});

	test('a drag past the collapse point collapses the panel, and a click opens it', async ({
		page
	}) => {
		const handle = detailsHandle(page);
		const panel = await panelOf(handle);
		const toggle = example(page, 'App shell').getByRole('button', { name: 'Toggle details' });
		await expect(toggle).toHaveAttribute('aria-expanded', 'true');

		await drag(page, handle, 250, 0);
		await expect(handle).toHaveAttribute('aria-valuetext', 'Collapsed');
		await expect(handle).toHaveAttribute('aria-valuenow', '0');
		await expect(panel).toHaveAttribute('data-state', 'collapsed');
		expect((await rect(panel)).width).toBeLessThan(0.5);
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');

		// At 0 the content is out of the tab order.
		await handle.focus();
		await page.keyboard.press('Tab');
		expect(
			await page.evaluate(() => document.activeElement?.closest('#shell-details') ?? null)
		).toBeNull();

		// The hit area of a panel collapsed at the outer edge lies inside the group.
		await handle.scrollIntoViewIfNeeded();
		const line = center(await rect(handle));
		await page.mouse.click(line.x - 4, line.y);
		await expect.poll(() => value(handle)).toBe(320);
		await expect.poll(async () => (await rect(panel)).width).toBeCloseTo(320, 0);
		await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	});

	test('a double-click restores defaultSize', async ({ page }) => {
		const handle = detailsHandle(page);
		const panel = await panelOf(handle);
		await drag(page, handle, -80, 0);
		await expect.poll(() => value(handle)).toBeCloseTo(400, 0);

		const line = center(await rect(handle));
		await page.mouse.dblclick(line.x, line.y);
		await expect.poll(() => value(handle)).toBe(320);
		await expect.poll(async () => (await rect(panel)).width).toBeCloseTo(320, 0);
	});

	test('a press that does not move changes nothing and focuses without a ring', async ({
		page
	}) => {
		const handle = detailsHandle(page);
		const line = center(await rect(handle));
		await page.mouse.click(line.x, line.y);
		await expect(handle).toBeFocused();
		await expect(handle).toHaveAttribute('data-pointer');
		await expect(handle).toHaveAttribute('aria-valuenow', '320');

		await page.keyboard.press('ArrowLeft');
		await expect(handle).not.toHaveAttribute('data-pointer');
		await expect(handle).toHaveAttribute('aria-valuenow', '336');
	});

	test('only the main button drags', async ({ page }) => {
		const handle = detailsHandle(page);
		const line = center(await rect(handle));
		for (const button of ['right', 'middle'] as const) {
			await page.mouse.move(line.x, line.y);
			await page.mouse.down({ button });
			await page.mouse.move(line.x - 60, line.y, { steps: 6 });
			expect(
				Math.abs(center(await rect(handle)).x - line.x),
				`${button} button`
			).toBeLessThanOrEqual(0.5);
			await page.mouse.up({ button });
			await page.keyboard.press('Escape');
		}
		await expect(handle).toHaveAttribute('aria-valuenow', '320');
	});

	test('while it drags a layer covers the viewport and no text gets selected', async ({ page }) => {
		const handle = detailsHandle(page);
		const start = await press(page, handle);
		// Across the page's text, to the left.
		await page.mouse.move(start.x - 60, start.y - 120, { steps: 8 });

		const overlay = page.locator('[data-slot="resizable-overlay"]');
		await expect(overlay).toHaveAttribute('data-direction', 'horizontal');
		const covers = await overlay.evaluate((el) => {
			const r = el.getBoundingClientRect();
			return (
				r.left <= 0 &&
				r.top <= 0 &&
				r.right >= innerWidth &&
				r.bottom >= innerHeight &&
				el.parentElement === document.body
			);
		});
		expect(covers).toBe(true);
		await page.mouse.up();

		await expect(overlay).toHaveCount(0);
		expect(await page.evaluate(() => getSelection()?.toString() ?? '')).toBe('');
	});
});

test.describe('group size', () => {
	test('when the group shrinks a pixel panel keeps its size and a percent panel its share', async ({
		page
	}) => {
		await open(page, '/resizable');
		const details = detailsHandle(page);
		const hosts = example(page, 'Persisted size').getByRole('separator', {
			name: 'Resize host details'
		});
		const hostsPanel = await panelOf(hosts);
		await page.setViewportSize({ width: 1100, height: 720 });
		await expect.poll(async () => (await rect(await panelOf(details))).width).toBeCloseTo(320, 0);
		const share = async () =>
			(await rect(hostsPanel)).width / (await rect(groupOf(hostsPanel))).width;
		await expect.poll(share).toBeCloseTo(0.38, 2);
		await expect(details).toHaveAttribute('aria-valuenow', '320');
		await expect(hosts).toHaveAttribute('aria-valuenow', '38');
	});
});

test.describe('saved size', () => {
	test('a drag saves the size once, on release, and the page shows it again after a reload', async ({
		page
	}) => {
		await open(page, '/resizable');
		const region = example(page, 'Persisted size');
		const handle = region.getByRole('separator', { name: 'Resize host details' });
		const note = region.getByText(/^Saved width:/);
		await expect(note).toHaveText('Saved width: none');
		await note.evaluate((el: HTMLElement & { texts?: string[] }) => {
			const texts: string[] = [];
			el.texts = texts;
			new MutationObserver(() => {
				const text = el.textContent ?? '';
				if (texts.at(-1) !== text) texts.push(text);
			}).observe(el, { characterData: true, childList: true, subtree: true });
		});

		await drag(page, handle, -60, 0);
		await expect.poll(() => value(handle)).toBeGreaterThan(38);
		const size = await value(handle);
		await expect(note).toHaveText(`Saved width: ${size}%`);
		expect(await note.evaluate((el: HTMLElement & { texts?: string[] }) => el.texts)).toEqual([
			`Saved width: ${size}%`
		]);

		await open(page, '/resizable');
		await expect(handle).toHaveAttribute('aria-valuenow', String(size));
		const panel = await panelOf(handle);
		const width = (await rect(groupOf(panel))).width;
		expect(Math.abs((await rect(panel)).width - (width * size) / 100)).toBeLessThanOrEqual(1);
	});
});

test.describe('grip', () => {
	test('a near grip shows while the mouse is within 24px of the handle', async ({ page }) => {
		await open(page, '/resizable');
		const handle = terminalHandle(page);
		await handle.scrollIntoViewIfNeeded();
		await expect(handle).toHaveAttribute('data-grip', 'near');
		const line = center(await rect(handle));
		await page.mouse.move(line.x, line.y - 60);
		await expect(handle).not.toHaveAttribute('data-near');
		await page.mouse.move(line.x, line.y - 20);
		await expect(handle).toHaveAttribute('data-near');
		await page.mouse.move(line.x, line.y + 60);
		await expect(handle).not.toHaveAttribute('data-near');
	});
});

test.describe('keyboard', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/resizable');
	});

	test('a handle is a focusable window splitter', async ({ page }) => {
		const handle = detailsHandle(page);
		await expect(handle).toHaveAttribute('tabindex', '0');
		await expect(handle).toHaveAttribute('aria-orientation', 'vertical');
		await expect(handle).toHaveAttribute('aria-controls', 'shell-details');
		await expect(handle).toHaveAttribute('aria-valuemin', '0');
		await expect(handle).toHaveAttribute('aria-valuemax', '440');

		const terminal = terminalHandle(page);
		await expect(terminal).toHaveAttribute('aria-orientation', 'horizontal');
		await expect(terminal).toHaveAttribute('aria-valuenow', '35');
		await expect(terminal).toHaveAttribute('aria-valuetext', '35 percent');
		await expect(terminal).toHaveAttribute('aria-valuemax', '80');
	});

	test('the arrows step 16px, Home collapses, End goes to maxSize, Enter toggles', async ({
		page
	}) => {
		const handle = detailsHandle(page);
		const panel = await panelOf(handle);
		await handle.focus();

		const steps: [key: string, size: number][] = [
			['ArrowLeft', 336],
			['ArrowRight', 320],
			['ArrowRight', 304],
			['ArrowUp', 304],
			['Home', 0],
			['ArrowLeft', 288],
			['End', 440],
			['ArrowLeft', 440],
			['Enter', 0],
			['Enter', 440],
			['Control+ArrowRight', 440]
		];
		for (const [key, size] of steps) {
			await page.keyboard.press(key);
			await expect.poll(() => value(handle), key).toBe(size);
			await expect
				.poll(async () => (await rect(panel)).width, `${key} renders`)
				.toBeCloseTo(size, 0);
		}
		await page.keyboard.press('Home');
		await expect(handle).toHaveAttribute('aria-valuetext', 'Collapsed');
	});

	test('a vertical group takes Up and Down, 2% a step', async ({ page }) => {
		const handle = terminalHandle(page);
		await handle.focus();
		await page.keyboard.press('ArrowUp');
		await expect(handle).toHaveAttribute('aria-valuenow', '37');
		await expect(handle).toHaveAttribute('aria-valuetext', '37 percent');
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('ArrowDown');
		await expect(handle).toHaveAttribute('aria-valuenow', '33');
		await page.keyboard.press('ArrowLeft');
		await page.keyboard.press('ArrowRight');
		await expect(handle).toHaveAttribute('aria-valuenow', '33');
	});

	test('collapsed to collapsedSize the tab header stays visible and a tab opens it again', async ({
		page
	}) => {
		const region = example(page, 'Editor and terminal');
		const handle = terminalHandle(page);
		const panel = await panelOf(handle);
		const group = groupOf(panel);
		await handle.focus();
		await page.keyboard.press('End');
		// maxSize, or as far as the room the editor's minSize and the line leave allows.
		await expect.poll(() => value(handle)).toBeGreaterThan(79);
		const full = await value(handle);
		await page.keyboard.press('Home');
		await expect(stateNote(page)).toHaveText('Terminal state: collapsed');
		await expect(handle).toHaveAttribute('aria-valuetext', 'Collapsed');

		const min = Number(await handle.getAttribute('aria-valuemin'));
		expect(min).toBeGreaterThan(0);
		await expect(handle).toHaveAttribute('aria-valuenow', String(min));
		const height = (await rect(group)).height;
		expect(Math.abs((await rect(panel)).height - (height * min) / 100)).toBeLessThanOrEqual(1);

		const output = region.getByRole('tab', { name: 'Output' });
		await expect(output).toBeVisible();
		await output.click();
		await expect(stateNote(page)).toHaveText('Terminal state: expanded');
		await expect(handle).toHaveAttribute('aria-valuenow', String(full));
		await expect(output).toHaveAttribute('aria-selected', 'true');
	});

	test('nested handles resize only their own panel', async ({ page }) => {
		const region = example(page, 'Nested');
		const files = region.getByRole('separator', { name: 'Resize files' });
		const terminal = region.getByRole('separator', { name: 'Resize terminal' });
		await expect(files).toHaveAttribute('aria-valuenow', '28');
		await expect(terminal).toHaveAttribute('aria-valuenow', '40');

		await files.focus();
		await page.keyboard.press('ArrowRight');
		await expect(files).toHaveAttribute('aria-valuenow', '30');
		await expect(terminal).toHaveAttribute('aria-valuenow', '40');

		await terminal.focus();
		await page.keyboard.press('ArrowUp');
		await expect(terminal).toHaveAttribute('aria-valuenow', '42');
		await expect(files).toHaveAttribute('aria-valuenow', '30');
	});
});

test.describe('rendered size', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/resizable');
	});

	test('a nested panel full of text renders the size it asks for down to its collapsed strip', async ({
		page
	}) => {
		const handle = example(page, 'Nested').getByRole('separator', { name: 'Resize terminal' });
		const panel = await panelOf(handle);
		const group = groupOf(panel);
		const height = (await rect(group)).height;
		await handle.focus();

		for (let size = 38; size >= 16; size -= 2) {
			await page.keyboard.press('ArrowDown');
			await expect(handle).toHaveAttribute('aria-valuenow', String(size));
			await expect
				.poll(async () => Math.abs((await rect(panel)).height - (height * size) / 100), `${size}%`)
				.toBeLessThanOrEqual(1);
		}
		await page.keyboard.press('Home');
		await expect(handle).toHaveAttribute('aria-valuetext', 'Collapsed');
		const min = Number(await handle.getAttribute('aria-valuemin'));
		await expect
			.poll(async () => Math.abs((await rect(panel)).height - (height * min) / 100))
			.toBeLessThanOrEqual(1);
		await expect(handle).toBeVisible();
	});

	test('a panel beside a table that does not wrap renders the size it asks for', async ({
		page
	}) => {
		const handle = example(page, 'Persisted size').getByRole('separator', {
			name: 'Resize host details'
		});
		const details = await panelOf(handle);
		const group = groupOf(details);
		const width = (await rect(group)).width;
		await handle.focus();
		await page.keyboard.press('Home');
		await expect(handle).toHaveAttribute('aria-valuenow', '25');
		await page.keyboard.press('End');
		await expect(handle).toHaveAttribute('aria-valuenow', '60');

		await expect
			.poll(async () => Math.abs((await rect(details)).width - width * 0.6))
			.toBeLessThanOrEqual(1);
		const hosts = group.locator(':scope > [data-slot="resizable-panel"]').first();
		await expect
			.poll(async () => Math.abs((await rect(hosts)).width - width * 0.4))
			.toBeLessThanOrEqual(1.5);
		expect(await group.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
	});

	test(
		'a stored size renders from the first paint without a jump',
		{ tag: '@motion' },
		async ({ page }) => {
			const handle = example(page, 'Persisted size').getByRole('separator', {
				name: 'Resize host details'
			});
			await handle.focus();
			await page.keyboard.press('ArrowRight');
			await expect(handle).toHaveAttribute('aria-valuenow', '36');
			await expect(example(page, 'Persisted size').getByText('Saved width: 36%')).toBeVisible();

			await page.addInitScript(() => {
				const widths: number[] = [];
				(window as Window & { widths?: number[] }).widths = widths;
				const sample = () => {
					const handle = document.querySelector('[aria-label="Resize host details"]');
					const panel = handle?.nextElementSibling;
					const group = handle?.parentElement;
					if (panel && group) {
						widths.push(panel.getBoundingClientRect().width / group.getBoundingClientRect().width);
					}
					if (widths.length < 90) requestAnimationFrame(sample);
				};
				requestAnimationFrame(sample);
			});
			await page.reload({ waitUntil: 'networkidle' });
			await expect(handle).toHaveAttribute('aria-valuenow', '36');
			await expect
				.poll(() =>
					page.evaluate(() => (window as Window & { widths?: number[] }).widths?.length ?? 0)
				)
				.toBeGreaterThanOrEqual(90);
			const widths = await page.evaluate(
				() => (window as Window & { widths?: number[] }).widths ?? []
			);
			expect(Math.min(...widths)).toBeCloseTo(0.36, 2);
			expect(Math.max(...widths)).toBeCloseTo(0.36, 2);
		}
	);
});

test.describe('motion', () => {
	test('Enter springs the panel through collapsing and expanding', async ({ page }) => {
		await open(page, '/resizable');
		const states = await recordStates(page);
		await terminalHandle(page).focus();
		await page.keyboard.press('Enter');
		await expect(stateNote(page)).toHaveText('Terminal state: collapsed');
		await page.keyboard.press('Enter');
		await expect(stateNote(page)).toHaveText('Terminal state: expanded');
		expect(await states()).toEqual(['collapsing', 'collapsed', 'expanding', 'expanded']);
	});

	test('a drag past the collapse point goes from resizing to collapsing to collapsed', async ({
		page
	}) => {
		await open(page, '/resizable');
		const states = await recordStates(page);
		await drag(page, terminalHandle(page), 0, 120);
		await expect(stateNote(page)).toHaveText('Terminal state: collapsed');
		const seen = await states();
		expect(seen[0]).toBe('resizing');
		expect(seen).toContain('collapsing');
		expect(seen.at(-1)).toBe('collapsed');
	});

	test('a drag out of a collapsed panel peeks, and springs shut short of the expand point', async ({
		page
	}) => {
		await open(page, '/resizable');
		const handle = terminalHandle(page);
		const panel = await panelOf(handle);
		await handle.focus();
		await page.keyboard.press('Home');
		await expect(stateNote(page)).toHaveText('Terminal state: collapsed');
		const collapsed = (await rect(panel)).height;

		const start = await press(page, handle);
		await page.mouse.move(start.x, start.y - 10, { steps: 5 });
		await expect(stateNote(page)).toHaveText('Terminal state: peeking');
		await expect.poll(async () => (await rect(panel)).height - collapsed).toBeCloseTo(3, 0);
		await page.mouse.up();
		await expect(stateNote(page)).toHaveText('Terminal state: collapsed');
		await expect.poll(async () => (await rect(panel)).height).toBeCloseTo(collapsed, 0);

		await drag(page, handle, 0, -120);
		await expect(stateNote(page)).toHaveText('Terminal state: expanded');
		expect(await value(handle)).toBeGreaterThanOrEqual(15);
	});

	test.describe('reduced motion', () => {
		test.use({ reducedMotion: 'reduce' });

		test('Enter collapses and expands at once', async ({ page }) => {
			await open(page, '/resizable');
			const states = await recordStates(page);
			await terminalHandle(page).focus();
			await page.keyboard.press('Enter');
			await expect(stateNote(page)).toHaveText('Terminal state: collapsed');
			await page.keyboard.press('Enter');
			await expect(stateNote(page)).toHaveText('Terminal state: expanded');
			expect(await states()).toEqual(['collapsed', 'expanded']);
		});

		test('the edge holds at a limit instead of stretching', async ({ page }) => {
			await open(page, '/resizable');
			const handle = detailsHandle(page);
			const panel = await panelOf(handle);
			const start = await press(page, handle);
			await page.mouse.move(start.x - 200, start.y, { steps: 12 });
			await expect(page.locator('[data-slot="resizable-overlay"]')).toHaveAttribute(
				'data-limit',
				/./
			);
			expect((await rect(panel)).width).toBeCloseTo(440, 0);
			await page.mouse.up();
			await expect(handle).toHaveAttribute('aria-valuenow', '440');
		});
	});
});

test.describe('collapse and expand', { tag: '@motion' }, () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/resizable');
	});

	/** The App shell group, whose details panel is 320px wide and collapses to 0 at the end. */
	const shell = async (page: Page) => groupOf(await panelOf(detailsHandle(page)));

	/**
	 * Takes the terminal of the editor example to its largest size, so its collapse is long
	 * enough for a browser that draws few frames under load to show it.
	 */
	async function tallTerminal(page: Page) {
		const handle = terminalHandle(page);
		await handle.focus();
		await page.keyboard.press('End');
		await expect.poll(() => value(handle)).toBeGreaterThan(79);
		await expect(stateNote(page)).toHaveText('Terminal state: expanded');
	}

	test('Enter, Home and an arrow key spring the panel, at most 40px a frame', async ({ page }) => {
		const handle = detailsHandle(page);
		const group = await shell(page);
		await handle.focus();
		for (const [name, from, to] of [
			['Enter', 320, 0],
			['Enter', 0, 320],
			['Home', 320, 0],
			['ArrowLeft', 0, 288]
		] as const) {
			const seen = await record(group, split, () => key(page, name), 1000);
			expectSpring(seen, from, to, `${name} to ${to}`);
		}
		await expect(handle).toHaveAttribute('aria-valuenow', '288');
	});

	test('Enter springs a percent panel down to its strip and back, at most 40px a frame', async ({
		page
	}) => {
		const handle = terminalHandle(page);
		const group = groupOf(await panelOf(handle));
		await tallTerminal(page);
		const open = (await rect(await panelOf(handle))).height;
		const length = (await rect(group)).height;
		const strip = (length * Number(await handle.getAttribute('aria-valuemin'))) / 100;

		const shut = await record(group, split, () => key(page, 'Enter'), 1000);
		expectSpring(shut, open, strip, 'collapse');
		await expect(stateNote(page)).toHaveText('Terminal state: collapsed');
		const opened = await record(group, split, () => key(page, 'Enter'), 1000);
		expectSpring(opened, strip, open, 'expand');
		await expect(stateNote(page)).toHaveText('Terminal state: expanded');
	});

	test('a click on the collapsed handle, a double-click, and the app toggle spring the panel, at most 40px a frame', async ({
		page
	}) => {
		const handle = detailsHandle(page);
		const panel = await panelOf(handle);
		const group = await shell(page);
		const toggle = example(page, 'App shell').getByRole('button', { name: 'Toggle details' });
		const drag = new Drag(handle);
		await handle.focus();
		await page.keyboard.press('Home');
		await expect(panel).toHaveAttribute('data-state', 'collapsed');

		const at = await collapsedLine(handle);
		const clicked = await record(
			group,
			split,
			async () => {
				await drag.down(at);
				await drag.up();
			},
			1000
		);
		expectSpring(clicked, 0, 320, 'click');

		const closed = await record(group, split, () => click(toggle), 1000);
		expectSpring(closed, 320, 0, 'toggle to close');
		const reopened = await record(group, split, () => click(toggle), 1000);
		expectSpring(reopened, 0, 320, 'toggle to open');

		// Opened from collapsed toward its last size, a double-click turns it to defaultSize.
		await handle.focus();
		await page.keyboard.press('End');
		await expect(handle).toHaveAttribute('aria-valuenow', '440');
		await page.keyboard.press('Enter');
		await expect(panel).toHaveAttribute('data-state', 'collapsed');
		const twice = await collapsedLine(handle);
		const reset = await record(group, split, () => drag.dblclick(twice), 1000);
		const values = lengths(reset);
		expect(values.at(-1)).toBeCloseTo(320, 0);
		expect(between(values, 0, 320).length, trace(reset)).toBeGreaterThan(0);
		expect(largestStep(reset), trace(reset)).toBeLessThanOrEqual(40);
		await expect(handle).toHaveAttribute('aria-valuenow', '320');
	});

	test('collapsing and expanding keep the content at its open size, moving with the edge, so its text does not wrap again', async ({
		page
	}) => {
		await tallTerminal(page);
		for (const handle of [detailsHandle(page), terminalHandle(page)]) {
			const panel = await panelOf(handle);
			const group = groupOf(panel);
			await handle.focus();
			const vertical = (await handle.getAttribute('aria-orientation')) === 'horizontal';
			const box = await rect(panel);
			const full = vertical ? box.height : box.width;
			for (const way of ['collapse', 'expand']) {
				const seen = await record(group, split, () => key(page, 'Enter'), 1000);
				const values = lengths(seen);
				const [low, high] = [Math.min(...values), Math.max(...values)];
				const moving = seen.filter(({ value }) => between([value.panel], low, high).length > 0);
				expect(moving.length, `${way}: frames in motion`).toBeGreaterThan(0);
				for (const { value } of moving) {
					expect(Math.abs(value.content - full), `${way}: content length`).toBeLessThanOrEqual(0.5);
					expect(Math.abs(value.offset), `${way}: content start`).toBeLessThanOrEqual(0.5);
				}
			}
		}
	});

	test('the panel that fills grows and shrinks with the panel on every frame, with no gap or overlap', async ({
		page
	}) => {
		await tallTerminal(page);
		for (const handle of [detailsHandle(page), terminalHandle(page)]) {
			const group = groupOf(await panelOf(handle));
			await handle.focus();
			for (const way of ['collapse', 'expand']) {
				const seen = await record(group, split, () => key(page, 'Enter'), 1000);
				const values = lengths(seen);
				const [low, high] = [Math.min(...values), Math.max(...values)];
				expect(between(values, low, high).length, `${way}: frames in motion`).toBeGreaterThan(0);
				for (const { value } of seen) {
					expect(
						Math.abs(value.other + value.line + value.panel - value.group),
						`${way}: lengths add up to the group`
					).toBeLessThanOrEqual(1);
					for (const seam of value.seams) {
						expect(Math.abs(seam), `${way}: seams`).toBeLessThanOrEqual(0.5);
					}
				}
			}
		}
	});

	test('a drag past the collapse point springs shut, and back past the expand point springs open, at most 40px a frame', async ({
		page
	}) => {
		const handle = detailsHandle(page);
		const group = await shell(page);
		await handle.scrollIntoViewIfNeeded();
		const start = center(await rect(handle));
		// Past where the pointer asks for 0px, so the collapsed panel shows no peek.
		const far = { x: start.x + 324, y: start.y };
		const drag = new Drag(handle);

		const seen = await record(
			group,
			split,
			async () => {
				await drag.down(start);
				await drag.through(line(start, far, 27));
				await frames(page, 30);
				await drag.through(line(far, start, 27));
				await frames(page, 30);
				await drag.up();
			},
			300
		);
		const values = lengths(seen);
		const shut = values.indexOf(Math.min(...values));
		expect(values[shut], 'collapsed while held').toBeLessThan(0.5);
		// When the pointer passes the collapse point, at 144px, the edge resists at 288 - 0.3 * 144
		// and the collapsed panel peeks at 0.3 * 144. When it passes the expand point, at 216px, the
		// panel peeks at 0.3 * 216 and opens to 288.
		const shown = trace(seen);
		expect(between(values.slice(0, shut), 44, 245).length, `shut, ${shown}`).toBeGreaterThan(0);
		expect(between(values.slice(shut), 65, 288).length, `open, ${shown}`).toBeGreaterThan(0);
		expect(largestStep(seen), shown).toBeLessThanOrEqual(40);
		expect(values.at(-1)).toBeCloseTo(320, 0);
		await expect(handle).toHaveAttribute('aria-valuenow', '320');
	});

	test('released short of the collapse point, the edge springs back to the minimum without a jump', async ({
		page
	}) => {
		const handle = detailsHandle(page);
		const panel = await panelOf(handle);
		const group = await shell(page);
		await handle.scrollIntoViewIfNeeded();
		const start = center(await rect(handle));
		const drag = new Drag(handle);
		await drag.down(start);
		await drag.through(line(start, { x: start.x + 150, y: start.y }, 19));
		// The pointer asks for 170px: the edge resists at 0.3 of the way under 288.
		const held = 288 - 0.3 * (288 - 170);
		await expect.poll(async () => (await rect(panel)).width).toBeCloseTo(held, 0);

		const seen = await record(group, split, () => drag.up(), 800);
		expectSpring(seen, held, 288, 'release');
		await expect(handle).toHaveAttribute('aria-valuenow', '288');
	});

	test('released while it springs shut, the panel goes on to collapsed without a jump', async ({
		page
	}) => {
		const handle = detailsHandle(page);
		const group = await shell(page);
		await handle.scrollIntoViewIfNeeded();
		const start = center(await rect(handle));
		const near = { x: start.x + 136, y: start.y };
		const drag = new Drag(handle);
		await drag.down(start);
		await drag.through(line(start, near, 17));

		const seen = await record(
			group,
			split,
			async () => {
				// The collapse point is 176px along.
				await drag.through(line(near, { x: start.x + 192, y: start.y }, 7));
				await drag.up();
			},
			1000
		);
		expectSpring(seen, lengths(seen)[0], 0, 'release');
		await expect(handle).toHaveAttribute('aria-valuetext', 'Collapsed');
	});

	test('Enter during a collapse turns it around from where the edge is', async ({ page }) => {
		const handle = detailsHandle(page);
		const panel = await panelOf(handle);
		const group = await shell(page);
		await handle.focus();

		const seen = await record(
			group,
			split,
			async () => {
				await key(page, 'Enter');
				await page.waitForFunction(
					() => document.getElementById('shell-details')!.getBoundingClientRect().width < 200,
					null,
					{ polling: 'raf' }
				);
				await key(page, 'Enter');
			},
			1000
		);
		const values = lengths(seen);
		const turn = values.indexOf(Math.min(...values));
		expect(values[turn], 'turned before it collapsed').toBeGreaterThan(40);
		expect(values[turn]).toBeLessThan(200);
		expectFalling(values.slice(0, turn + 1), 320.5);
		expectSpring(seen.slice(turn), values[turn], 320, 'turned');
		await expect(panel).toHaveAttribute('data-state', 'expanded');
		await expect(handle).toHaveAttribute('aria-valuenow', '320');
	});

	/**
	 * Presses 4px inside the line of the details panel once its width is past `width`, near an end
	 * of a motion, where the edge moves slowly enough for the press to land on the line. Returns the
	 * width the press holds.
	 */
	async function pressWhen(page: Page, drag: Drag, width: number, shrinking: boolean) {
		const at = await page
			.waitForFunction(
				({ width, shrinking }) => {
					const details = document.getElementById('shell-details')!;
					const line = details.previousElementSibling!.getBoundingClientRect();
					const now = details.getBoundingClientRect().width;
					return (shrinking ? now <= width : now >= width)
						? { x: line.left + line.width / 2 - 4, y: line.top + line.height / 2 }
						: null;
				},
				{ width, shrinking },
				{ polling: 'raf' }
			)
			.then((found) => found.jsonValue());
		await drag.down(at!);
		const panel = page.locator('#shell-details');
		const held = (await rect(panel)).width;
		await frames(page, 10);
		expect((await rect(panel)).width, 'the press holds the edge').toBeCloseTo(held, 0);
		return held;
	}

	test('a press during an expand holds the edge, and released without moving it lets the expand go on', async ({
		page,
		browserName
	}) => {
		const handle = detailsHandle(page);
		const panel = await panelOf(handle);
		const group = await shell(page);
		const drag = new Drag(handle);
		await handle.focus();
		await page.keyboard.press('Enter');
		await expect(panel).toHaveAttribute('data-state', 'collapsed');
		await key(page, 'Enter');
		// A mouse lands on the line only near the end of the expand. In WebKit the press goes to the
		// handle from page script, so it comes early and leaves more of the expand for the few frames
		// WebKit draws after the release.
		const held = await pressWhen(page, drag, browserName === 'webkit' ? 4 : 296, false);
		expect(held).toBeLessThan(318);

		const seen = await record(group, split, () => drag.up(), 800);
		expectSpring(seen, held, 320, 'release');
		await expect(panel).toHaveAttribute('data-state', 'expanded');
	});

	test('a click during a collapse holds the edge, and opens the panel from there', async ({
		page
	}) => {
		const handle = detailsHandle(page);
		const panel = await panelOf(handle);
		const group = await shell(page);
		const drag = new Drag(handle);
		await handle.focus();
		await key(page, 'Enter');
		const held = await pressWhen(page, drag, 24, true);
		expect(held).toBeGreaterThan(2);

		const seen = await record(group, split, () => drag.up(), 1000);
		expectSpring(seen, held, 320, 'release');
		await expect(panel).toHaveAttribute('data-state', 'expanded');
	});

	test.describe('reduced motion', () => {
		test.use({ reducedMotion: 'reduce' });

		test('Enter, a click and a drag past the collapse point collapse and expand in one frame', async ({
			page
		}) => {
			const handle = detailsHandle(page);
			const group = await shell(page);
			await handle.focus();
			const shut = await record(group, split, () => key(page, 'Enter'), 400);
			expect(between(lengths(shut), 0, 320), 'Enter').toEqual([]);
			expect(lengths(shut).at(-1)).toBeLessThan(0.5);

			const drag = new Drag(handle);
			const opened = await record(
				group,
				split,
				async () => {
					await drag.down(await collapsedLine(handle));
					await drag.up();
				},
				400
			);
			expect(between(lengths(opened), 0, 320), 'click').toEqual([]);
			expect(lengths(opened).at(-1)).toBeCloseTo(320, 0);

			await handle.scrollIntoViewIfNeeded();
			const start = center(await rect(handle));
			const dragged = await record(
				group,
				split,
				async () => {
					await drag.down(start);
					await drag.through(line(start, { x: start.x + 324, y: start.y }, 27));
					await drag.up();
				},
				400
			);
			// The edge follows the pointer down to the minimum and holds there. Past the collapse point,
			// at 144px, the collapsed panel peeks at 0.3 of the pointer's 144px and less.
			expect(between(lengths(dragged), 44, 288), 'drag').toEqual([]);
			expect(lengths(dragged).at(-1)).toBeLessThan(0.5);
			await expect(handle).toHaveAttribute('aria-valuetext', 'Collapsed');
		});
	});
});

test.describe('narrow screen', () => {
	test.use({ viewport: { width: 900, height: 720 } });

	test('the details open as a sheet that Escape closes', async ({ page }) => {
		await open(page, '/resizable');
		const region = example(page, 'App shell');
		await expect(region.getByRole('separator', { name: 'Resize details' })).toBeHidden();

		const toggle = region.getByRole('button', { name: 'Toggle details' });
		await toggle.click();
		const sheet = page.getByRole('dialog', { name: 'Details' });
		await expect(sheet).toBeVisible();
		await expect(sheet.getByRole('tab', { name: 'Files' })).toBeFocused();

		await page.keyboard.press('Escape');
		await expect(sheet).toBeHidden();
		await expect(toggle).toBeFocused();
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	});
});

test(
	'a finger drags the handle without scrolling the page',
	{ tag: '@touch' },
	async ({ page }) => {
		await open(page, '/resizable');
		const handle = terminalHandle(page);
		const panel = await panelOf(handle);
		await handle.scrollIntoViewIfNeeded();
		const scroll = await scrolls(handle);
		const before = (await rect(panel)).height;
		const line = center(await rect(handle));

		const touch = await Finger.on(page);
		await touch.down(line);
		await touch.move({ x: line.x, y: line.y - 40 }, { steps: 10, pace: 0 });
		await expect.poll(async () => (await rect(panel)).height - before).toBeCloseTo(40, 0);
		await touch.up();

		await expect(stateNote(page)).toHaveText('Terminal state: expanded');
		expect(await scrolls(handle)).toBe(scroll);
		expect(await value(handle)).toBeGreaterThan(35);
	}
);

test('a finger collapses the panel, and a tap opens it', { tag: '@touch' }, async ({ page }) => {
	await open(page, '/resizable');
	const handle = terminalHandle(page);
	await handle.scrollIntoViewIfNeeded();
	const scroll = await scrolls(handle);
	const line = center(await rect(handle));

	const touch = await Finger.on(page);
	await touch.down(line);
	await touch.move({ x: line.x, y: line.y + 120 }, { steps: 10, pace: 0 });
	await touch.up();
	await expect(stateNote(page)).toHaveText('Terminal state: collapsed');
	expect(await scrolls(handle)).toBe(scroll);

	const collapsed = center(await rect(handle));
	await page.touchscreen.tap(collapsed.x, collapsed.y);
	await expect(stateNote(page)).toHaveText('Terminal state: expanded');
	await expect(handle).toHaveAttribute('aria-valuenow', '35');
});

test(
	'on a coarse pointer the hit area reaches 12px past the line',
	{ tag: '@touch' },
	async ({ page }) => {
		await open(page, '/resizable');
		expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
		const handle = terminalHandle(page);
		const panel = await panelOf(handle);
		await handle.scrollIntoViewIfNeeded();
		const before = (await rect(panel)).height;
		const line = center(await rect(handle));

		const touch = await Finger.on(page);
		await touch.down({ x: line.x, y: line.y + 10 });
		await touch.move({ x: line.x, y: line.y - 30 }, { steps: 10, pace: 0 });
		await touch.up();
		await expect.poll(async () => (await rect(panel)).height - before).toBeCloseTo(40, 0);
	}
);

test(
	'a second finger is ignored, and a cancelled touch ends the drag where it is',
	{ tag: '@touch' },
	async ({ page }) => {
		await open(page, '/resizable');
		const handle = terminalHandle(page);
		const panel = await panelOf(handle);
		await handle.scrollIntoViewIfNeeded();
		const before = (await rect(panel)).height;
		const line = center(await rect(handle));
		const other = { x: line.x - 80, y: line.y + 100 };
		const cdp = await page.context().newCDPSession(page);
		const send = (
			type: 'touchStart' | 'touchMove' | 'touchCancel',
			points: { x: number; y: number; id: number }[]
		) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });

		await send('touchStart', [{ x: line.x, y: line.y, id: 0 }]);
		for (let i = 1; i <= 6; i++) await send('touchMove', [{ x: line.x, y: line.y - i * 5, id: 0 }]);
		await send('touchStart', [
			{ x: line.x, y: line.y - 30, id: 0 },
			{ ...other, id: 1 }
		]);
		for (let i = 1; i <= 6; i++) {
			await send('touchMove', [
				{ x: line.x, y: line.y - 30, id: 0 },
				{ x: other.x, y: other.y + i * 15, id: 1 }
			]);
		}
		await expect.poll(async () => (await rect(panel)).height - before).toBeCloseTo(30, 0);

		await send('touchCancel', []);
		await expect(stateNote(page)).toHaveText('Terminal state: expanded');
		await expect.poll(async () => (await rect(panel)).height - before).toBeCloseTo(30, 0);
		await expect.poll(() => value(handle)).toBeGreaterThan(35);
	}
);
