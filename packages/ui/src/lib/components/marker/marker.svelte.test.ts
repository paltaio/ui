import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { expectNoAxe } from '../axe.test.utils.js';
import { slot } from '../shared.test.utils.js';
import { contentBox, forcedColors, near, rect, resolve } from '../style.test.utils.js';
import MarkerHarness from './MarkerHarness.test.svelte';

const root = () => page.getByTestId('root').element() as HTMLElement;
const content = () => slot('marker-content');

/** The boxes of the lines of text inside an element, top line first, one per line. */
function lines(element: Element) {
	const range = document.createRange();
	range.selectNodeContents(element);
	const boxes = [...range.getClientRects()]
		.filter((box) => box.width > 0)
		.sort((a, b) => a.top - b.top);
	return boxes.filter((box, index) => index === 0 || box.top - boxes[index - 1].top > 2);
}

const middle = (box: { top: number; bottom: number }) => (box.top + box.bottom) / 2;

/**
 * The red runs of a screenshot of `element`, left to right, in viewport coordinates: the columns
 * where red covers at least half a pixel, and the height at the middle of the red in them.
 */
async function redRuns(element: HTMLElement) {
	const base64 = await page.screenshot({ element, save: false });
	const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
	const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
	const canvas = document.createElement('canvas');
	canvas.width = bitmap.width;
	canvas.height = bitmap.height;
	const context = canvas.getContext('2d');
	if (!context) throw new Error('no 2d context');
	context.drawImage(bitmap, 0, 0);
	const { data, width, height } = context.getImageData(0, 0, bitmap.width, bitmap.height);
	const box = rect(element);
	const scale = width / box.width;

	const runs: { left: number; right: number; middle: number }[] = [];
	let run: { start: number; end: number; weight: number; moment: number } | null = null;
	for (let x = 0; x <= width; x++) {
		let weight = 0;
		let moment = 0;
		for (let y = 0; x < width && y < height; y++) {
			const i = (y * width + x) * 4;
			const red = Math.max(0, data[i] - Math.max(data[i + 1], data[i + 2])) / 255;
			weight += red;
			moment += red * (y + 0.5);
		}
		if (weight >= 0.5) {
			run ??= { start: x, end: x, weight: 0, moment: 0 };
			run.end = x;
			run.weight += weight;
			run.moment += moment;
		} else if (run) {
			runs.push({
				left: box.left + run.start / scale,
				right: box.left + (run.end + 1) / scale,
				middle: box.top + run.moment / run.weight / scale
			});
			run = null;
		}
	}
	return runs;
}

const longNote =
	'Context compacted: the earlier turns were summarized to fit the window, and the summary stands in for them from here on.';
const longLabel =
	'Earlier in this session, before the model was switched and the context was compacted';

test('renders a div with its slots, its variant and tone, the attributes it is given, and the icon only when set', async () => {
	const { rerender } = await render(MarkerHarness);
	const node = root();

	expect(node.tagName).toBe('DIV');
	expect(node.dataset.slot).toBe('marker');
	expect(node.dataset.variant).toBe('note');
	expect(node.dataset.tone).toBe('neutral');
	expect(node.dataset.message).toBe('m-41');
	expect(node.classList.contains('extra')).toBe(true);
	await expect.element(page.getByTestId('ref')).toHaveTextContent('DIV');
	expect(content().textContent?.trim()).toBe('Session resumed');
	expect(node.querySelector('[data-slot="marker-icon"]')).toBeNull();

	await rerender({ icon: true });
	await expect.poll(() => root().querySelector('[data-slot="marker-icon"]')).not.toBeNull();
	expect(slot('marker-icon').querySelector('svg')).not.toBeNull();
});

test('a divider gives the root and the text no role, live region or name, and the text is read', async () => {
	await render(MarkerHarness, { variant: 'divider', text: 'Today' });
	const text = page.getByText('Today');

	for (const node of [root(), content()]) {
		for (const attribute of ['role', 'aria-live', 'aria-label', 'aria-labelledby']) {
			expect(node.hasAttribute(attribute), attribute).toBe(false);
		}
	}
	await expect.element(text).toBeVisible();
	expect(text.element().closest('[aria-hidden="true"]')).toBeNull();
	expect(page.getByRole('separator').query()).toBeNull();
	expect(page.getByRole('status').query()).toBeNull();
});

test('level makes the text a heading of that level, and without it the text is no heading', async () => {
	const { rerender } = await render(MarkerHarness, { variant: 'divider', level: 3, text: 'Today' });

	await expect
		.element(page.getByRole('heading', { level: 3, name: 'Today', exact: true }))
		.toBeInTheDocument();
	expect(root().hasAttribute('role')).toBe(false);

	await rerender({ level: undefined });
	await expect.poll(() => content().hasAttribute('role')).toBe(false);
	expect(content().hasAttribute('aria-level')).toBe(false);
	expect(page.getByRole('heading').query()).toBeNull();
});

test('the icon is hidden from assistive technology and takes the tone color; the text does not', async () => {
	const { rerender } = await render(MarkerHarness, { icon: true, tone: 'danger' });
	const svg = slot('marker-icon').querySelector('svg');
	if (!svg) throw new Error('no icon');

	expect(root().dataset.tone).toBe('danger');
	expect(slot('marker-icon').getAttribute('aria-hidden')).toBe('true');
	expect(getComputedStyle(svg).color).toBe(resolve('var(--palta-color-status-danger)', root()));
	const text = getComputedStyle(content()).color;

	await rerender({ tone: 'neutral' });
	await expect.poll(() => root().dataset.tone).toBe('neutral');
	expect(getComputedStyle(content()).color).toBe(text);

	await rerender({ tone: 'progress' });
	await expect.poll(() => root().dataset.tone).toBe('progress');
	expect(getComputedStyle(svg).color).toBe(resolve('var(--palta-color-status-progress)', root()));
});

test('a divider draws its lines with pseudo-elements, adding no element, and a note draws none', async () => {
	const { rerender } = await render(MarkerHarness, { variant: 'divider', paint: true });

	expect([...root().children]).toEqual([content()]);
	expect(getComputedStyle(root(), '::before').content).not.toBe('none');
	expect(getComputedStyle(root(), '::after').content).not.toBe('none');

	await rerender({ variant: 'note' });
	await expect.poll(() => root().dataset.variant).toBe('note');
	expect(await redRuns(root())).toEqual([]);
});

test('a divider centers its label between two matching lines at the height of its first line, mirrored in rtl', async () => {
	const spacing: Record<string, { gap: number; inset: number }> = {};
	for (const dir of ['ltr', 'rtl'] as const) {
		const { unmount } = await render(MarkerHarness, {
			dir,
			variant: 'divider',
			text: longLabel,
			paint: true
		});
		const box = rect(root());
		const label = rect(content());
		const first = middle(lines(content())[0]);
		const runs = await redRuns(root());

		expect(lines(content()).length, `${dir}: the label wraps`).toBeGreaterThan(1);
		expect(runs.length, `${dir}: two lines`).toBe(2);
		const [left, right] = runs;
		expect(left.right, `${dir}: left line clear of the label`).toBeLessThanOrEqual(
			label.left + 0.5
		);
		expect(right.left, `${dir}: right line clear of the label`).toBeGreaterThanOrEqual(
			label.right - 0.5
		);
		near(left.right - left.left, right.right - right.left, `${dir}: line lengths`);
		near(label.left - left.right, right.left - label.right, `${dir}: gaps to the label`);
		near(left.left - box.left, box.right - right.right, `${dir}: insets from the edges`);
		near(left.middle, first, `${dir}: left line on the first line of the label`);
		near(right.middle, first, `${dir}: right line on the first line of the label`);
		spacing[dir] = { gap: label.left - left.right, inset: left.left - box.left };
		await unmount();
	}
	near(spacing.rtl.gap, spacing.ltr.gap, 'gap in rtl and ltr');
	near(spacing.rtl.inset, spacing.ltr.inset, 'inset in rtl and ltr');
});

test('a long divider label wraps within 70% of the row, near its full width', async () => {
	await render(MarkerHarness, { variant: 'divider', text: longLabel });
	const row = contentBox(root()).width;
	const label = rect(content()).width;

	expect(lines(content()).length).toBeGreaterThan(1);
	expect(label).toBeLessThanOrEqual(row * 0.7 + 0.5);
	expect(label).toBeGreaterThan(row * 0.5);
});

test('a wrapped note starts every line under the start of its text, with the icon beside the first line', async () => {
	await render(MarkerHarness, { icon: true, text: longNote });
	const icon = rect(slot('marker-icon'));
	const rows = lines(content());

	expect(rows.length).toBeGreaterThan(1);
	for (const [index, row] of rows.entries()) {
		near(row.left, rows[0].left, `line ${index + 1} start`);
		expect(row.left, `line ${index + 1} clear of the icon`).toBeGreaterThanOrEqual(
			icon.right - 0.5
		);
	}
	const iconMiddle = middle(icon);
	expect(iconMiddle).toBeGreaterThanOrEqual(rows[0].top);
	expect(iconMiddle).toBeLessThanOrEqual(rows[0].bottom);
});

test('a note spans its row with no outer margin, its text in line with the text of a bubble message, in both directions', async () => {
	for (const dir of ['ltr', 'rtl'] as const) {
		const { unmount } = await render(MarkerHarness, { dir, transcript: true });
		const column = contentBox(page.getByTestId('column').element());
		const box = rect(root());
		const bubble = contentBox(slot('message-body'));
		const text = lines(content())[0];

		near(box.left, column.left, `${dir}: left edge`);
		near(box.right, column.right, `${dir}: right edge`);
		near(box.top, rect(page.getByTestId('message').element()).bottom, `${dir}: top edge`);
		near(box.bottom, rect(page.getByTestId('after').element()).top, `${dir}: bottom edge`);
		if (dir === 'ltr') near(text.left, bubble.left, 'ltr: text start');
		else near(text.right, bubble.right, 'rtl: text start');
		await unmount();
	}
});

test('a heading divider has no axe violations on the base and card surfaces, in every theme', async () => {
	await expectNoAxe(
		MarkerHarness,
		[
			{ surface: 'base', variant: 'divider', level: 3, text: 'Today' },
			{ surface: 'card', variant: 'divider', level: 3, text: 'Today' }
		],
		{ contrast: true }
	);
});

test('in forced colors the lines of a divider are CanvasText', async (context) => {
	const system = await forcedColors(context);
	await render(MarkerHarness, { variant: 'divider', text: 'Today' });

	for (const pseudo of ['::before', '::after']) {
		expect(getComputedStyle(root(), pseudo).backgroundColor, pseudo).toBe(system('CanvasText'));
	}
});
