import type { ComponentProps } from 'svelte';
import { expect, onTestFinished, test } from 'vitest';
import { commands } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { iconStatusSuccessFill, iconStatusWarningFill } from '../../icons/index.js';
import { pointer } from '../dialog/dialog.test.utils.js';
import { frames, markup, slot, wait } from '../shared.test.utils.js';
import { wrapsPretty } from '../style.test.utils.js';
import { ToastQueue } from './queue.svelte.js';
import ToasterHarness from './ToasterHarness.test.svelte';

const region = () => slot('toaster');
const status = () => slot('toaster-status');
const entries = () => [...status().children].map((entry) => entry.textContent?.trim());
const item = (title: string) =>
	[...document.querySelectorAll<HTMLElement>('[data-slot="toast"]')].find((node) =>
		node.querySelector('[data-slot="toast-title"]')?.textContent?.endsWith(title)
	);
const closeButton = (title: string) =>
	item(title)?.querySelector<HTMLElement>('[data-slot="toast-close"]');
const dialogOf = (testId: string) =>
	document.querySelector<HTMLDialogElement>(`[data-testid="${testId}"]`);
const place = () => document.querySelector('[data-testid="place"]');
/** Whether a toast's arrival has ended. */
const arrived = (title: string) => item(title)?.hasAttribute('data-arrived') === true;
const countdown = (title: string) =>
	item(title)
		?.getAnimations()
		.find((animation) => (animation as CSSAnimation).animationName === 'palta-toast-countdown');

/** Renders the harness and waits for the region, which mounts after the Toaster does. */
async function show(props: ComponentProps<typeof ToasterHarness> = {}) {
	const result = await render(ToasterHarness, props);
	await expect.poll(() => document.querySelector('[data-slot="toaster"]')).not.toBeNull();
	return result;
}

const summary = (queue: ToastQueue) =>
	queue.toasts.map(({ title, closing }) => (closing ? `${title} closing` : title));

test('a queue keeps toasts oldest first, and a fourth open toast closes the oldest success, or the oldest warning when all three open are warnings', () => {
	const queue = new ToastQueue();
	queue.add('One');
	queue.add('Two', { kind: 'warning' });
	queue.add('Three');
	queue.add('Four');
	queue.add('Five', { kind: 'warning' });
	expect(summary(queue)).toEqual(['One closing', 'Two', 'Three closing', 'Four', 'Five']);
	expect(queue.toasts.map(({ id }) => id)).toEqual([1, 2, 3, 4, 5]);

	const warnings = new ToastQueue();
	for (const title of ['A', 'B', 'C']) warnings.add(title, { kind: 'warning' });
	warnings.add('D');
	expect(summary(warnings)).toEqual(['A closing', 'B', 'C', 'D']);
});

test('a queue keeps at most four closing toasts, with no Toaster or with one whose exits never end', async () => {
	const lone = new ToastQueue();
	for (let index = 1; index <= 8; index++) lone.add(`Toast ${index}`);
	expect(summary(lone)).toEqual([
		'Toast 2 closing',
		'Toast 3 closing',
		'Toast 4 closing',
		'Toast 5 closing',
		'Toast 6',
		'Toast 7',
		'Toast 8'
	]);

	const queue = new ToastQueue();
	await show({ queue, hidden: true });
	for (let index = 1; index <= 8; index++) queue.add(`Toast ${index}`);
	await expect.poll(() => item('Toast 8')).toBeDefined();
	expect(queue.toasts).toHaveLength(7);

	for (const title of ['Toast 6', 'Toast 7', 'Toast 8']) closeButton(title)?.click();
	expect(summary(queue)).toEqual([
		'Toast 5 closing',
		'Toast 6 closing',
		'Toast 7 closing',
		'Toast 8 closing'
	]);
});

test('the status element gets one entry per toast in either kind with the words of Config, and the toasts carry no live role', async () => {
	const queue = new ToastQueue();
	await show({
		queue,
		messages: { toastSuccess: 'Done', toastWarning: 'Careful' }
	});
	expect(status().getAttribute('role')).toBe('status');
	expect(status().getAttribute('aria-atomic')).toBe('false');

	queue.add('Saved', { description: 'Changes apply on the next sign-in.' });
	queue.add('2 files were not stored', { kind: 'warning' });
	await expect
		.poll(entries)
		.toEqual([
			'Done: Saved Changes apply on the next sign-in.',
			'Careful: 2 files were not stored'
		]);

	const live = [
		...region().querySelectorAll('[data-slot="toast-list"], [data-slot="toast-list"] *')
	]
		.filter((node) => ['role', 'aria-live'].some((name) => node.hasAttribute(name)))
		.map((node) => node.getAttribute('data-slot') ?? node.tagName);
	expect(live).toEqual([]);
});

test('a Toaster that mounts with toasts in the queue announces only those not announced yet', async () => {
	const queue = new ToastQueue();
	const { rerender } = await show({ queue });
	queue.add('One');
	await expect.poll(entries).toEqual(['Success: One']);

	await rerender({ mounted: false });
	queue.add('Two');
	await rerender({ mounted: true });
	await expect.poll(entries).toEqual(['Success: Two']);
	await frames(5);
	expect(entries()).toEqual(['Success: Two']);
});

test('a toast raised while a dialog plays its exit is announced once, by the status element in place after the exit', async () => {
	const queue = new ToastQueue();
	const { rerender } = await show({
		queue,
		dialog: true,
		dialogDuration: 600
	});
	await rerender({ open: true });
	await expect.poll(() => region().parentElement).toBe(dialogOf('outer'));

	await rerender({ open: false });
	queue.add('Saved');
	await expect.poll(() => arrived('Saved')).toBe(true);
	expect(dialogOf('outer')?.inert).toBe(true);
	expect(entries()).toEqual([]);

	await expect.poll(() => region().parentElement, { timeout: 3000 }).toBe(place());
	await expect.poll(entries).toEqual(['Success: Saved']);
});

test('each kind sets data-kind, its icon and the hidden word before the title, and title and description render as text', async () => {
	const queue = new ToastQueue();
	await show({ queue });
	queue.add('<b>Saved</b>', { description: '<i>now</i>' });
	queue.add('Not stored', { kind: 'warning' });
	await expect.poll(() => item('Not stored')).toBeDefined();

	const shown = [item('<b>Saved</b>'), item('Not stored')].map((node) => ({
		kind: node?.dataset.kind,
		icon: node?.querySelector('[data-slot="toast-icon"] svg')?.innerHTML,
		word: node?.querySelector('[data-slot="toast-kind"]')?.textContent,
		title: node?.querySelector('[data-slot="toast-title"]')?.textContent,
		description: node?.querySelector('[data-slot="toast-description"]')?.textContent?.trim()
	}));
	expect(shown).toEqual([
		{
			kind: 'success',
			icon: markup(iconStatusSuccessFill),
			word: 'Success: ',
			title: 'Success: <b>Saved</b>',
			description: '<i>now</i>'
		},
		{
			kind: 'warning',
			icon: markup(iconStatusWarningFill),
			word: 'Warning: ',
			title: 'Warning: Not stored',
			description: undefined
		}
	]);
});

test('the title and the description take text-wrap pretty, or balance where pretty is missing', async () => {
	const queue = new ToastQueue();
	await show({ queue });
	queue.add('Saved', { description: 'The settings apply to every host in the group.' });
	await expect.poll(() => item('Saved')).toBeDefined();
	const node = item('Saved')!;
	wrapsPretty({
		title: node.querySelector('[data-slot="toast-title"]'),
		description: node.querySelector('[data-slot="toast-description"]')
	});
});

test('under reduced motion a success is still announced', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	const queue = new ToastQueue();
	await show({ queue });
	queue.add('Renamed');
	await expect.poll(entries).toContain('Success: Renamed');
});

test('while focus is on a close button the countdown holds, and it goes on once focus leaves', async () => {
	const queue = new ToastQueue();
	await show({ queue, duration: 300 });
	queue.add('Saved');
	await expect.poll(() => closeButton('Saved')).toBeTruthy();
	closeButton('Saved')?.focus();
	await wait(800);
	expect(item('Saved')?.dataset.state).toBe('open');

	closeButton('Saved')?.blur();
	await expect.poll(() => item('Saved')?.dataset.state, { timeout: 2000 }).toBe('closed');
});

test('the region moves itself to the end of the topmost open dialog and back to its place, and a shown toast keeps its height and its countdown', async () => {
	const queue = new ToastQueue();
	const { rerender } = await show({ queue, dialog: true, duration: 60_000 });
	queue.add('Saved');
	await expect.poll(() => arrived('Saved')).toBe(true);
	const node = region();
	expect(node.parentElement).toBe(place());
	const height = item('Saved')!.getBoundingClientRect().height;

	const lastIn = (testId: string) => () => dialogOf(testId)?.lastElementChild === node;
	const moves: [ComponentProps<typeof ToasterHarness>, () => boolean][] = [
		[{ open: true }, lastIn('outer')],
		[{ innerOpen: true }, lastIn('inner')],
		[{ innerOpen: false }, lastIn('outer')],
		[{ open: false }, () => node.parentElement === place()]
	];
	for (const [props, moved] of moves) {
		const before = Number(countdown('Saved')?.currentTime);
		await rerender(props);
		await expect.poll(moved, { timeout: 3000 }).toBe(true);
		expect(region()).toBe(node);
		expect(item('Saved')!.getBoundingClientRect().height).toBeCloseTo(height, 0);
		// Firefox keeps a set time to a tenth of a millisecond.
		expect(Number(countdown('Saved')?.currentTime)).toBeGreaterThanOrEqual(before - 0.1);
	}
});

test('a toast whose focused close button left with a dialog that unmounted while open moves no focus when it closes', async () => {
	const queue = new ToastQueue();
	const { rerender } = await show({ queue, dialog: true, open: true, duration: 300 });
	await expect.poll(() => region().parentElement).toBe(dialogOf('outer'));
	queue.add('Saved');
	await expect.poll(() => closeButton('Saved')).toBeTruthy();
	const before = document.createElement('button');
	const outside = document.createElement('button');
	document.body.append(before, outside);
	onTestFinished(() => {
		before.remove();
		outside.remove();
	});
	before.focus();
	closeButton('Saved')?.focus();

	await rerender({ dialog: false });
	await expect.poll(() => region().parentElement).toBe(place());
	outside.focus();
	await expect.poll(() => item('Saved'), { timeout: 3000 }).toBeUndefined();
	expect(document.activeElement).toBe(outside);
});

test('a Toaster that unmounts together with an open dialog holding its region throws nothing', async () => {
	const queue = new ToastQueue();
	const { unmount } = await show({ queue, dialog: true, open: true });
	await expect.poll(() => region().parentElement).toBe(dialogOf('outer'));
	queue.add('Saved');
	await expect.poll(() => item('Saved')).toBeDefined();
	const errors: unknown[] = [];
	const record = (event: ErrorEvent | PromiseRejectionEvent) =>
		errors.push('reason' in event ? event.reason : event.error);
	window.addEventListener('error', record);
	window.addEventListener('unhandledrejection', record);
	onTestFinished(() => {
		window.removeEventListener('error', record);
		window.removeEventListener('unhandledrejection', record);
	});
	unmount();
	await frames(2);
	expect(errors).toEqual([]);
});

test('when a toast with focus closes, focus moves to the next toast, else the previous one, by its close button or an eviction', async () => {
	const queue = new ToastQueue();
	await show({ queue });
	for (const title of ['One', 'Two', 'Three']) queue.add(title);
	await expect.poll(() => closeButton('Three')).toBeTruthy();

	closeButton('Two')?.focus();
	closeButton('Two')?.click();
	await expect.poll(() => item('Two')?.dataset.state).toBe('closed');
	expect(document.activeElement).toBe(closeButton('Three'));

	closeButton('Three')?.click();
	await expect.poll(() => item('Three')?.dataset.state).toBe('closed');
	expect(document.activeElement).toBe(closeButton('One'));

	queue.add('Four');
	queue.add('Five');
	await expect.poll(() => closeButton('Five')).toBeTruthy();
	expect(document.activeElement).toBe(closeButton('One'));
	queue.add('Six');
	await expect.poll(() => item('One')?.dataset.state).toBe('closed');
	expect(document.activeElement).toBe(closeButton('Four'));
});

test('a touch swipe that starts on the close button leaves the toast open, and one that starts on its text closes it', async () => {
	const queue = new ToastQueue();
	await show({ queue, duration: 60_000 });
	queue.add('Renamed');
	await expect.poll(() => arrived('Renamed')).toBe(true);
	const content = item('Renamed')!.querySelector<HTMLElement>('[data-slot="toast-content"]')!;

	const fromButton = pointer(closeButton('Renamed')!);
	fromButton.down();
	await fromButton.move(20, 0);
	await fromButton.move(content.offsetWidth * 0.4, 0);
	await wait(120);
	fromButton.up();
	await frames(2);
	expect(item('Renamed')?.dataset.state).toBe('open');

	const finger = pointer(content, 0.3);
	finger.down();
	await finger.move(20, 0);
	await finger.move(content.offsetWidth * 0.4, 0);
	await wait(120);
	finger.up();
	await expect.poll(() => item('Renamed')?.dataset.state).toBe('closed');
});

test('a touch swipe toward the start side past a quarter of the width gives a few pixels at most and puts the toast back', async () => {
	const queue = new ToastQueue();
	await show({ queue, duration: 60_000 });
	queue.add('Renamed');
	await expect.poll(() => arrived('Renamed')).toBe(true);
	const content = item('Renamed')!.querySelector<HTMLElement>('[data-slot="toast-content"]')!;
	const rest = content.getBoundingClientRect().x;
	// The toast's give: the most a swipe toward the start edge moves it.
	const give = 6;

	const finger = pointer(content, 0.7);
	finger.down();
	await finger.move(-20, 0);
	await finger.move(-(content.offsetWidth / 4 + 40), 0);
	const dragged = content.getBoundingClientRect().x;
	expect(dragged, 'no further toward the start than the give').toBeGreaterThanOrEqual(
		rest - give - 0.5
	);
	expect(dragged, 'not toward the end').toBeLessThanOrEqual(rest + 0.5);
	finger.up();
	await expect.poll(() => content.getBoundingClientRect().x).toBeCloseTo(rest, 0);
	await frames(2);
	expect(item('Renamed')?.dataset.state).toBe('open');
});

test('a page rule that shortens every animation leaves a success open', async () => {
	const style = document.createElement('style');
	style.textContent = '* { animation-duration: 0.01ms !important; }';
	document.head.append(style);
	onTestFinished(() => style.remove());
	const queue = new ToastQueue();
	await show({ queue });
	queue.add('Saved');
	await expect.poll(() => item('Saved')).toBeDefined();
	await frames(10);
	expect(item('Saved')?.dataset.state).toBe('open');
});
