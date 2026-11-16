import type { ComponentProps } from 'svelte';
import { expect, onTestFinished, test } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame } from '../shared.test.utils.js';
import { seek, unregister } from '../style.test.utils.js';
import {
	expectOn,
	expectUnder,
	indicator,
	list,
	offset,
	rect,
	state,
	tab,
	tabIn,
	transitions
} from './tabs.test.utils.js';
import TabsHarness from './TabsHarness.test.svelte';

async function running() {
	await expect.poll(() => transitions().length).toBeGreaterThan(0);
	const animations = transitions();
	for (const animation of animations) animation.pause();
	return animations;
}

function finishAll() {
	for (const animation of transitions()) animation.finish();
}

const left = () => rect(indicator()).left;

test('the line sits under the selected tab from the first render, and follows a change', async () => {
	await render(TabsHarness, { duration: 5000 });
	await expectUnder('Files');
	expect(transitions()).toEqual([]);

	await tab('Event log').click();
	await running();
	finishAll();
	await expectUnder('Event log');
});

test('switching tabs moves no tab and no panel, during the slide or after it', async () => {
	await render(TabsHarness, { duration: 5000 });
	const tabs = page.getByRole('tab').elements();
	const layout = () => [
		...tabs.map((node) => rect(node).toJSON()),
		rect(list().element()).toJSON(),
		rect(page.getByRole('tabpanel').element()).top
	];
	const resting = layout();

	await tab('Terminal').click();
	seek(await running(), 0.5);
	expect(layout()).toEqual(resting);
	finishAll();
	await tab('Event log').click();
	finishAll();
	expect(layout()).toEqual(resting);
});

test('the line slides with transforms only, and a new change continues from where it is', async () => {
	await render(TabsHarness, { duration: 1000, easing: 'linear' });
	const start = left();

	await tab('Terminal').click();
	const slide = await running();
	expect(new Set(slide.map((animation) => animation.transitionProperty))).toEqual(
		new Set(['translate', 'scale'])
	);
	for (const animation of slide) {
		expect(animation.effect?.getComputedTiming().duration).toBe(1000);
		expect(animation.effect?.getComputedTiming().easing).toBe('linear');
	}
	seek(slide, 0.5);
	const midway = left();
	const end = rect(tab('Terminal').element()).left;
	expect(midway).toBeGreaterThan(start + 1);
	expect(midway).toBeLessThan(end - 1);

	await tab('Event log').click();
	await expect.poll(() => transitions().some((animation) => !slide.includes(animation))).toBe(true);
	const next = await running();
	seek(next, 0);
	expect(left()).toBeCloseTo(midway, 0);
	finishAll();
	await expectUnder('Event log');
});

test('the segmented pill slides its position and its size', async () => {
	await render(TabsHarness, { variant: 'segmented', duration: 1000 });

	await tab('Event log').click();
	const slide = await running();
	const properties = slide.map((animation) => animation.transitionProperty);
	expect(properties).toContain('translate');
	for (const property of properties) {
		expect(['translate', 'inline-size', 'block-size', 'width', 'height']).toContain(property);
	}
	finishAll();
	await expectOn('Event log');
});

/** The two edges of the glide pill, in pixels from the start of the list along its axis. */
function pill() {
	const style = getComputedStyle(indicator());
	return {
		start: parseFloat(style.getPropertyValue('--palta-tabs-pill-start')),
		end: parseFloat(style.getPropertyValue('--palta-tabs-pill-end'))
	};
}

const vertical = () => list().element().getAttribute('aria-orientation') === 'vertical';

/** Where the pill rests on a tab. */
function on(name: string) {
	const node = tab(name).element() as HTMLElement;
	const [at, size] = vertical()
		? [node.offsetTop, node.offsetHeight]
		: [node.offsetLeft, node.offsetWidth];
	return { start: at, end: at + size };
}

function viewport() {
	const node = list().element().closest<HTMLElement>('[data-slot="scroll-area-viewport"]');
	if (!node) throw new Error('the glide does not scroll');
	return node;
}

/** The scroll position of the track along the axis of the list. */
const scrolled = (node: HTMLElement) => (vertical() ? node.scrollTop : node.scrollLeft);
const range = (node: HTMLElement) =>
	vertical() ? node.scrollHeight - node.clientHeight : node.scrollWidth - node.clientWidth;

/** How far the middle of the tab is from the middle of the track. */
function offCenter(name: string) {
	const track = rect(viewport());
	const target = rect(tab(name).element());
	return vertical()
		? Math.abs(target.top + target.height / 2 - (track.top + track.height / 2))
		: Math.abs(target.left + target.width / 2 - (track.left + track.width / 2));
}

/** The new animations on the indicator once a change has started `edges` of the pill, paused. */
async function paused(before: Animation[] = [], edges = 2) {
	await expect
		.poll(
			() =>
				indicator()
					.getAnimations()
					.filter((animation) => !before.includes(animation) && animation instanceof CSSTransition)
					.length
		)
		.toBeGreaterThanOrEqual(edges);
	const animations = indicator()
		.getAnimations()
		.filter((animation) => !before.includes(animation));
	for (const animation of animations) animation.pause();
	return animations;
}

/** Puts every paused animation at the same time on their shared timeline. */
async function at(animations: Animation[], time: number) {
	for (const animation of animations) animation.currentTime = time;
	await frame();
	await frame();
}

/**
 * The outermost tab with at least 6px inside the track on one side, and the fraction along it of
 * the middle of the part that shows.
 */
function edgeTab(toward: 'start' | 'end') {
	const sides = (box: DOMRect) =>
		vertical() ? { low: box.top, high: box.bottom } : { low: box.left, high: box.right };
	const track = sides(rect(viewport()));
	const showing = (page.getByRole('tab').elements() as HTMLElement[]).filter((element) => {
		const box = sides(rect(element));
		return Math.min(box.high, track.high) - Math.max(box.low, track.low) >= 6;
	});
	const target = toward === 'start' ? showing[0] : showing.at(-1);
	if (!target) throw new Error('no tab shows in the track');
	const box = sides(rect(target));
	const middle = (Math.max(box.low, track.low) + Math.min(box.high, track.high)) / 2;
	return { target, point: (middle - box.low) / (box.high - box.low) };
}

/** A row of twelve tabs wider than its track, and a column of them taller than its track. */
const axes = [
	{ axis: 'horizontal', props: {}, next: '{ArrowRight}' },
	{ axis: 'vertical', props: { orientation: 'vertical', height: '160px' }, next: '{ArrowDown}' }
] as const;

/**
 * Renders the glide harness once the fonts have loaded, so tab sizes read before a change hold
 * after it.
 */
async function renderGlide(props: Partial<ComponentProps<typeof TabsHarness>>) {
	const screen = await render(TabsHarness, { variant: 'glide', many: true, ...props });
	await document.fonts.load(getComputedStyle(tab('host-01').element()).font);
	await frame();
	await frame();
	return screen;
}

const leadCases = {
	horizontal: [
		{ dir: 'ltr', from: 'host-02', to: 'host-04', leads: 'end', trails: 'start' },
		{ dir: 'ltr', from: 'host-04', to: 'host-02', leads: 'start', trails: 'end' },
		{ dir: 'rtl', from: 'host-02', to: 'host-04', leads: 'start', trails: 'end' }
	],
	// Text direction leaves the block axis alone.
	vertical: [
		{ dir: 'ltr', from: 'host-02', to: 'host-04', leads: 'end', trails: 'start' },
		{ dir: 'ltr', from: 'host-04', to: 'host-02', leads: 'start', trails: 'end' },
		{ dir: 'rtl', from: 'host-02', to: 'host-04', leads: 'end', trails: 'start' }
	]
} as const;

const methods = ['pointer', 'keyboard'] as const;

for (const { axis, props, next } of axes) {
	test(`the ${axis} glide pill leads with the edge it moves toward, both ways`, async () => {
		for (const { dir, from, to, leads, trails } of leadCases[axis]) {
			const { unmount, rerender } = await renderGlide({
				...props,
				dir,
				value: from,
				duration: 1000
			});
			const rest = pill();
			const goal = on(to);
			await rerender({ value: to });
			const animations = await paused();
			await at(animations, 150);
			const now = pill();
			const share = (edge: 'start' | 'end') => (now[edge] - rest[edge]) / (goal[edge] - rest[edge]);
			expect(share(leads), `${dir} ${from} to ${to}`).toBeGreaterThan(share(trails) * 1.5);
			await unmount();
		}
	});

	test(`the ${axis} glide centers the selected tab and clamps at its ends, in both directions`, async () => {
		for (const dir of ['ltr', 'rtl'] as const) {
			const { rerender, unmount } = await renderGlide({ ...props, dir, value: 'host-01' });
			const node = viewport();
			// A right-to-left row scrolls toward negative offsets.
			const position = () => Math.abs(scrolled(node));
			const max = range(node);
			expect(max).toBeGreaterThan(0);
			expect(position()).toBe(0);

			await rerender({ value: 'host-06' });
			await expect.poll(() => offCenter('host-06')).toBeLessThan(1);
			await rerender({ value: 'host-12' });
			await expect.poll(position).toBeCloseTo(max, 0);
			const last = rect(tab('host-12').element());
			const track = rect(node);
			if (vertical()) expect(last.bottom).toBeLessThanOrEqual(track.bottom);
			else if (dir === 'ltr') expect(last.right).toBeLessThanOrEqual(track.right);
			else expect(last.left).toBeGreaterThanOrEqual(track.left);
			await rerender({ value: 'host-02' });
			await expect.poll(position).toBe(0);
			await unmount();
		}
	});

	test(`the ${axis} glide ends fade only while the tabs go on past them, and change during the slide`, async () => {
		const { rerender } = await renderGlide({ ...props, value: 'host-01', duration: 1000 });
		const node = viewport();
		const area = node.parentElement as HTMLElement;
		const letter = vertical() ? 'y' : 'x';
		const fade = (edge: 'start' | 'end') =>
			parseFloat(
				getComputedStyle(node).getPropertyValue(`--palta-scroll-area-fade-${letter}-${edge}`)
			);
		await expect.poll(() => fade('end')).toBeGreaterThan(0);
		expect(area.hasAttribute(`data-overflow-${letter}-start`)).toBe(false);
		expect(fade('start')).toBe(0);

		await rerender({ value: 'host-06' });
		const animations = await paused();
		const slide = animations.find((animation) => !(animation instanceof CSSTransition));
		expect(slide).toBeDefined();
		await at(animations, 500);
		expect(slide?.playState).toBe('paused');
		await expect.poll(() => fade('start')).toBeGreaterThan(0);
		expect(scrolled(node)).toBeGreaterThan(0);

		for (const animation of animations) animation.finish();
		await rerender({ value: 'host-12' });
		const last = await paused(animations);
		// The slide aims at the end of its range, not past it, so it does not stop short of its curve.
		const toEnd = last.find((animation) => !(animation instanceof CSSTransition));
		await at(last, 0);
		const from = scrolled(node);
		await at(last, Number(toEnd?.effect?.getComputedTiming().duration) / 4);
		const progress = Number(toEnd?.effect?.getComputedTiming().progress);
		expect(progress).toBeGreaterThan(0.1);
		expect(progress).toBeLessThan(0.9);
		const goal = from + (range(node) - from) * progress;
		// Some engines' scroll positions are whole pixels.
		expect(Math.abs(scrolled(node) - goal)).toBeLessThanOrEqual(1);
		for (const animation of last) animation.finish();
		await expect.poll(() => area.hasAttribute(`data-overflow-${letter}-end`)).toBe(false);
		await expect.poll(() => fade('end')).toBe(0);
		expect(fade('start')).toBeGreaterThan(0);
	});

	test(`a press reaches the ${axis} pill toward the pressed tab, and a release elsewhere or Escape takes it back`, async () => {
		await renderGlide({ ...props, value: 'host-02', duration: 1000 });
		const rest = pill();
		const target = `[id="${tab('host-03').element().id}"]`;

		for (const end of ['outside', 'escape'] as const) {
			await commands.mouse({ to: { selector: target, x: 0.5, y: 0.5 }, button: 'down' });
			for (const animation of await paused([], 1)) animation.finish();
			await expect.poll(() => pill().end).toBeGreaterThan(rest.end);
			expect(pill().end - rest.end).toBeLessThanOrEqual(6);
			expect(pill().start).toBe(rest.start);

			const before = indicator().getAnimations();
			if (end === 'escape') await userEvent.keyboard('{Escape}');
			else {
				await commands.mouse({
					to: { selector: '[data-testid="state"]', x: 0.5, y: 0.5 },
					button: 'up'
				});
			}
			for (const animation of await paused(before, 1)) animation.finish();
			await expect.poll(() => pill()).toEqual(rest);
			if (end === 'escape') {
				await commands.mouse({
					to: { selector: '[data-testid="state"]', x: 0.5, y: 0.5 },
					button: 'up'
				});
			}
			await expect.element(state()).toHaveTextContent('host-02');
		}
	});

	test(`the keyboard selects in a ${axis} glide without the reach of a press`, async () => {
		await renderGlide({ ...props, value: 'host-02', duration: 1000, activation: 'manual' });
		const rest = pill();
		await tabIn();
		await userEvent.keyboard(next);
		await expect.element(tab('host-03')).toHaveFocus();

		// The track may slide to the focused tab; the pill stays on the selected one.
		await userEvent.keyboard('{ >}');
		await frame();
		expect(transitions().filter((animation) => animation instanceof CSSTransition)).toEqual([]);
		expect(pill()).toEqual(rest);
		await userEvent.keyboard('{/ }');
		await expect.element(state()).toHaveTextContent('host-03');
	});

	for (const method of axis === 'vertical' ? (['keyboard'] as const) : methods) {
		test(`${method} switches in a row slide the ${axis} glide with no jump`, async () => {
			await renderGlide({ ...props, value: 'host-01', duration: 220 });
			const node = viewport();
			if (method === 'keyboard') await tabIn();
			let slides = 0;
			for (const [index, toward] of (['end', 'start', 'end', 'start'] as const).entries()) {
				const label = `${method} switch ${index + 1} toward the ${toward}`;
				const positions = [scrolled(node)];
				const times = [performance.now()];
				let sampling = true;
				// Registered before the switch, this callback runs ahead of the slide's in every frame,
				// so each read is the position the slide wrote in the frame before, at that frame's time.
				let drawn: number | undefined;
				const sample = (time: number) => {
					if (!sampling) return;
					if (drawn !== undefined) {
						positions.push(scrolled(node));
						times.push(drawn);
					}
					drawn = time;
					requestAnimationFrame(sample);
				};
				requestAnimationFrame(sample);

				if (method === 'keyboard') {
					await userEvent.keyboard(toward === 'end' ? '{End}' : '{Home}');
				} else {
					// The outermost tab that shows on that side, often cut by the track's edge.
					const { target, point } = edgeTab(toward);
					await commands.mouse({
						to: {
							selector: `[id="${target.id}"]`,
							x: vertical() ? 0.5 : point,
							y: vertical() ? point : 0.5
						},
						button: 'down'
					});
					await commands.mouse({ button: 'up' });
					await expect.element(target).toHaveAttribute('aria-selected', 'true');
				}
				await expect.poll(() => indicator().getAnimations()).toEqual([]);
				await frame();
				sampling = false;

				const selected = page.getByRole('tab', { selected: true }).element() as HTMLElement;
				const { start, end } = on(selected.textContent?.trim() ?? '');
				const client = vertical() ? node.clientHeight : node.clientWidth;
				const goal = Math.min(Math.max((start + end) / 2 - client / 2, 0), range(node));
				const distance = Math.abs(goal - positions[0]);
				// A frame longer than 1/60 s counts as the movement over 1/60 s at the same speed, so a
				// browser that draws fewer frames under load does not read as a jump.
				const steps = positions
					.slice(1)
					.map(
						(position, step) =>
							Math.abs(position - positions[step]) *
							Math.min(1, 1000 / 60 / (times[step + 1] - times[step]))
					);
				if (distance > 10) {
					slides += 1;
					expect(Math.max(...steps), label).toBeLessThan(distance * 0.3);
				}
				// Offsets and some engines' scroll positions are whole pixels.
				expect(Math.abs(scrolled(node) - goal), label).toBeLessThanOrEqual(1);
			}
			expect(slides).toBeGreaterThanOrEqual(3);
		});
	}
}

// These paths do not depend on the axis, so they run on the row only.
for (const { axis, props } of axes.slice(0, 1)) {
	test(`a change mid-slide continues the ${axis} pill and slide from where they are`, async () => {
		// Slow enough that the moment between reading the slide and changing it moves nothing.
		const { rerender } = await renderGlide({ ...props, value: 'host-01', duration: 30000 });
		const node = viewport();
		const rest = pill();
		const goal = on('host-05');

		await rerender({ value: 'host-05' });
		const first = indicator().getAnimations();
		await expect.poll(() => pill().end).toBeGreaterThan(rest.end + (goal.end - rest.end) * 0.03);
		await expect.poll(() => scrolled(node)).toBeGreaterThan(1);
		const midway = { ...pill(), scroll: scrolled(node) };

		await rerender({ value: 'host-09' });
		const second = await paused(first);
		await at(second, 0);
		expect(Math.abs(pill().start - midway.start)).toBeLessThan(1);
		expect(Math.abs(pill().end - midway.end)).toBeLessThan(1);
		expect(Math.abs(scrolled(node) - midway.scroll)).toBeLessThan(1);

		await at(second, 200);
		expect(pill().end).toBeGreaterThan(midway.end);
		expect(scrolled(node)).toBeGreaterThan(midway.scroll);
	});

	test(`the leading edge of the ${axis} pill passes its target, then settles exactly on it`, async () => {
		const { rerender } = await renderGlide({ ...props, value: 'host-02', duration: 1000 });
		const goal = on('host-04');

		await rerender({ value: 'host-04' });
		const animations = await paused();
		const lead = animations.find(
			(animation) =>
				animation instanceof CSSTransition &&
				animation.transitionProperty === '--palta-tabs-pill-end'
		);
		const duration = Number(lead?.effect?.getComputedTiming().duration);
		let farthest = -Infinity;
		for (let time = 0; time <= duration; time += 25) {
			await at(animations, time);
			farthest = Math.max(farthest, pill().end);
		}
		expect(farthest).toBeGreaterThan(goal.end + 0.5);
		for (const animation of animations) animation.finish();
		await expect.poll(() => pill()).toEqual(goal);
	});

	test(`reduced motion moves the ${axis} glide at once, with no reach on press`, async () => {
		const { rerender } = await renderGlide({
			...props,
			value: 'host-01',
			duration: 5000,
			reducedMotion: true
		});
		await rerender({ value: 'host-06' });
		expect(indicator().getAnimations()).toEqual([]);
		expect(pill()).toEqual(on('host-06'));
		expect(offCenter('host-06')).toBeLessThan(1);

		await commands.mouse({
			to: { selector: `[id="${tab('host-07').element().id}"]`, x: 0.5, y: 0.5 },
			button: 'down'
		});
		await frame();
		expect(indicator().getAnimations()).toEqual([]);
		expect(pill()).toEqual(on('host-06'));
		await commands.mouse({ button: 'up' });
	});

	test(`prefers-reduced-motion makes the ${axis} glide instant`, async () => {
		onTestFinished(() => commands.emulateReducedMotion(false));
		await commands.emulateReducedMotion(true);
		const { rerender } = await renderGlide({ ...props, value: 'host-01', duration: 5000 });
		await rerender({ value: 'host-06' });
		expect(indicator().getAnimations()).toEqual([]);
		expect(offCenter('host-06')).toBeLessThan(1);
	});
}

test('without registered properties the glide moves the pill and the row to a tab at once', async () => {
	unregister('--palta-tabs-');
	const { rerender } = await renderGlide({ value: 'host-01', duration: 300 });

	await rerender({ value: 'host-06' });
	await expect.poll(() => pill()).toEqual(on('host-06'));
	await expect.poll(() => offCenter('host-06')).toBeLessThan(1);
	await tab('host-08').click();
	await expect.element(tab('host-08')).toHaveAttribute('aria-selected', 'true');
	await expect.poll(() => pill()).toEqual(on('host-08'));
	await expect.poll(() => offCenter('host-08')).toBeLessThan(1);
});

test('without registered properties a press does not reach the glide pill', async () => {
	unregister('--palta-tabs-');
	await renderGlide({ value: 'host-01', duration: 300 });
	await expect.poll(() => pill()).toEqual(on('host-01'));

	onTestFinished(() => commands.mouse({ button: 'up' }));
	await commands.mouse({
		to: { selector: `[id="${tab('host-02').element().id}"]`, x: 0.5, y: 0.5 },
		button: 'down'
	});
	await frame();
	expect(pill()).toEqual(on('host-01'));
	await commands.mouse({ button: 'up' });
	await expect.poll(() => pill()).toEqual(on('host-02'));
});

test('a tab added and selected in one handler slides the line, and the glide pill and row, to it', async () => {
	const add = page.getByRole('button', { name: 'New terminal' });

	// The tabs fit before and after the add, so the add only widens the track.
	const line = await render(TabsHarness, {
		terminals: 1,
		value: 'terminal-1',
		duration: 1000,
		easing: 'linear',
		width: '640px'
	});
	await expectUnder('Terminal 1');
	await add.click();
	await expect.element(tab('Terminal 2')).toHaveAttribute('aria-selected', 'true');
	// Read after the click, which may scroll the page to the button.
	const from = rect(tab('Terminal 1').element()).left;
	await frame();
	await frame();
	expect(indicator().hasAttribute('data-instant')).toBe(false);
	seek(await running(), 0.5);
	expect(left()).toBeGreaterThan(from + 1);
	expect(left()).toBeLessThan(rect(tab('Terminal 2').element()).left - 1);
	expect(range(viewport())).toBe(0);
	await line.unmount();

	// The tabs fit before the add and the new one does not, so the row has somewhere to slide.
	const glide = await render(TabsHarness, {
		terminals: 1,
		value: 'terminal-1',
		variant: 'glide',
		duration: 1000,
		width: '1000px'
	});
	await document.fonts.load(getComputedStyle(tab('Terminal 1').element()).font);
	const bar = document.querySelector('[data-slot="tabs-bar"]');
	const end = document.querySelector('[data-slot="tabs-end"]');
	if (!bar || !end) throw new Error('the list renders no bar with end content');
	// The tabs, the gap and the end content side by side, wherever the end content sits.
	const inset = parseFloat(getComputedStyle(list().element()).paddingInlineEnd);
	const gap = parseFloat(getComputedStyle(bar).columnGap);
	const last = rect(tab('Terminal 1').element()).right;
	const natural = last + inset + gap + rect(end).width - rect(bar).left;
	await glide.rerender({ width: `${natural + rect(tab('Terminal 1').element()).width / 2}px` });
	await frame();
	await frame();
	expect(range(viewport())).toBe(0);

	await add.click();
	await expect.element(tab('Terminal 2')).toHaveAttribute('aria-selected', 'true');
	await frame();
	await frame();
	const animations = indicator().getAnimations();
	const edges = animations.filter(
		(animation) =>
			animation instanceof CSSTransition &&
			animation.transitionProperty.startsWith('--palta-tabs-pill-') &&
			animation.playState === 'running'
	);
	expect(edges).toHaveLength(2);
	const row = animations.find((animation) => !(animation instanceof CSSTransition));
	expect(row?.playState).toBe('running');
});

test('a value set before its tab is added keeps the line on the old tab, then slides it to the new one', async () => {
	const { rerender } = await render(TabsHarness, {
		terminals: 1,
		value: 'terminal-1',
		duration: 1000,
		easing: 'linear',
		width: '640px'
	});
	await expectUnder('Terminal 1');
	// The list's first size reports land before the value changes.
	await frame();
	await frame();

	await rerender({ value: 'terminal-2' });
	await frame();
	await frame();
	expect(indicator().hidden).toBe(false);
	expect(offset('Terminal 1', true)).toBeLessThan(1);

	await page.getByRole('button', { name: 'New terminal' }).click();
	await expect.element(tab('Terminal 2')).toHaveAttribute('aria-selected', 'true');
	const from = rect(tab('Terminal 1').element()).left;
	seek(await running(), 0.5);
	expect(left()).toBeGreaterThan(from + 1);
	expect(left()).toBeLessThan(rect(tab('Terminal 2').element()).left - 1);
});
