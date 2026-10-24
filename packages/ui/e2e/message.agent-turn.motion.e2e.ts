import { expect, test, type Page } from '@playwright/test';
import { example, open } from './gallery.js';
import { modes, recordPainted, settle, withoutScrollAnchoring } from './message-scroller.js';
import { between, click } from './motion.js';

/** Long enough for the reasoning stream on a loaded machine. */
const step = { timeout: 10_000 };

function agentTurn(page: Page) {
	const region = example(page, 'Agent turn');
	const root = region.locator('[data-slot="message-scroller"]');
	const question = root.locator('[data-slot="question"]');
	return {
		region,
		root,
		viewport: region.getByRole('region', { name: 'Agent transcript', exact: true }),
		question,
		form: question.locator('[data-slot="question-form"]'),
		call: root.locator('[data-slot="tool-call"]'),
		link: question.getByRole('radio', { name: 'logs/link.log', exact: true }),
		send: question.getByRole('button', { name: 'Send answer', exact: true }),
		run: region.getByRole('button', { name: 'Run turn', exact: true })
	};
}

type AgentTurn = ReturnType<typeof agentTurn>;

interface TurnFrame {
	fromEnd: number;
	jump: string | null;
	/** The `data-slot` of each element marked as entering. */
	entering: (string | null)[];
	/** The question's height, null before it mounts. */
	question: number | null;
}

/** For `recordPainted` on the transcript viewport. */
const turnFrame = (el: Element): TurnFrame => {
	const end = el.querySelector('[data-slot="message-scroller-end"]');
	const top = el.getBoundingClientRect().top + el.clientTop;
	const question = el.querySelector('[data-slot="question"]');
	return {
		fromEnd: end ? end.getBoundingClientRect().bottom - (top + el.clientHeight) : NaN,
		jump:
			el
				.closest('[data-slot="message-scroller"]')
				?.querySelector('[data-slot="message-scroller-jump"]')
				?.getAttribute('data-state') ?? null,
		entering: [...el.querySelectorAll('[data-entering]')].map((n) => n.getAttribute('data-slot')),
		question: question ? question.getBoundingClientRect().height : null
	};
};

/**
 * Turns on "Motion" and "Ask a question first", and makes the transcript shorter than the turn
 * with its question, so the turn outgrows it and the view follows.
 */
async function withQuestion(t: AgentTurn) {
	for (const name of ['Motion', 'Ask a question first']) {
		const box = t.region.getByRole('checkbox', { name, exact: true });
		await box.click();
		await expect(box).toBeChecked();
	}
	await t.root.evaluate((el) => ((el as HTMLElement).style.blockSize = '16rem'));
	await t.viewport.scrollIntoViewIfNeeded();
}

/** Waits until the question is in and done arriving, and the scroll position holds. */
async function questionArrived(t: AgentTurn) {
	await expect(t.question).toBeVisible(step);
	await expect(t.question).not.toHaveAttribute('data-entering');
	await settle(t.viewport);
}

/** Fails unless the question's height took more than two values between `from` and `to`. */
function expectGlide(values: TurnFrame[], from: number, to: number) {
	const heights = values.map((v) => v.question).filter((h): h is number => h !== null);
	expect(
		between(heights, Math.min(from, to), Math.max(from, to)).length,
		'frames with the question between its two heights'
	).toBeGreaterThan(2);
}

const overflows = (t: AgentTurn) => t.viewport.evaluate((el) => el.scrollHeight > el.clientHeight);

test.describe('agent turn motion', () => {
	for (const mode of modes) {
		test.describe(mode.name, () => {
			test.beforeEach(async ({ page }) => {
				if (!mode.native) await withoutScrollAnchoring(page);
				await open(page, '/message');
			});

			test(
				'the turn and its question arrive at the end with the end in view and the jump control hidden in every frame',
				{ tag: '@motion' },
				async ({ page }) => {
					const t = agentTurn(page);
					await withQuestion(t);
					const values = await recordPainted(
						t.viewport,
						turnFrame,
						async () => {
							await click(t.run);
							await questionArrived(t);
						},
						100
					);
					expect(await overflows(t), 'the turn outgrew the transcript').toBe(true);
					expect(
						values.filter((v) => Math.abs(v.fromEnd) >= 1).map((v) => v.fromEnd),
						'frames away from the end'
					).toEqual([]);
					expect(
						values.filter((v) => v.jump !== 'hidden').map((v) => v.jump),
						'frames with the jump control shown'
					).toEqual([]);
					const marked = new Set(values.flatMap((v) => v.entering));
					expect(marked.has('message'), 'the assistant message entered').toBe(true);
					expect(marked.has('question'), 'the question entered').toBe(true);
					const heights = values.map((v) => v.question).filter((h): h is number => h !== null);
					expectGlide(values, heights[0], heights.at(-1) ?? 0);
				}
			);

			test(
				'answering at the end folds the question into its record with the end in view in every frame',
				{ tag: '@motion' },
				async ({ page }) => {
					const t = agentTurn(page);
					await withQuestion(t);
					await click(t.run);
					await questionArrived(t);
					await t.link.click();
					await expect(t.link).toBeChecked();
					await t.viewport.evaluate((el) =>
						el.scrollTo({ top: el.scrollHeight, behavior: 'instant' })
					);
					await settle(t.viewport);
					await expect(t.root).toHaveAttribute('data-at-end');
					const pending = await t.question.evaluate((el) => el.getBoundingClientRect().height);

					const values = await recordPainted(
						t.viewport,
						turnFrame,
						async () => {
							await click(t.send);
							await expect(t.form).toHaveCount(0);
							await expect(t.call).toBeVisible();
							await expect(t.call).not.toHaveAttribute('data-entering');
						},
						100
					);
					const record = await t.question.evaluate((el) => el.getBoundingClientRect().height);
					expect(
						values.filter((v) => Math.abs(v.fromEnd) >= 1).map((v) => v.fromEnd),
						'frames away from the end'
					).toEqual([]);
					expect(
						values.some((v) => v.entering.includes('tool-call')),
						'the tool call entered'
					).toBe(true);
					expectGlide(values, pending, record);
				}
			);
		});
	}
});
