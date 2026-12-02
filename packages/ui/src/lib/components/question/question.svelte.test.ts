import { expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent, type Locator } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { prevented, warnings } from '../../keys/hotkeys.test.utils.js';
import { focus, frames, slot } from '../shared.test.utils.js';
import {
	contentBox,
	forcedColors,
	line,
	near,
	outline,
	px,
	rect,
	resolve
} from '../style.test.utils.js';
import QuestionHarness from './QuestionHarness.test.svelte';
import type { QuestionItem, QuestionStatus } from './types.js';

const db: QuestionItem = {
	id: 'db',
	prompt: 'Which database should the migration target?',
	kind: 'single',
	options: [
		{ label: 'Postgres', description: 'Managed by the host.' },
		{ label: 'SQLite', description: 'One file on disk.', recommended: true },
		{ label: 'MySQL' }
	],
	other: true
};

const checks: QuestionItem = {
	id: 'checks',
	prompt: 'Which checks should run?',
	kind: 'multiple',
	options: [
		{ label: 'Lint' },
		{
			label: 'Types',
			description: 'Runs the type checker.',
			recommended: true
		},
		{ label: 'Unit tests' },
		{ label: 'End-to-end tests' }
	],
	other: true,
	notes: true
};

const extra: QuestionItem = {
	id: 'extra',
	prompt: 'Anything else to know?',
	kind: 'text',
	optional: true
};

const build: QuestionItem = {
	id: 'build',
	prompt: 'Which build fails?',
	kind: 'single',
	options: [{ label: 'Debug', disabled: true }, { label: 'Release' }, { label: 'Nightly' }]
};

const statuses: [QuestionStatus, string][] = [
	['pending', 'Waiting for an answer'],
	['answered', 'Answered'],
	['expired', 'Expired'],
	['canceled', 'Canceled']
];

const root = () => page.getByTestId('root');
const value = () => page.getByTestId('value');
const radio = (name: string) => page.getByRole('radio', { name, exact: true });
const checkbox = (name: string) => page.getByRole('checkbox', { name, exact: true });
const button = (name: string) => page.getByRole('button', { name, exact: true });
const send = () => page.getByRole('button', { name: /^Send answers?$/ });
/** The element of the form part for the question with this prompt. */
function itemNode(prompt: string) {
	const node = [...document.querySelectorAll('[data-slot="question-item"]')].find((part) =>
		part.textContent?.includes(prompt)
	);
	if (!node) throw new Error(`no question item holds "${prompt}"`);
	return node;
}
const item = (prompt: string) => page.elementLocator(itemNode(prompt));
const otherField = (prompt: string) =>
	item(prompt).getByRole('textbox', { name: 'Other answer', exact: true });
const notesField = (prompt: string) => item(prompt).getByRole('textbox', { name: /^Notes\b/ });
/** Fails unless the error region of the question with this prompt holds exactly `text`. */
const expectError = (prompt: string, text: string) =>
	expect
		.poll(() => itemNode(prompt).querySelector('[data-slot="field-error"]')?.textContent?.trim())
		.toBe(text);

const el = <T extends HTMLElement = HTMLElement>(locator: Locator) => locator.element() as T;

/** Fails unless the printed `value` equals `expected`. */
const expectValue = (expected: unknown) =>
	expect.element(value()).toHaveTextContent(JSON.stringify(expected));

/** The visible text of each `dd` of the record, in order. */
const recordAnswers = () =>
	[...slot('question-record').querySelectorAll('dd')].map((dd) =>
		(dd as HTMLElement).innerText.trim()
	);

test('each kind renders its control, named by the prompt, in questions order', async () => {
	await render(QuestionHarness, { questions: [db, checks, extra] });

	await expect.element(page.getByRole('radiogroup', { name: db.prompt })).toBeInTheDocument();
	await expect
		.element(page.getByRole('group', { name: checks.prompt, exact: true }))
		.toBeInTheDocument();
	await expect
		.element(
			page.getByRole('textbox', {
				name: /^Anything else to know\?\s*Optional$/
			})
		)
		.toBeInTheDocument();
	for (const name of ['Postgres', 'SQLite', 'MySQL', 'Other']) {
		await expect.element(item(db.prompt).getByRole('radio', { name, exact: true })).toBeVisible();
	}
	for (const name of ['Lint', 'Types', 'Unit tests', 'End-to-end tests', 'Other']) {
		await expect
			.element(item(checks.prompt).getByRole('checkbox', { name, exact: true }))
			.toBeVisible();
	}
	await expect.element(otherField(db.prompt)).toBeVisible();
	await expect.element(otherField(checks.prompt)).toBeVisible();
	await expect.element(notesField(checks.prompt)).toBeVisible();
	await expect.element(notesField(db.prompt)).not.toBeInTheDocument();

	const kinds = [...document.querySelectorAll('[data-slot="question-item"]')].map((node) =>
		node.getAttribute('data-kind')
	);
	expect(kinds).toEqual(['single', 'multiple', 'text']);
	await expect.element(root()).toHaveAttribute('data-message', 'ask');
});

test('the Other field is indented to the option labels and stays inside its column', async () => {
	await render(QuestionHarness, { questions: [db, checks] });

	for (const prompt of [db.prompt, checks.prompt]) {
		const field = el(otherField(prompt));
		const label = itemNode(prompt).querySelector('.palta-question-option-label')!;
		const column = field.parentElement!.getBoundingClientRect();
		const box = field.getBoundingClientRect();
		const offset = box.left - label.getBoundingClientRect().left;
		expect(Math.abs(offset), `${prompt}: offset from the label text`).toBeLessThanOrEqual(0.5);
		expect(box.left, prompt).toBeGreaterThanOrEqual(column.left - 0.5);
		expect(box.right, prompt).toBeLessThanOrEqual(column.right + 0.5);
	}
});

test('an option is named by its label alone and described by Recommended and its description', async () => {
	await render(QuestionHarness, { questions: [db, checks] });

	await expect.element(radio('Postgres')).toHaveAccessibleDescription('Managed by the host.');
	await expect.element(radio('SQLite')).toHaveAccessibleDescription(/^Recommended\.?\s+One file/);
	await expect.element(radio('MySQL')).toHaveAccessibleDescription('');
	await expect
		.element(checkbox('Types'))
		.toHaveAccessibleDescription(/^Recommended\.?\s+Runs the type checker\.$/);
	await expect.element(checkbox('Lint')).toHaveAccessibleDescription('');
});

test('typing in Other checks it, an option unchecks it, and checking it again brings the text back', async () => {
	await render(QuestionHarness, { questions: [db] });

	await radio('Postgres').click();
	await otherField(db.prompt).fill('CockroachDB');
	await expect.element(radio('Other')).toBeChecked();
	await expect.element(radio('Postgres')).not.toBeChecked();
	await expectValue({ db: { other: 'CockroachDB' } });

	await radio('MySQL').click();
	await expectValue({ db: { selected: ['MySQL'] } });
	await expect.element(otherField(db.prompt)).toHaveValue('CockroachDB');

	await radio('Other').click();
	await expectValue({ db: { other: 'CockroachDB' } });
});

test('in multiple choice, typing in Other checks its box, and unchecking it keeps the text out of the value', async () => {
	await render(QuestionHarness, { questions: [checks] });

	await checkbox('Lint').click();
	await otherField(checks.prompt).fill('Bench');
	await expect.element(checkbox('Other')).toBeChecked();
	await expect.element(checkbox('Lint')).toBeChecked();
	await expectValue({ checks: { selected: ['Lint'], other: 'Bench' } });

	await checkbox('Other').click();
	await expectValue({ checks: { selected: ['Lint'] } });
	await expect.element(otherField(checks.prompt)).toHaveValue('Bench');
});

test('the Other radio never takes the value of an option', async () => {
	const clash: QuestionItem = {
		id: 'mode',
		prompt: 'Which mode?',
		kind: 'single',
		options: [{ label: 'Fast' }, { label: 'Something else', value: 'other' }],
		other: true
	};
	await render(QuestionHarness, { questions: [clash] });

	await radio('Other').click();
	await expect.element(radio('Something else')).not.toBeChecked();
	await expectValue({ mode: { other: '' } });
	await radio('Something else').click();
	await expect.element(radio('Other')).not.toBeChecked();
	await expectValue({ mode: { selected: ['other'] } });
});

test('value holds selections in option order, notes while not empty, and no key for untouched questions', async () => {
	const onValueChange = vi.fn();
	await render(QuestionHarness, {
		questions: [db, checks, extra],
		onValueChange
	});

	await expectValue({});
	await checkbox('Unit tests').click();
	await checkbox('Lint').click();
	await expectValue({ checks: { selected: ['Lint', 'Unit tests'] } });

	await checkbox('Other').click();
	await expectValue({
		checks: { selected: ['Lint', 'Unit tests'], other: '' }
	});
	await checkbox('Other').click();

	await notesField(checks.prompt).fill('Skip the slow ones');
	await expectValue({
		checks: { selected: ['Lint', 'Unit tests'], notes: 'Skip the slow ones' }
	});
	await notesField(checks.prompt).fill('');
	await expectValue({ checks: { selected: ['Lint', 'Unit tests'] } });

	await item(extra.prompt).getByRole('textbox').fill('It fails on arm64');
	await expectValue({
		checks: { selected: ['Lint', 'Unit tests'] },
		extra: { text: 'It fails on arm64' }
	});
	expect(onValueChange).toHaveBeenLastCalledWith({
		checks: { selected: ['Lint', 'Unit tests'] },
		extra: { text: 'It fails on arm64' }
	});
});

test('a value given by the app fills the form, and onValueChange fires only for the reader', async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(QuestionHarness, {
		questions: [db, checks],
		value: {
			db: { other: 'CockroachDB' },
			checks: { selected: ['Types'], notes: 'Fast' }
		},
		onValueChange
	});

	await expect.element(radio('Other')).toBeChecked();
	await expect.element(otherField(db.prompt)).toHaveValue('CockroachDB');
	await expect.element(checkbox('Types')).toBeChecked();
	await expect.element(notesField(checks.prompt)).toHaveValue('Fast');

	await rerender({ value: { db: { selected: ['MySQL'] } } });
	await expect.element(radio('MySQL')).toBeChecked();
	await expect.element(checkbox('Types')).not.toBeChecked();
	expect(onValueChange).not.toHaveBeenCalled();

	await radio('Postgres').click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith({
		db: { selected: ['Postgres'] }
	});
});

test('a send trims text and drops what is empty, so the payload is valid as sent', async () => {
	const onSubmit = vi.fn();
	await render(QuestionHarness, { questions: [db, checks, extra], onSubmit });

	await otherField(db.prompt).fill('  CockroachDB \n');
	await checkbox('Lint').click();
	await notesField(checks.prompt).fill('   ');
	await item(extra.prompt).getByRole('textbox').fill('  ');
	await send().click();

	expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
		db: { other: 'CockroachDB' },
		checks: { selected: ['Lint'] }
	});
});

test('Enter on a radio sends once', async () => {
	const onSubmit = vi.fn();
	await render(QuestionHarness, { questions: [db], onSubmit });

	await radio('Postgres').click();
	focus(radio('Postgres'));
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => onSubmit.mock.calls.length).toBe(1);
	await new Promise((resolve) => setTimeout(resolve, 100));
	expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
		db: { selected: ['Postgres'] }
	});
});

test('Shift+Enter in Other adds a line, and Mod+Enter in Notes sends', async () => {
	const onSubmit = vi.fn();
	await render(QuestionHarness, { questions: [checks], onSubmit });

	await expect.element(otherField(checks.prompt)).toHaveAttribute('enterkeyhint', 'send');
	await otherField(checks.prompt).click();
	await userEvent.keyboard('Bench{Shift>}{Enter}{/Shift}nightly');
	await expect.element(otherField(checks.prompt)).toHaveValue('Bench\nnightly');
	expect(onSubmit).not.toHaveBeenCalled();

	await notesField(checks.prompt).click();
	await userEvent.keyboard('a{Shift>}{Enter}{/Shift}b');
	await userEvent.keyboard('{Control>}{Enter}{/Control}');
	await expect.poll(() => onSubmit.mock.calls.length).toBe(1);
	expect(onSubmit).toHaveBeenCalledWith({
		checks: { other: 'Bench\nnightly', notes: 'a\nb' }
	});
});

test('Enter does not send when the app prevented the keydown', async () => {
	const onSubmit = vi.fn();
	await render(QuestionHarness, { questions: [db], onSubmit });
	await radio('Postgres').click();
	const target = el(radio('Postgres'));
	const prevent = (event: KeyboardEvent) => event.preventDefault();
	target.addEventListener('keydown', prevent);
	onTestFinished(() => target.removeEventListener('keydown', prevent));

	target.focus();
	await userEvent.keyboard('{Enter}');
	await new Promise((resolve) => setTimeout(resolve, 100));
	expect(onSubmit).not.toHaveBeenCalled();
});

test('a send with gaps gives each question its own error, focuses the first and calls nothing', async () => {
	const onSubmit = vi.fn();
	const text: QuestionItem = {
		...extra,
		id: 'why',
		prompt: 'Why?',
		optional: false
	};
	await render(QuestionHarness, {
		questions: [build, db, checks, text],
		onSubmit
	});

	await expectError(build.prompt, '');
	await item(text.prompt).getByRole('textbox').fill('   ');
	await send().click();

	await expectError(build.prompt, 'Pick an option');
	await expectError(db.prompt, 'Pick an option or type an answer');
	await expectError(checks.prompt, 'Pick an option or type an answer');
	await expectError(text.prompt, 'Type an answer');
	await expect.element(radio('Release')).toHaveFocus();
	expect(onSubmit).not.toHaveBeenCalled();

	await expect
		.element(page.getByRole('radiogroup', { name: build.prompt }))
		.toHaveAttribute('aria-invalid', 'true');
	await expect.element(item(text.prompt).getByRole('textbox')).toHaveAttribute('aria-invalid');
	await expect
		.element(item(text.prompt).getByRole('textbox'))
		.toHaveAccessibleDescription('Type an answer');
});

test('a multiple choice question with a gap marks its boxes invalid, takes focus, and clears once checked', async () => {
	const onSubmit = vi.fn();
	const picks: QuestionItem = { ...checks, other: false, notes: false };
	await render(QuestionHarness, { questions: [db, picks], onSubmit });

	await radio('MySQL').click();
	await send().click();

	const group = page.getByRole('group', { name: picks.prompt, exact: true });
	await expectError(picks.prompt, 'Pick at least one option');
	await expectError(db.prompt, '');
	await expect.element(checkbox('Lint')).toHaveFocus();
	await expect.element(group).toHaveAccessibleDescription('Pick at least one option');
	expect(el(group).hasAttribute('aria-invalid'), 'aria-invalid is deprecated on group').toBe(false);
	for (const name of ['Lint', 'Types', 'Unit tests', 'End-to-end tests']) {
		await expect.element(checkbox(name)).toHaveAttribute('aria-invalid', 'true');
	}
	expect(onSubmit).not.toHaveBeenCalled();

	await userEvent.keyboard(' ');
	await expectError(picks.prompt, '');
	await expect.element(checkbox('Lint')).not.toHaveAttribute('aria-invalid');
});

test('an error clears when its question is answered, while the others stay', async () => {
	await render(QuestionHarness, { questions: [build, db] });

	await send().click();
	await expectError(build.prompt, 'Pick an option');
	await radio('Postgres').click();
	await expectError(db.prompt, '');
	await expectError(build.prompt, 'Pick an option');
});

test('Other checked and empty asks for the text even when optional, and focuses the Other field', async () => {
	const onSubmit = vi.fn();
	await render(QuestionHarness, {
		questions: [build, { ...db, optional: true }],
		onSubmit
	});

	await radio('Nightly').click();
	await radio('Other').click();
	await send().click();

	await expectError(db.prompt, 'Type your answer, or pick another option');
	await expect.element(otherField(db.prompt)).toHaveFocus();
	expect(onSubmit).not.toHaveBeenCalled();
	await userEvent.keyboard('Neon');
	await expectError(db.prompt, '');
});

test('in multiple choice, an empty Other asks to type or uncheck Other, also with another box checked, and clears once unchecked', async () => {
	await render(QuestionHarness, { questions: [checks] });

	await checkbox('Other').click();
	await send().click();
	await checkbox('Lint').click();
	await expectError(checks.prompt, 'Type your answer, or uncheck Other');

	await checkbox('Other').click();
	await expectError(checks.prompt, '');
});

test('asked again with an empty value, the form keeps no Other text or errors from the last round', async () => {
	const onSubmit = vi.fn();
	const { rerender } = await render(QuestionHarness, {
		questions: [{ ...db, optional: true }, build],
		onSubmit
	});

	await otherField(db.prompt).fill('CockroachDB');
	await send().click();
	await expectError(build.prompt, 'Pick an option');
	await rerender({ status: 'answered' });
	await rerender({ status: 'pending', value: {} });

	await expect.element(otherField(db.prompt)).toHaveValue('');
	await expectError(build.prompt, '');
	await radio('Release').click();
	await send().click();
	expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ build: { selected: ['Release'] } });
	await radio('Other').click();
	await expectValue({ db: { other: '' }, build: { selected: ['Release'] } });
});

test('notes with nothing picked block the send, even on an optional question', async () => {
	const onSubmit = vi.fn();
	await render(QuestionHarness, { questions: [{ ...checks, optional: true }], onSubmit });

	await notesField(checks.prompt).fill('Skip the slow ones');
	await send().click();

	await expectError(checks.prompt, 'Pick an option or type an answer');
	await expect.element(checkbox('Lint')).toHaveFocus();
	expect(onSubmit).not.toHaveBeenCalled();
});

test('an optional question left empty sends without it', async () => {
	const onSubmit = vi.fn();
	await render(QuestionHarness, { questions: [build, extra], onSubmit });

	await radio('Release').click();
	await send().click();
	expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
		build: { selected: ['Release'] }
	});
	await expectError(extra.prompt, '');
});

test('the send button names one answer or several and is never disabled', async () => {
	const { rerender } = await render(QuestionHarness, { questions: [db] });

	await expect.element(button('Send answer')).toHaveAttribute('type', 'submit');
	await send().click();
	await expect.element(send()).toBeEnabled();
	await expect.element(send()).not.toHaveAttribute('aria-disabled', 'true');

	await rerender({ questions: [db, checks] });
	await expect.element(button('Send answers')).toBeInTheDocument();
});

test('the actions come before send, and the header content before the status text', async () => {
	await render(QuestionHarness, { questions: [db], extras: true });

	focus(button('Skip'));
	await userEvent.tab();
	await expect.element(send()).toHaveFocus();
	const link = el(page.getByTestId('header-link'));
	expect(slot('question-header').contains(link)).toBe(true);
	expect(
		link.compareDocumentPosition(slot('question-status')) & Node.DOCUMENT_POSITION_FOLLOWING
	).toBeTruthy();
	expect(
		link.compareDocumentPosition(slot('question-title')) & Node.DOCUMENT_POSITION_PRECEDING
	).toBeTruthy();
});

test('in a narrow frame the status moves whole to a line of its own below the title and ends at the header end', async () => {
	await render(QuestionHarness, {
		questions: [db],
		source: 'test-runner',
		extras: true,
		width: 300
	});
	const header = slot('question-header');
	const title = slot('question-title');
	const status = slot('question-status');
	const lineHeight = Number.parseFloat(getComputedStyle(header).lineHeight);
	const inset = (px('--palta-control-md') - px('--palta-control-sm')) / 2;
	const parts = [...header.children].map(rect);

	near(rect(title).height, lineHeight, 'title height');
	expect(rect(status).top, 'status below the title').toBeGreaterThanOrEqual(rect(title).bottom);
	near(rect(status).right, contentBox(header).right, 'status end');
	near(Math.min(...parts.map((box) => box.top)) - rect(header).top, inset, 'space above');
	near(rect(header).bottom - Math.max(...parts.map((box) => box.bottom)), inset, 'space below');
});

test('in a wide frame the header is one row as tall as a medium control, its parts centered', async () => {
	await render(QuestionHarness, {
		questions: [db],
		source: 'test-runner',
		extras: true,
		width: 640
	});
	const header = slot('question-header');
	const middle = (node: Element) => rect(node).top + rect(node).height / 2;

	near(rect(header).height, px('--palta-control-md'), 'header height');
	for (const part of header.children) {
		near(middle(part), middle(header), `${part.getAttribute('data-slot') ?? part.tagName} middle`);
	}
});

test('the send row has a 1px line above it from edge to edge of the question, the form gap above the line and 12px under it', async () => {
	const [viewportWidth, viewportHeight] = [innerWidth, innerHeight];
	onTestFinished(() => page.viewport(viewportWidth, viewportHeight));
	await page.viewport(800, 900);
	await render(QuestionHarness, { questions: [db] });
	scrollTo(0, 0);
	const box = rect(root().element());
	const footer = slot('question-footer');
	const edge = rect(footer);
	const { borderTopWidth, borderTopStyle, borderTopColor } = getComputedStyle(footer);
	const gap = parseFloat(getComputedStyle(slot('question-form')).rowGap);

	expect([borderTopWidth, borderTopStyle]).toEqual(['1px', 'solid']);
	expect(borderTopColor).toBe(resolve('var(--palta-color-border-subtle)', footer));
	near(edge.left, box.left, 'line start', 0.5);
	near(edge.right, box.right, 'line end', 0.5);
	for (const x of [box.left + 2, box.right - 2]) {
		expect(document.elementFromPoint(x, edge.top + 0.5), `line at ${x}`).toBe(footer);
	}
	near(edge.top, rect(itemNode(db.prompt)).bottom + gap, 'line top', 0.5);
	near(contentBox(footer).top, edge.top + 1 + px('--palta-space-3'), 'row top', 0.5);
	near(contentBox(footer).right, box.right - px('--palta-space-3'), 'row end', 0.5);
});

test('while submitting, Enter and a click on send do not send again, and focus stays on send', async () => {
	const onSubmit = vi.fn();
	await render(QuestionHarness, {
		questions: [db],
		onSubmit,
		submitting: true
	});

	await expect.element(root()).toHaveAttribute('data-submitting');
	await expect.element(send()).toHaveAttribute('aria-busy', 'true');
	await radio('Postgres').click();
	focus(radio('Postgres'));
	await userEvent.keyboard('{Enter}');
	await send().click();
	focus(send());
	await userEvent.keyboard('{Enter}');
	await new Promise((resolve) => setTimeout(resolve, 100));
	expect(onSubmit).not.toHaveBeenCalled();
	await expect.element(send()).toHaveFocus();
	await expect.element(radio('MySQL')).toBeEnabled();
});

test('a send error shows beside send, describes it, and keeps the answers', async () => {
	const { rerender } = await render(QuestionHarness, { questions: [db] });
	const line = () => slot('question-error');

	expect(line().getAttribute('aria-live')).toBe('polite');
	expect(line().textContent?.trim()).toBe('');
	await radio('SQLite').click();
	await send().click();

	await rerender({ error: 'Could not send the answer.' });
	await expect.element(page.getByText('Could not send the answer.')).toBeVisible();
	await expect.element(send()).toHaveAccessibleDescription(/Could not send the answer\./);
	await expect.element(radio('SQLite')).toBeChecked();
	await expectValue({ db: { selected: ['SQLite'] } });

	await rerender({ error: undefined });
	await expect.element(send()).not.toHaveAccessibleDescription(/Could not send/);
});

test('each status sets data-status, an icon of its own and its text; statusLabel replaces the text', async () => {
	const { rerender } = await render(QuestionHarness, { questions: [db] });
	const icons = new Set<string>();

	for (const [status, text] of statuses) {
		await rerender({ status });
		await expect.element(root()).toHaveAttribute('data-status', status);
		const icon = slot('question-icon');
		expect(icon.getAttribute('data-status'), status).toBe(status);
		expect(icon.getAttribute('aria-hidden'), status).toBe('true');
		icons.add(icon.innerHTML);
		await expect.element(page.getByText(text, { exact: true })).toBeVisible();
	}
	expect(icons.size, 'one icon shape per status').toBe(statuses.length);

	await rerender({
		status: 'answered',
		statusLabel: 'Answered on another device'
	});
	expect(slot('question-status').textContent?.trim()).toBe('Answered on another device');
});

test('the Root is a group named by its title and status, with the source when one is given', async () => {
	const { rerender } = await render(QuestionHarness, { questions: [db] });

	const named = async (name: string) => {
		const group = page.getByRole('group', { name, exact: true });
		await expect.element(group).toBeInTheDocument();
		expect(group.element(), name).toBe(root().element());
	};

	await named('Question Waiting for an answer');
	await rerender({ source: 'test-runner', status: 'expired' });
	await named('Question from test-runner Expired');
});

test('when the question settles with focus in it, the Root takes focus', async () => {
	const { rerender } = await render(QuestionHarness, { questions: [db] });

	await otherField(db.prompt).click();
	await rerender({ status: 'answered' });
	await expect.element(root()).toHaveFocus();
	// Three frames, well inside the panel duration a fold would take.
	await frames(3);
	expect(document.querySelector('[data-slot="question-form"]'), 'the form left').toBeNull();
});

test('when the question settles with focus elsewhere, focus stays there', async () => {
	const { rerender } = await render(QuestionHarness, { questions: [db] });

	focus(button('Outside'));
	await rerender({ status: 'expired' });
	await expect.poll(() => document.querySelector('[data-slot="question-record"]')).not.toBeNull();
	await expect.element(button('Outside')).toHaveFocus();
});

test('a preview shows only while its option is checked and stays out of its description', async () => {
	const withPreviews: QuestionItem = {
		...db,
		other: false,
		options: [
			{
				label: 'Postgres',
				description: 'Managed by the host.',
				preview: 'url = "postgres://db"'
			},
			{ label: 'SQLite', preview: 'path = "data.db"' }
		]
	};
	await render(QuestionHarness, { questions: [withPreviews] });
	const previews = () => [
		...document.querySelectorAll<HTMLElement>('[data-slot="question-preview"]')
	];

	expect(previews().map((p) => getComputedStyle(p).display)).toEqual(['none', 'none']);
	await radio('Postgres').click();
	await expect.element(page.getByText('url = "postgres://db"')).toBeVisible();
	expect(getComputedStyle(previews()[1]).display).toBe('none');
	await expect.element(radio('Postgres')).toHaveAccessibleDescription('Managed by the host.');

	await radio('SQLite').click();
	expect(getComputedStyle(previews()[0]).display).toBe('none');
	await expect.element(page.getByText('path = "data.db"')).toBeVisible();
	expect(previews()[1].closest('label'), 'the preview is outside the label').toBeNull();
});

test('the preview snippet receives the option and its question', async () => {
	await render(QuestionHarness, {
		questions: [{ ...db, options: [{ label: 'Postgres', preview: 'pg' }] }],
		customPreview: true
	});

	await radio('Postgres').click();
	await expect.element(page.getByTestId('custom-preview')).toHaveTextContent('db: pg');
	expect(slot('question-preview').querySelector('[data-slot="code-block"]')).toBeNull();
});

test('the record lists selections in option order, then Other, then notes on a line of their own', async () => {
	const { rerender } = await render(QuestionHarness, {
		questions: [checks, extra],
		status: 'answered',
		answers: {
			checks: {
				selected: ['Unit tests', 'Lint'],
				other: 'Bench',
				notes: 'Fast first'
			},
			extra: { text: 'line one\nline two' }
		}
	});
	const list = (locale: string) =>
		new Intl.ListFormat(locale, { type: 'unit' }).format(['Lint', 'Unit tests']);

	expect(document.querySelector('[data-slot="question-form"]'), 'the form is gone').toBeNull();
	const terms = [...slot('question-record').querySelectorAll('dt')].map((dt) =>
		dt.textContent?.trim()
	);
	expect(terms).toEqual([checks.prompt, extra.prompt]);
	const [choice, text] = recordAnswers();
	const lines = choice.split('\n');
	expect(lines[0].startsWith(list('en')), choice).toBe(true);
	expect(choice.indexOf('Other: Bench'), choice).toBeGreaterThan(list('en').length - 1);
	expect(lines.at(-1), 'notes on their own line').toBe('Notes: Fast first');
	expect(text).toBe('line one\nline two');

	expect(list('es')).not.toBe(list('en'));
	await rerender({ locale: 'es' });
	expect(recordAnswers()[0].startsWith(list('es'))).toBe(true);
});

test('the title and the record show the source, Other and notes exactly as given', async () => {
	await render(QuestionHarness, {
		questions: [checks],
		source: 'ci $&',
		status: 'answered',
		answers: { checks: { other: 'Bench $&', notes: 'Fast $&' } }
	});

	await expect.element(root()).toHaveAccessibleName('Question from ci $& Answered');
	expect(recordAnswers()).toEqual(['Other: Bench $&\nNotes: Fast $&']);
});

test('a record without answers shows the prompts, and an ended question says No answer', async () => {
	const { rerender } = await render(QuestionHarness, {
		questions: [db, checks],
		status: 'answered'
	});

	const terms = () =>
		[...slot('question-record').querySelectorAll('dt')].map((dt) => dt.textContent?.trim());
	expect(terms()).toEqual([db.prompt, checks.prompt]);
	expect(recordAnswers().join('')).toBe('');

	await rerender({ answers: { db: { selected: ['MySQL'] } } });
	expect(recordAnswers()).toEqual(['MySQL', 'No answer']);
	await rerender({ answers: { db: { selected: ['Neon'] } } });
	expect(recordAnswers(), 'a value with no option shows as itself').toEqual(['Neon', 'No answer']);

	for (const status of ['expired', 'canceled'] as const) {
		await rerender({ status, answers: undefined });
		expect(recordAnswers(), status).toEqual(['No answer', 'No answer']);
	}
});

test('only the field errors and the send error are live regions, in every status', async () => {
	const { rerender } = await render(QuestionHarness, {
		questions: [db, checks]
	});
	const live = () =>
		[root().element(), ...root().element().querySelectorAll('*')]
			.filter((node) => node.matches('[aria-live], [role="status"], [role="alert"], [role="log"]'))
			.map((node) => node.getAttribute('data-slot'));

	expect(live()).toEqual(['field-error', 'field-error', 'question-error']);
	for (const [status] of statuses.slice(1)) {
		await rerender({ status });
		await expect.element(root()).toHaveAttribute('data-status', status);
		await expect.poll(live, { message: status }).toEqual([]);
	}
});

/** The printed `value`, parsed. */
const answers = () => JSON.parse(value().element().textContent ?? '');
const hints = () => root().element().querySelectorAll('[data-slot="kbd"]');

test('a digit checks and focuses that radio, and the number after the options checks Other and focuses its field', async () => {
	await render(QuestionHarness, { questions: [db] });

	focus(radio('Postgres'));
	await userEvent.keyboard('2');
	await expect.element(radio('SQLite')).toBeChecked();
	await expect.element(radio('SQLite')).toHaveFocus();

	await userEvent.keyboard('4');
	await expect.element(radio('Other')).toBeChecked();
	await expect.element(otherField(db.prompt)).toHaveFocus();
});

test('in multiple choice a digit toggles that checkbox and focuses it', async () => {
	await render(QuestionHarness, { questions: [checks] });

	focus(checkbox('Lint'));
	await userEvent.keyboard('3');
	await expect.element(checkbox('Unit tests')).toBeChecked();
	await expect.element(checkbox('Unit tests')).toHaveFocus();
	await userEvent.keyboard('3');
	await expect.element(checkbox('Unit tests')).not.toBeChecked();
});

test('outside a question item a digit picks in the only choice question, and with two of them goes on unprevented', async () => {
	const { unmount } = await render(QuestionHarness, { questions: [db] });
	focus(send());
	await userEvent.keyboard('1');
	await expect.element(radio('Postgres')).toBeChecked();
	unmount();

	await render(QuestionHarness, { questions: [build, checks] });
	const seen = prevented();
	focus(send());
	await userEvent.keyboard('1');
	expect(seen).toEqual([false]);
	expect(answers()).toEqual({});
});

test('with active a digit picks with focus outside the Question', async () => {
	const { rerender } = await render(QuestionHarness, { questions: [db] });
	focus(button('Outside'));
	await userEvent.keyboard('1');
	expect(answers()).toEqual({});

	await rerender({ active: true });
	await userEvent.keyboard('1');
	await expect.element(radio('Postgres')).toBeChecked();
	await expect.element(radio('Postgres')).toHaveFocus();
});

test('with characterKeys false in a Config around it, digits pick nothing and no hints render', async () => {
	const { rerender } = await render(QuestionHarness, {
		questions: [db],
		hotkeys: { characterKeys: false }
	});

	focus(radio('SQLite'));
	await userEvent.keyboard('1');
	expect(answers()).toEqual({});
	expect(hints()).toHaveLength(0);

	await rerender({ hotkeys: { characterKeys: true } });
	await userEvent.keyboard('1');
	await expect.element(radio('Postgres')).toBeChecked();
});

test("an app shortcut in the header snippet fires while the Question's digits are off", async () => {
	const onAppKey = vi.fn();
	await render(QuestionHarness, { questions: [db], status: 'answered', onAppKey });

	focus(page.getByTestId('header-link'));
	await userEvent.keyboard('{Control>}j{/Control}');
	expect(onAppKey.mock.calls).toEqual([['header']]);
});

test('questionHotkeys remapped in Config change the keys that pick and the radios aria-keyshortcuts', async () => {
	await render(QuestionHarness, {
		questions: [db],
		hotkeys: { remap: { 'question.option.1': 'alt+1' } }
	});
	await expect.element(radio('Postgres')).toHaveAttribute('aria-keyshortcuts', 'Alt+1');

	focus(radio('SQLite'));
	await userEvent.keyboard('1');
	expect(answers()).toEqual({});
	await userEvent.keyboard('{Alt>}1{/Alt}');
	await expect.element(radio('Postgres')).toBeChecked();
});

test('shortcuts false binds no digits and sets no aria-keyshortcuts; on, each row has its number', async () => {
	const { rerender } = await render(QuestionHarness, { questions: [db], shortcuts: false });
	const names = ['Postgres', 'SQLite', 'MySQL', 'Other'];

	focus(radio('SQLite'));
	await userEvent.keyboard('1');
	expect(answers()).toEqual({});
	for (const name of names) {
		await expect.element(radio(name)).not.toHaveAttribute('aria-keyshortcuts');
	}
	expect(hints()).toHaveLength(0);

	await rerender({ shortcuts: true });
	for (const [index, name] of names.entries()) {
		await expect.element(radio(name)).toHaveAttribute('aria-keyshortcuts', String(index + 1));
	}
	expect(hints()).toHaveLength(names.length);
});

test('once answered, a digit with focus on the Root goes on unprevented', async () => {
	const { rerender } = await render(QuestionHarness, { questions: [db], status: 'answered' });
	const seen = prevented();

	el(root()).focus();
	await expect.element(root()).toHaveFocus();
	await userEvent.keyboard('1');
	expect(seen).toEqual([false]);
	expect(answers()).toEqual({});

	await rerender({ status: 'pending' });
	el(root()).focus();
	await userEvent.keyboard('1');
	await expect.element(radio('Postgres')).toBeChecked();
});

test('a digit that first fired in a Question without active still warns once in an active one', async () => {
	const warned = warnings();
	const { rerender } = await render(QuestionHarness, { questions: [db] });
	focus(radio('Postgres'));
	await userEvent.keyboard('3');
	await expect.element(radio('MySQL')).toBeChecked();
	expect(warned().filter((text) => text.includes('question.option.3'))).toEqual([]);

	await rerender({ active: true });
	focus(button('Outside'));
	await userEvent.keyboard('3');
	await userEvent.keyboard('3');
	expect(warned().filter((text) => text.includes('question.option.3'))).toHaveLength(1);
});

test('in forced colors a question has a 1px CanvasText edge inside its box', async (context) => {
	const system = await forcedColors(context);
	await render(QuestionHarness, { questions: [db] });

	expect(outline(root().element())).toEqual(line(system('CanvasText')));
});

test('in forced colors a hovered option has a 1px Highlight line inside its box', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(QuestionHarness, { questions: [db] });
	const option = page
		.getByRole('radio', { name: /^Postgres/ })
		.element()
		.closest('.palta-question-option')!;
	await userEvent.hover(option);
	expect(outline(option)).toEqual(line(system('Highlight')));
});
