import { expect, onTestFinished, test } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { parkMouse, slot, tab } from '../shared.test.utils.js';
import {
	computed,
	contentBox,
	forcedColors,
	line,
	near,
	opacity,
	outline,
	rect,
	resolve,
	settle,
	wrapsPretty
} from '../style.test.utils.js';
import MessageHarness from './MessageHarness.test.svelte';

/** The harness's default time: 2026-10-16T14:05:00.000Z. */
const instant = Date.UTC(2026, 9, 16, 14, 5);
const utc: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' };
const formatted = (locale: string, value: Date | number = instant) =>
	new Intl.DateTimeFormat(locale, utc).format(value);

const root = () => page.getByTestId('root');

/** The box around an element's children: the visible extent of a row whose box may be wider. */
function childrenBox(element: Element) {
	const rects = [...element.children].map(rect);
	if (rects.length === 0) throw new Error('the element has no children');
	return {
		left: Math.min(...rects.map((r) => r.left)),
		right: Math.max(...rects.map((r) => r.right))
	};
}

/** Whether the primary pointer is fine and hovers, with no coarse pointer present. */
const finePointer = () =>
	matchMedia('(hover: hover) and (pointer: fine)').matches &&
	!matchMedia('(any-pointer: coarse)').matches;

test('renders an article with a slot on each part, no role, and the attributes it is given', async () => {
	await render(MessageHarness);
	const article = root().element();

	expect(article.tagName).toBe('ARTICLE');
	await expect.element(root()).toHaveAttribute('data-slot', 'message');
	await expect.element(root()).toHaveAttribute('data-align', 'start');
	await expect.element(root()).toHaveAttribute('data-variant', 'plain');
	await expect.element(root()).not.toHaveAttribute('data-streaming');
	await expect.element(root()).toHaveAttribute('data-message', 'm1');
	await expect.element(root()).toHaveClass('extra');
	await expect.element(page.getByTestId('ref')).toHaveTextContent('ARTICLE');
	const parts = [
		['message-header', 'HEADER'],
		['message-author', 'SPAN'],
		['message-time', 'TIME'],
		['message-body', 'DIV'],
		['message-actions', 'DIV']
	] as const;
	for (const [name, tag] of parts) {
		expect(article.contains(slot(name)), name).toBe(true);
		expect(slot(name).tagName, name).toBe(tag);
	}
	expect(slot('message-actions').getAttribute('data-reveal')).toBe('always');
	const roles = [article, ...parts.map(([name]) => slot(name))].filter((el) =>
		el.hasAttribute('role')
	);
	expect(roles).toEqual([]);
});

test('is named by its author, then its time', async () => {
	await render(MessageHarness, { format: utc });

	await expect
		.element(page.getByRole('article', { name: `Assistant ${formatted('en')}`, exact: true }))
		.toBeInTheDocument();
});

test('a label names it alone, over its author and time', async () => {
	await render(MessageHarness, { label: 'You said', format: utc });

	await expect
		.element(page.getByRole('article', { name: 'You said', exact: true }))
		.toBeInTheDocument();
	await expect.element(root()).toHaveAttribute('aria-label', 'You said');
	await expect.element(root()).not.toHaveAttribute('aria-labelledby');
});

test('without a label it is named by the time when no author renders, and has no name with neither', async () => {
	const { rerender } = await render(MessageHarness, { author: null, format: utc });

	await expect.element(root()).toHaveAccessibleName(formatted('en'));

	await rerender({ time: null });
	await expect.element(root()).toHaveAccessibleName('');
});

test('the time carries its instant and follows its value and the Config locale', async () => {
	const { rerender } = await render(MessageHarness, { format: utc, locale: 'en' });
	const time = () => slot('message-time');
	expect(formatted('de')).not.toBe(formatted('en'));

	expect(time().getAttribute('datetime')).toBe('2026-10-16T14:05:00.000Z');
	expect(time().textContent).toBe(formatted('en'));

	await rerender({ locale: 'de' });
	await expect.poll(() => time().textContent).toBe(formatted('de'));

	const later = new Date(instant + 60 * 60 * 1000);
	await rerender({ time: later });
	await expect.poll(() => time().getAttribute('datetime')).toBe('2026-10-16T15:05:00.000Z');
	expect(time().textContent).toBe(formatted('de', later));
});

test('without a format the time shows the hour and minute, inside a message or outside one', async () => {
	await render(MessageHarness, { outsideTime: true });
	const expected = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(
		instant
	);
	const outside = page.getByTestId('outside').element();

	expect(slot('message-time').textContent).toBe(expected);
	expect(outside.tagName).toBe('TIME');
	expect(outside.getAttribute('data-slot')).toBe('message-time');
	expect(outside.getAttribute('datetime')).toBe('2026-10-16T14:05:00.000Z');
	expect(outside.textContent).toBe(expected);
	expect(outside.id).toBe('resumed');
});

test('a time that is not a valid instant renders nothing, inside a message or outside one', async () => {
	await render(MessageHarness, { time: NaN, outsideTime: true });

	expect(document.querySelector('time')).toBeNull();
	await expect.element(root()).toHaveAccessibleName('Assistant');
});

test('align puts the header, the bubble and the actions at the side it names, in both directions', async () => {
	for (const dir of ['ltr', 'rtl'] as const) {
		for (const align of ['start', 'end'] as const) {
			const { unmount } = await render(MessageHarness, {
				dir,
				align,
				variant: 'bubble',
				body: 'word',
				format: utc
			});
			const label = `${align} in ${dir}`;
			const side = (align === 'end') !== (dir === 'rtl') ? 'right' : 'left';
			const away = side === 'right' ? 'left' : 'right';
			const edge = contentBox(root().element());
			const body = rect(slot('message-body'));
			const parts = {
				header: childrenBox(slot('message-header')),
				body,
				actions: childrenBox(slot('message-actions'))
			};

			for (const [name, box] of Object.entries(parts)) {
				near(box[side], edge[side], `${label}: ${name} at the ${side} edge`);
				expect(
					Math.abs(box[away] - edge[away]),
					`${label}: ${name} clear of the ${away}`
				).toBeGreaterThan(40);
			}
			const actions = rect(slot('message-actions'));
			expect(actions.top, `${label}: actions below the bubble`).toBeGreaterThanOrEqual(
				body.bottom - 0.5
			);
			near(parts.actions[side], body[side], `${label}: actions in line with the bubble`);
			await unmount();
		}
	}
});

test('a one-word bubble is as wide as its text, and a plain body is as wide as the message', async () => {
	for (const variant of ['bubble', 'plain'] as const) {
		const { unmount } = await render(MessageHarness, { variant, body: 'word' });
		const width = contentBox(root().element()).width;
		const body = rect(slot('message-body')).width;

		if (variant === 'bubble') expect(body, 'bubble').toBeLessThan(width * 0.3);
		else near(body, width, 'plain');
		await unmount();
	}
});

test('a long bubble wraps at 80% of the message, or at a --palta-message-bubble-max it inherits', async () => {
	const { rerender } = await render(MessageHarness, { variant: 'bubble' });
	const width = () => contentBox(root().element()).width;
	const body = () => rect(slot('message-body'));

	near(body().width, width() * 0.8, 'default');
	expect(body().height, 'wraps').toBeGreaterThan(60);

	await rerender({ bubbleMax: '50%' });
	near(body().width, width() * 0.5, 'custom');
});

test('a paragraph in a plain body takes text-wrap pretty, or balance where pretty is missing', async () => {
	await render(MessageHarness, { variant: 'plain' });
	wrapsPretty({ paragraph: slot('message-body').querySelector('p') });
});

test('a paragraph in a bubble keeps the default wrap', async () => {
	await render(MessageHarness, { variant: 'bubble' });
	const paragraph = slot('message-body').querySelector('p')!;
	expect(getComputedStyle(paragraph).getPropertyValue('text-wrap-style')).toBe('auto');
});

test('a Textarea in a plain body keeps the default wrap', async () => {
	await render(MessageHarness, { variant: 'plain', body: 'textarea' });
	const field = page.getByRole('textbox', { name: 'Edit message' }).element();
	expect(getComputedStyle(field).getPropertyValue('text-wrap-style')).toBe('auto');
});

test('wide code scrolls inside the bubble and never widens the message', async () => {
	await render(MessageHarness, { variant: 'bubble', body: 'code' });
	const pre = slot('message-body').querySelector('pre');
	if (!pre) throw new Error('no code block');

	const column = root().element().parentElement;
	if (!column) throw new Error('the message has no column');
	near(rect(root().element()).width, contentBox(column).width, 'message');
	near(rect(slot('message-body')).width, contentBox(root().element()).width * 0.8, 'bubble');
	expect(pre.scrollWidth).toBeGreaterThan(pre.clientWidth);
	expect(document.documentElement.scrollWidth).toBe(document.documentElement.clientWidth);
});

test('a bubble sits on a surface, and a plain body has none', async () => {
	const { rerender } = await render(MessageHarness, { variant: 'bubble' });

	expect(getComputedStyle(slot('message-body')).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');

	await rerender({ variant: 'plain' });
	await expect.element(root()).toHaveAttribute('data-variant', 'plain');
	const plain = getComputedStyle(slot('message-body'));
	expect(plain.backgroundColor).toBe('rgba(0, 0, 0, 0)');
	expect(plain.boxShadow).toBe('none');
});

test('the header shows the author in secondary text and the time in tertiary text, both at the caption size', async () => {
	await render(MessageHarness, { format: utc });
	const author = getComputedStyle(slot('message-author'));
	const time = getComputedStyle(slot('message-time'));
	const node = root().element();
	const caption = computed('font-size', 'var(--palta-text-caption)', node);

	expect(author.color).toBe(resolve('var(--palta-color-content-secondary)', node));
	expect(time.color).toBe(resolve('var(--palta-color-content-tertiary)', node));
	expect(author.fontSize).toBe(caption);
	expect(time.fontSize).toBe(caption);
});

test('while streaming, the body ends with a hidden mark on a line of its own, which leaves when streaming stops', async () => {
	const { rerender } = await render(MessageHarness, { streaming: true });
	const body = slot('message-body');
	const mark = body.lastElementChild as HTMLElement;
	const text = body.querySelector('p');
	if (!text) throw new Error('no paragraph in the body');

	await expect.element(root()).toHaveAttribute('data-streaming');
	expect(mark.getAttribute('data-slot')).toBe('message-streaming');
	expect(mark.tagName).toBe('SPAN');
	expect(mark.getAttribute('aria-hidden')).toBe('true');
	expect(mark.textContent).toBe('');
	expect(getComputedStyle(mark).pointerEvents).toBe('none');
	expect(rect(mark).width).toBeGreaterThan(0);
	expect(rect(mark).height).toBeGreaterThan(0);
	expect(rect(mark).top).toBeGreaterThanOrEqual(rect(text).bottom - 0.5);
	near(rect(mark).left, contentBox(body).left, 'mark at the line start');

	await rerender({ streaming: false });
	await expect.element(root()).not.toHaveAttribute('data-streaming');
	expect(document.querySelector('[data-slot="message-streaming"]')).toBeNull();
});

test('the streaming mark pulses its opacity, and stands still and visible under reduced motion', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await render(MessageHarness, { streaming: true });
	const mark = slot('message-streaming');
	const animated = mark
		.getAnimations()
		.flatMap((animation) => (animation.effect as KeyframeEffect).getKeyframes())
		.some((keyframe) => 'opacity' in keyframe);

	expect(getComputedStyle(mark).animationName).not.toBe('none');
	expect(animated).toBe(true);

	await commands.emulateReducedMotion(true);
	await expect.poll(() => getComputedStyle(mark).animationName).toBe('none');
	expect(opacity(mark)).toBeGreaterThan(0);
	expect(getComputedStyle(mark).visibility).toBe('visible');
	expect(rect(mark).width).toBeGreaterThan(0);
});

test('streaming adds no busy state or live region, and leaves the actions row as rendered', async () => {
	await render(MessageHarness, { streaming: true });
	const article = root().element();
	const announcing = [article, ...article.querySelectorAll('*')].filter((el) =>
		el.matches('[aria-busy], [aria-live], [role="status"], [role="log"], [role="alert"]')
	);

	expect(announcing).toEqual([]);
	await expect.element(page.getByRole('button', { name: 'Retry' })).toBeVisible();
	expect(opacity(slot('message-actions'))).toBe(1);
});

test('a hidden hover row keeps its space and its buttons in the accessibility tree, and showing it moves nothing', async (context) => {
	if (!finePointer()) context.skip('the pointer is coarse or cannot hover');
	await render(MessageHarness, { reveal: 'hover' });
	await parkMouse();
	const article = root().element();
	const actions = slot('message-actions');
	await settle(actions);
	const rest = { article: rect(article).toJSON(), actions: rect(actions).toJSON() };

	expect(rest.actions.height).toBeGreaterThan(0);
	await expect.element(page.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
	expect(opacity(actions), 'hidden at rest').toBe(0);

	await userEvent.hover(slot('message-body'));
	expect(article.matches(':hover')).toBe(true);
	await settle(actions);
	expect(rect(article).toJSON()).toEqual(rest.article);
	expect(rect(actions).toJSON()).toEqual(rest.actions);
});

test('focus on a link in the body shows a hover row', async (context) => {
	if (!finePointer()) context.skip('the pointer is coarse or cannot hover');
	await render(MessageHarness, { reveal: 'hover', body: 'link' });
	await parkMouse();
	const actions = slot('message-actions');
	await settle(actions);
	expect(opacity(actions)).toBe(0);

	await tab(page.getByRole('link', { name: 'build log' }));
	await settle(actions);

	expect(opacity(actions)).toBe(1);
});

test('a hover row wrapped in an element inside the message shows on hover and on keyboard focus', async (context) => {
	if (!finePointer()) context.skip('the pointer is coarse or cannot hover');
	await render(MessageHarness, { reveal: 'hover', wrapActions: true });
	await parkMouse();
	const actions = slot('message-actions');
	await settle(actions);
	expect(opacity(actions), 'at rest').toBe(0);

	await userEvent.hover(slot('message-body'));
	await settle(actions);
	expect(opacity(actions), 'hovered').toBe(1);

	await tab(page.getByRole('button', { name: 'Edit' }));
	await settle(actions);
	expect(opacity(actions), 'focused').toBe(1);
});

test('a hover row outside any message shows at all times', async (context) => {
	if (!finePointer()) context.skip('the pointer is coarse or cannot hover');
	await render(MessageHarness, { outsideActions: true });
	await parkMouse();
	const row = page.getByTestId('outside-actions').element();
	await settle(row);

	expect(opacity(row)).toBe(1);
});

test('on a coarse pointer, a link in the actions row takes a tap just outside its edge', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	await render(MessageHarness, { linkAction: true });
	const link = page.getByRole('link', { name: 'Open log' }).element();
	const box = rect(link);

	expect(matchMedia('(pointer: coarse)').matches).toBe(true);
	const hit = document.elementFromPoint(box.left + box.width / 2, box.bottom + 6);
	expect(hit?.closest('a')).toBe(link);
});

test('on a coarse pointer, an unstyled link in the actions row takes no tap far outside the row', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	await render(MessageHarness, { plainAction: true });
	const text = slot('message-body').querySelector('p');
	if (!text) throw new Error('no paragraph in the body');
	const box = rect(text);

	expect(matchMedia('(pointer: coarse)').matches).toBe(true);
	const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
	expect(hit?.closest('[data-slot="message-actions"]')).toBeNull();
});

test('hover and keyboard focus on a message leave the hover row of a message nested in it hidden', async (context) => {
	if (!finePointer()) context.skip('the pointer is coarse or cannot hover');
	await render(MessageHarness, { reveal: 'hover', nested: true });
	await parkMouse();
	const outer = root().element();
	const outerRow = outer.querySelector(':scope > [data-slot="message-actions"]');
	const text = outer.querySelector('[data-slot="message-body"] > p');
	if (!outerRow || !text) throw new Error('the outer message is missing its row or its text');
	const inner = page.getByTestId('inner-actions').element();
	const innerBody = inner.parentElement?.querySelector('[data-slot="message-body"]');
	if (!innerBody) throw new Error('the nested message has no body');
	await settle(inner);
	expect(opacity(inner), 'nested, at rest').toBe(0);

	await userEvent.hover(text);
	await settle(outer);
	expect(opacity(outerRow), 'outer, hovered').toBe(1);
	expect(opacity(inner), 'nested, while the outer message is hovered').toBe(0);

	await userEvent.hover(innerBody);
	await settle(inner);
	expect(opacity(inner), 'nested, hovered').toBe(1);

	await tab(page.getByRole('button', { name: 'Reply' }));
	await settle(outer);
	expect(opacity(inner), 'nested, its own action focused').toBe(1);

	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'Edit' })).toHaveFocus();
	await settle(outer);
	expect(opacity(outerRow), 'outer, focused').toBe(1);
	expect(opacity(inner), 'nested, while the outer message has focus').toBe(0);
});

test('in forced colors a bubble has a 1px CanvasText edge inside its box', async (context) => {
	const system = await forcedColors(context);
	await render(MessageHarness, { variant: 'bubble' });

	expect(outline(slot('message-body'))).toEqual(line(system('CanvasText')));
});
