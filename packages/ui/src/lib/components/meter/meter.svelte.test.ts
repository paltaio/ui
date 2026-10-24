import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame, slot, wait } from '../shared.test.utils.js';
import { near, rect, resolve } from '../style.test.utils.js';
import MeterHarness from './MeterHarness.test.svelte';
import ProgressHarness from './ProgressHarness.test.svelte';

type Kind = 'meter' | 'progress';

const root = () => page.getByTestId('root').element() as HTMLElement;
const fill = (kind: Kind) => slot(`${kind}-fill`);
const text = (kind: Kind) => slot(`${kind}-text`);

/**
 * The part of the fill that the track shows, in viewport coordinates, and the track's box. The
 * width is 0 when no fill shows.
 */
function shown(kind: Kind) {
	const track = rect(root());
	const node = fill(kind);
	const box = rect(node);
	const left = Math.max(track.left, box.left);
	const right = Math.min(track.right, box.right);
	const visible = node.checkVisibility({ opacityProperty: true, visibilityProperty: true });
	return { track, left, right, width: visible ? Math.max(0, right - left) : 0 };
}

const sweep = (kind: Kind) =>
	fill(kind)
		.getAnimations()
		.filter((animation): animation is CSSAnimation => animation instanceof CSSAnimation);

test('renders a block div with its parts, class, ref and other attributes, and keeps its own role and value attributes', async () => {
	await render(MeterHarness, {
		extra: { role: 'img', 'aria-valuenow': '7', 'aria-valuetext': 'seven', 'data-row': 'r1' }
	});
	const node = root();

	expect(node.tagName).toBe('DIV');
	expect(getComputedStyle(node).display).toBe('block');
	expect(node.dataset.slot).toBe('meter');
	expect(node.dataset.row).toBe('r1');
	expect(node.classList.contains('extra')).toBe(true);
	await expect.element(page.getByTestId('ref')).toHaveTextContent('DIV');
	expect(node.getAttribute('role')).toBe('meter');
	expect(node.getAttribute('aria-valuenow')).toBe('38.4');
	expect(node.getAttribute('aria-valuetext')).toBe('38%');
	expect([...node.children]).toEqual([fill('meter'), text('meter')]);
});

test('a meter clamps its value to the range, in its attributes and its fill', async () => {
	const cases = [
		{ props: { value: 612, max: 500 }, now: '500', min: '0', max: '500', fraction: 1 },
		{ props: { value: -3 }, now: '0', min: '0', max: '100', fraction: 0 },
		{ props: { value: Number.NaN, min: 10 }, now: '10', min: '10', max: '100', fraction: 0 },
		{ props: { value: 5, min: 10, max: 10 }, now: '10', min: '10', max: '10', fraction: 0 }
	];
	for (const { props, now, min, max, fraction } of cases) {
		const what = JSON.stringify(props);
		const { unmount } = await render(MeterHarness, props);
		const node = root();
		const bar = shown('meter');

		expect(node.getAttribute('aria-valuenow'), what).toBe(now);
		expect(node.getAttribute('aria-valuemin'), what).toBe(min);
		expect(node.getAttribute('aria-valuemax'), what).toBe(max);
		expect(node.getAttribute('aria-valuetext'), what).toBe(fraction === 1 ? '100%' : '0%');
		expect(node.hasAttribute('data-empty'), what).toBe(fraction === 0);
		near(bar.width, bar.track.width * fraction, `${what}: fill`);
		if (fraction > 0) near(bar.left, bar.track.left, `${what}: fill start`);
		await unmount();
	}
});

test('a progress bar clamps its value to 0 and max, takes NaN as no value, and states loading or complete', async () => {
	const cases = [
		{ props: { value: 7, max: 5 }, state: 'complete', now: '5', empty: false },
		{ props: { value: 2, max: 5 }, state: 'loading', now: '2', empty: false },
		{ props: { value: -1, max: 100 }, state: 'loading', now: '0', empty: true },
		{ props: { value: Number.NaN, max: 100 }, state: 'indeterminate', now: null, empty: false }
	];
	for (const { props, state, now, empty } of cases) {
		const what = JSON.stringify(props);
		const { unmount } = await render(ProgressHarness, props);
		const node = root();

		expect(node.getAttribute('role'), what).toBe('progressbar');
		expect(node.dataset.slot, what).toBe('progress');
		expect(node.dataset.state, what).toBe(state);
		expect(node.getAttribute('aria-valuenow'), what).toBe(now);
		expect(node.getAttribute('aria-valuemin'), what).toBe('0');
		expect(node.getAttribute('aria-valuemax'), what).toBe(String(props.max));
		expect(node.hasAttribute('data-empty'), what).toBe(empty);
		await unmount();
	}
});

test('the fill shows the fraction of the range from the inline start, as wide as the track, mirrored in rtl', async () => {
	for (const dir of ['ltr', 'rtl'] as const) {
		const { unmount } = await render(MeterHarness, { dir, value: 58, min: 20, max: 120 });
		const bar = shown('meter');

		near(rect(fill('meter')).width, bar.track.width, `${dir}: fill width`);
		near(bar.width, bar.track.width * 0.38, `${dir}: shown fill`);
		if (dir === 'ltr') near(bar.left, bar.track.left, `${dir}: fill start`);
		else near(bar.right, bar.track.right, `${dir}: fill start`);
		await unmount();
	}
});

test('the value text defaults to a whole percent in the Config locale, and valueText replaces it', async () => {
	const german = new Intl.NumberFormat('de', {
		style: 'percent',
		maximumFractionDigits: 0
	}).format(0.384);
	expect(german).not.toBe('38%');

	const { rerender } = await render(MeterHarness, { value: 38.4 });
	expect(root().getAttribute('aria-valuetext')).toBe('38%');
	expect(text('meter').textContent).toBe('38%');

	await rerender({ locale: 'de' });
	await expect.poll(() => root().getAttribute('aria-valuetext')).toBe(german);
	expect(text('meter').textContent).toBe(german);

	await rerender({ valueText: '38,400 of 100,000 tokens' });
	await expect.poll(() => root().getAttribute('aria-valuetext')).toBe('38,400 of 100,000 tokens');
	expect(text('meter').textContent).toBe('38,400 of 100,000 tokens');
});

test('a bar is named by label or by the element aria-labelledby points to, and its value text is not in the name', async () => {
	const { unmount } = await render(MeterHarness, { label: 'Weekly limit' });
	await expect
		.element(page.getByRole('meter', { name: 'Weekly limit', exact: true }))
		.toBeInTheDocument();
	await unmount();

	const second = await render(MeterHarness, { label: 'Context', labelledby: true });
	await expect
		.element(page.getByRole('meter', { name: 'Context', exact: true }))
		.toBeInTheDocument();
	await second.unmount();

	await render(ProgressHarness, { label: 'Exporting logs', value: 3, max: 5, labelledby: true });
	await expect
		.element(page.getByRole('progressbar', { name: 'Exporting logs', exact: true }))
		.toBeInTheDocument();
});

test('the bar holds its value text as hidden, presentational text that assistive technology can reach', async () => {
	for (const [kind, harness] of [
		['meter', MeterHarness],
		['progress', ProgressHarness]
	] as const) {
		const { unmount } = await render(harness, { value: 38.4 });
		const node = text(kind);

		expect(node.parentElement, kind).toBe(root());
		expect(node.getAttribute('role'), kind).toBe('presentation');
		expect(node.textContent, kind).toBe(root().getAttribute('aria-valuetext'));
		expect(node.checkVisibility(), kind).toBe(true);
		expect(node.closest('[aria-hidden="true"]'), kind).toBeNull();
		expect(rect(node).width, kind).toBeLessThanOrEqual(1);
		expect(rect(node).height, kind).toBeLessThanOrEqual(1);
		await unmount();
	}
});

test('an indeterminate bar has no value attributes, reads the loading message and sweeps, and takes the value attributes once it has a value', async () => {
	const { rerender } = await render(ProgressHarness, { valueText: '3 of 5 steps' });
	const node = root();

	expect(node.dataset.state).toBe('indeterminate');
	expect(node.hasAttribute('aria-valuenow')).toBe(false);
	expect(node.hasAttribute('aria-valuetext')).toBe(false);
	expect(text('progress').textContent).toBe('Loading');
	expect(sweep('progress').map((animation) => animation.playState)).toEqual(['running']);

	await rerender({ value: 40 });
	await expect.poll(() => node.getAttribute('aria-valuenow')).toBe('40');
	expect(node.dataset.state).toBe('loading');
	expect(node.getAttribute('aria-valuetext')).toBe('3 of 5 steps');
});

test('an indeterminate bar given a value shows it in the next frame, with no animation out of the sweep', async () => {
	const { component } = await render(ProgressHarness);
	await wait(1000);

	// Nothing reads style or layout between the change and the frame: a read there settles the
	// fill at its value and hides the bug.
	component.set(20);
	await frame();
	const running = fill('progress')
		.getAnimations()
		.map((animation) =>
			animation instanceof CSSTransition
				? `transition of ${animation.transitionProperty}`
				: animation instanceof CSSAnimation
					? `animation ${animation.animationName}`
					: 'script animation'
		);
	expect(running).toEqual([]);
	const bar = shown('progress');
	near(bar.width, bar.track.width * 0.2, 'shown fill');
	near(bar.left, bar.track.left, 'fill start');
});

test('the indeterminate fill sweeps toward the inline end, mirrored in rtl', async () => {
	for (const dir of ['ltr', 'rtl'] as const) {
		const { unmount } = await render(ProgressHarness, { dir });
		const [animation] = sweep('progress');
		const duration = Number(animation.effect?.getComputedTiming().duration);
		const middle = () => {
			const box = rect(fill('progress'));
			return (box.left + box.right) / 2;
		};

		animation.pause();
		animation.currentTime = duration * 0.25;
		const early = middle();
		animation.currentTime = duration * 0.75;
		const late = middle();
		if (dir === 'ltr') expect(late, dir).toBeGreaterThan(early);
		else expect(late, dir).toBeLessThan(early);
		await unmount();
	}
});

test('a tone sets data-tone and the fill color, neutral by default, and a progress bar fills with the progress color', async () => {
	const { rerender, unmount } = await render(MeterHarness);
	const tokens = {
		neutral: '--palta-color-content-tertiary',
		warning: '--palta-color-status-warning',
		danger: '--palta-color-status-danger'
	};
	const colors = new Set<string>();

	for (const tone of ['neutral', 'warning', 'danger'] as const) {
		if (tone !== 'neutral') await rerender({ tone });
		await expect.poll(() => root().dataset.tone).toBe(tone);
		const color = resolve(`var(${tokens[tone]})`, root());
		expect(getComputedStyle(fill('meter')).backgroundColor, tone).toBe(color);
		colors.add(color);
	}
	expect(colors.size).toBe(3);
	await unmount();

	await render(ProgressHarness, { value: 40 });
	expect(getComputedStyle(fill('progress')).backgroundColor).toBe(
		resolve('var(--palta-color-progress)', root())
	);
	expect(root().hasAttribute('data-tone')).toBe(false);
});

test('a small value shows a dot as long as the bar is thick, at the inline start, and 0 shows no fill', async () => {
	const { rerender } = await render(MeterHarness, { value: 0.2, thickness: '6px' });
	const small = shown('meter');

	near(small.track.height, 6, 'track thickness');
	expect(Math.abs(small.width - 6), `dot length ${small.width}`).toBeLessThanOrEqual(0.5);
	near(small.left, small.track.left, 'dot start');
	expect(root().hasAttribute('data-empty')).toBe(false);

	await rerender({ value: 0 });
	await expect.poll(() => root().hasAttribute('data-empty')).toBe(true);
	await expect.poll(() => shown('meter').width).toBe(0);
});

test('no part of a meter or a progress bar is a live region or focusable', async () => {
	for (const harness of [MeterHarness, ProgressHarness]) {
		const { unmount } = await render(harness, { value: 40 });
		const node = root();
		const what = node.dataset.slot;

		for (const part of [node, ...node.querySelectorAll('*')]) {
			expect(part.hasAttribute('aria-live'), what).toBe(false);
			expect(part.hasAttribute('tabindex'), what).toBe(false);
			expect(['status', 'alert', 'log'], what).not.toContain(part.getAttribute('role'));
		}
		await unmount();
	}
});
