import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { frames } from '../shared.test.utils.js';
import { computed, finish, opacity, seek } from '../style.test.utils.js';
import TranscriptHarness from './TranscriptHarness.test.svelte';
import { arrivals, inside, row } from './transcript.test.utils.js';

/** A length or a time token in pixels or milliseconds, as the page computes it. */
const px = (token: string) => parseFloat(computed('margin-top', `var(${token})`));
const ms = (token: string) => parseFloat(computed('transition-duration', `var(${token})`)) * 1000;

const height = (element: Element) => element.getBoundingClientRect().height;

/** The arrival animation `name` running on `node`, paused. */
function paused(node: Element, name: string) {
	const found = arrivals(node).find((animation) => animation.animationName === name);
	if (!found) throw new Error(`no ${name} runs`);
	found.pause();
	return found;
}

test('an arrival fades in and settles down into place over the quick duration', async () => {
	const { component } = await render(TranscriptHarness, { motion: true });
	await frames(2);
	const node = row(component.add('message'));
	const fade = paused(node, 'palta-enter');
	expect(fade.effect?.getComputedTiming().duration).toBeCloseTo(ms('--palta-duration-quick'), 3);

	seek([fade], 0.5);
	const offset = parseFloat(getComputedStyle(node).translate.split(' ')[1] ?? '0');
	expect(opacity(node), 'opacity halfway').toBeGreaterThan(0);
	expect(opacity(node), 'opacity halfway').toBeLessThan(1);
	expect(offset, 'offset halfway, above its place').toBeLessThan(0);
	expect(offset, 'offset halfway').toBeGreaterThan(-px('--palta-space-1'));

	finish([fade]);
	expect(opacity(node)).toBe(1);
	expect(getComputedStyle(node).translate).toBe('none');
});

test('a question that arrives unfolds its body from no height to its full height', async () => {
	const { component } = await render(TranscriptHarness, { motion: true });
	await frames(2);
	const question = row(component.add('question'));
	const body = inside(question, 'question-body');
	const all = arrivals(question);
	for (const animation of all) animation.pause();
	const unfold = all.find((animation) => animation.animationName === 'palta-question-unfold');
	if (!unfold) throw new Error('no unfold runs');
	expect(unfold.effect?.getComputedTiming().duration).toBeCloseTo(ms('--palta-duration-panel'), 3);

	seek([unfold], 0.5);
	const halfway = height(body);
	finish(all);
	await frames(2);
	const full = height(body);
	expect(halfway, 'halfway').toBeGreaterThan(0);
	expect(halfway, 'halfway').toBeLessThan(full);
});

test('a settle glides the question from the height of its form to the height of its record', async () => {
	const answers = { pick: { selected: ['a.log'] } };
	const settled = await render(TranscriptHarness, { rows: ['question'], answers });
	const record = height(row(1));
	settled.unmount();

	const { component } = await render(TranscriptHarness, {
		motion: true,
		rows: ['question'],
		panel: '10s'
	});
	const question = row(1);
	const form = height(question);
	expect(form, 'a form and a record of different heights').not.toBeCloseTo(record, 0);

	component.setStatus(1, 'answered', answers);
	const folds = () =>
		question
			.getAnimations({ subtree: true })
			.filter(
				(animation) =>
					animation instanceof CSSTransition &&
					animation.transitionProperty === 'grid-template-rows'
			);
	await expect
		.poll(() => folds().length, { message: 'the form folds and the record unfolds' })
		.toBe(2);
	const all = question.getAnimations({ subtree: true });
	for (const animation of all) animation.pause();

	seek(folds(), 0.5);
	const halfway = height(question);
	expect(halfway, 'halfway').toBeGreaterThan(Math.min(form, record) + 1);
	expect(halfway, 'halfway').toBeLessThan(Math.max(form, record) - 1);
	finish(all);
});
