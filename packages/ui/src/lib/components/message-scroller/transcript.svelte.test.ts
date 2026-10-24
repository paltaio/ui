import type { ComponentProps } from 'svelte';
import { afterEach, expect, onTestFinished, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame, frames, hoverStart } from '../shared.test.utils.js';
import { finish, near } from '../style.test.utils.js';
import TranscriptHarness from './TranscriptHarness.test.svelte';
import { awayBy, parts, toEnd } from './message-scroller.test.utils.js';
import { arrivals, inside, row, running } from './transcript.test.utils.js';

afterEach(hoverStart);

/**
 * Renders the harness and waits two frames, until the rows rendered with it have their final
 * size and the view holds the end.
 */
async function mount(props: ComponentProps<typeof TranscriptHarness>) {
	const rendered = await render(TranscriptHarness, props);
	await frames(2);
	return rendered;
}

const answered = { pick: { selected: ['a.log'] } };

/** Elements in the transcript marked as entering. */
const entering = () => [...parts().messages.querySelectorAll('[data-entering]')];

/** Fails if any element is marked as entering or runs an arrival animation. */
function expectStill() {
	expect(entering(), 'elements marked as entering').toEqual([]);
	expect(running(parts().messages), 'arrival animations').toEqual([]);
}

/** Hides the transcript with `display: none` and shows it again. */
function hideAndShow() {
	const { root } = parts();
	root.style.display = 'none';
	expect(getComputedStyle(root).display).toBe('none');
	root.style.display = '';
}

test('rows rendered with the transcript, at mount and at a remount, do not enter', async () => {
	const { component, rerender } = await render(TranscriptHarness, { motion: true });
	expect(parts().messages.querySelectorAll('[data-message]')).toHaveLength(40);
	expectStill();
	await frames(2);
	expectStill();

	await rerender({ transcript: 'b' });
	expectStill();
	await frames(2);
	expectStill();

	const id = component.add('marker');
	expect(row(id).hasAttribute('data-entering'), 'a row added after the remount enters').toBe(true);
});

test('rows rendered by a Viewport mounted again inside the same Root do not enter', async () => {
	const { component, rerender } = await mount({ motion: true });
	await rerender({ viewport: false });
	await rerender({ viewport: true });
	expectStill();
	await frames(2);
	expectStill();

	const id = component.add('marker');
	expect(row(id).hasAttribute('data-entering'), 'a row added after the remount enters').toBe(true);
});

test('rows added while the document is hidden do not enter', async () => {
	const { component } = await mount({ motion: true });
	const hidden = (state: DocumentVisibilityState) =>
		Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
	hidden('hidden');
	onTestFinished(() => {
		delete (document as { visibilityState?: DocumentVisibilityState }).visibilityState;
	});

	const away = component.add('message');
	expect(row(away).hasAttribute('data-entering')).toBe(false);
	expectStill();

	hidden('visible');
	const back = component.add('message');
	expect(row(back).hasAttribute('data-entering'), 'a row added once visible enters').toBe(true);
});

test('a row added while the view is away from the end does not enter', async () => {
	const { component } = await mount({ motion: true });
	const { root, viewport } = parts();
	awayBy(viewport, 3);
	await expect.poll(() => root.hasAttribute('data-at-end'), { message: 'away' }).toBe(false);

	const away = component.add('message');
	expect(row(away).hasAttribute('data-entering')).toBe(false);
	expectStill();

	toEnd(viewport);
	await expect.poll(() => root.hasAttribute('data-at-end'), { message: 'back' }).toBe(true);
	const back = component.add('message');
	expect(row(back).hasAttribute('data-entering'), 'a row added back at the end enters').toBe(true);
});

test('a row added in the same task as scrollToEnd(), from away, enters', async () => {
	const { component } = await mount({ motion: true });
	const { root, viewport } = parts();
	awayBy(viewport, 300);
	await expect.poll(() => root.hasAttribute('data-at-end'), { message: 'away' }).toBe(false);

	component.scrollToEnd();
	const id = component.add('message');
	expect(row(id).hasAttribute('data-entering')).toBe(true);
});

test('with motion off no row enters, and turning it on animates no row already there', async () => {
	const { component, rerender } = await mount({ motion: false });
	const off = component.add('message');
	expect(row(off).hasAttribute('data-entering')).toBe(false);
	expectStill();

	await rerender({ motion: true });
	expectStill();
	const on = component.add('message');
	expect(row(on).hasAttribute('data-entering'), 'a row added with motion on enters').toBe(true);
});

test('a message created with a reasoning inside enters as one, and a tool call added after its arrival enters on its own', async () => {
	const { component } = await mount({ motion: true });
	const id = component.add('message', ['reasoning']);
	const message = row(id);
	const reasoning = inside(message, 'reasoning');
	expect(message.hasAttribute('data-entering')).toBe(true);
	expect(reasoning.hasAttribute('data-entering')).toBe(false);
	expect(running(parts().messages)).toEqual([[message, 'palta-enter']]);

	await expect
		.poll(() => message.hasAttribute('data-entering'), { message: 'the arrival ends' })
		.toBe(false);
	const tool = row(component.addPart(id, 'tool'));
	expect(tool.hasAttribute('data-entering')).toBe(true);
	expect(running(parts().messages)).toEqual([[tool, 'palta-enter']]);
});

test('a question created with its message unfolds its body, with no fade of its own', async () => {
	const { component } = await mount({ motion: true });
	const id = component.add('message', ['question']);
	const message = row(id);
	const question = inside(message, 'question');
	const body = inside(question, 'question-body');
	expect(message.hasAttribute('data-entering')).toBe(true);
	expect(question.hasAttribute('data-entering')).toBe(true);
	const now = running(parts().messages);
	expect(now).toHaveLength(2);
	expect(now).toEqual(
		expect.arrayContaining([
			[message, 'palta-enter'],
			[body, 'palta-question-unfold']
		])
	);

	await expect
		.poll(() => question.hasAttribute('data-entering'), { message: 'the unfold ends' })
		.toBe(false);
});

test('each kind of row clears its mark when its arrival ends, and does not run it again when the transcript shows again', async () => {
	const { component } = await mount({ motion: true });
	const rows = (['message', 'tool', 'reasoning', 'marker'] as const).map((kind) =>
		row(component.add(kind))
	);
	expect(entering()).toEqual(rows);
	await expect.poll(entering, { message: 'the arrivals end' }).toEqual([]);

	hideAndShow();
	expectStill();
});

test('a question keeps its mark through its fade until its unfold ends, and does not unfold again when the transcript shows again', async () => {
	const { component } = await mount({ motion: true, panel: '10s' });
	const question = row(component.add('question'));
	const body = inside(question, 'question-body');
	const all = arrivals(question);
	const fade = all.find((a) => a.animationName === 'palta-enter');
	const unfold = all.find((a) => a.animationName === 'palta-question-unfold');
	if (!fade || !unfold) throw new Error('the question runs no fade or no unfold');

	fade.finish();
	await frames(2);
	expect(question.hasAttribute('data-entering'), 'marked after the fade ends').toBe(true);
	expect(running(question), 'the unfold still runs').toEqual([[body, 'palta-question-unfold']]);

	unfold.finish();
	await expect
		.poll(() => question.hasAttribute('data-entering'), { message: 'the unfold ends' })
		.toBe(false);
	hideAndShow();
	expectStill();
});

test('under reduced motion a row added at the end shows in place at full opacity from its first frame, and its mark clears', async () => {
	const { component } = await mount({ motion: true, reducedMotion: true });
	const node = row(component.add('message'));
	expect(node.hasAttribute('data-entering')).toBe(true);
	const look = () => {
		const style = getComputedStyle(node);
		return { opacity: style.opacity, translate: style.translate };
	};
	const still = { opacity: '1', translate: 'none' };
	expect(look(), 'as first rendered').toEqual(still);
	await frame();
	expect(look(), 'in the first frame').toEqual(still);
	await expect
		.poll(() => node.hasAttribute('data-entering'), { message: 'the mark clears' })
		.toBe(false);
});

test('a settle with motion keeps focus on the question, which runs no animation, makes the folding form inert, and shows the record', async () => {
	const { component } = await mount({
		motion: true,
		rows: ['message', 'question'],
		panel: '10s'
	});
	const question = row(2);
	const other = page.getByRole('textbox', { name: 'Other answer' });
	await other.click();
	await userEvent.fill(other, 'Staging');

	component.setStatus(2, 'answered', { pick: { other: 'Staging' } });
	expect(document.activeElement, 'focus on the question').toBe(question);
	expect(question.getAnimations(), 'animations of the question itself').toEqual([]);
	const form = question.querySelector('[data-slot="question-form"]');
	expect(form, 'the form folds in place').not.toBeNull();
	expect(form?.closest('[inert]'), 'the folding form is inert').not.toBeNull();
	expect(question.querySelector('[data-slot="question-record"]')).not.toBeNull();

	await userEvent.tab();
	await expect.element(page.getByRole('textbox', { name: 'End' })).toHaveFocus();

	finish(question.getAnimations({ subtree: true }));
	await expect
		.poll(() => question.querySelector('[data-slot="question-form"]'), {
			message: 'the form leaves once folded'
		})
		.toBeNull();
});

test('a settle with motion off shows the record at full opacity and hides the inert form at once, and the form leaves within frames', async () => {
	const { component } = await mount({
		motion: false,
		rows: ['message', 'question']
	});
	const question = row(2);

	component.setStatus(2, 'answered', answered);
	const record = inside(question, 'question-record');
	const form = question.querySelector<HTMLElement>('[data-slot="question-form"]');
	expect(form, 'the form is still in the DOM').not.toBeNull();
	expect(form?.closest('[inert]'), 'the form is inert').not.toBeNull();
	expect(form?.checkVisibility({ visibilityProperty: true }), 'the form shows').toBe(false);
	const recordPanel = record.closest('[data-slot="collapsible-content"]') ?? record;
	expect(Number(getComputedStyle(recordPanel).opacity), 'the record shows at full opacity').toBe(1);
	const height = question.getBoundingClientRect().height;

	// Three frames, well inside the panel duration a fold would take.
	await frames(3);
	expect(question.querySelector('[data-slot="question-form"]'), 'the form left').toBeNull();
	near(question.getBoundingClientRect().height, height, 'the question kept its height');
});

test('text typed in Other stays in the folding form while it folds', async () => {
	const { component } = await mount({
		motion: true,
		rows: ['message', 'question'],
		panel: '10s'
	});
	const question = row(2);
	await userEvent.fill(page.getByRole('textbox', { name: 'Other answer' }), 'Staging');
	// Picking an option keeps the typed text in the field without sending it.
	await page.getByRole('radio', { name: 'a.log' }).click();
	const field = question.querySelector<HTMLTextAreaElement>('.palta-question-other');
	expect(field?.value).toBe('Staging');

	component.setStatus(2, 'answered', answered);
	expect(field?.isConnected, 'the field is still in the folding form').toBe(true);
	expect(field?.value, 'in the same update').toBe('Staging');
	await frame();
	expect(field?.value, 'a frame later').toBe('Staging');
});
