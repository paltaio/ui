import { expect, test, type Page } from '@playwright/test';
import { pass } from './animation.js';
import { example, open } from './gallery.js';

const deniedSentence =
	'I did not read the link log, so this answer rests on the build settings alone.';
const lastSentence = 'The link step passes once the debug info goes to its own file.';

/** Long enough for the reasoning stream, the run after Approve, or the answer on a loaded machine. */
const step = { timeout: 10_000 };

function agentTurn(page: Page) {
	const region = example(page, 'Agent turn');
	const assistant = region.getByRole('article', { name: /^Assistant\b/ });
	const call = assistant.locator('[data-slot="tool-call"]');
	return {
		region,
		assistant,
		call,
		status: region.locator('[data-slot="message-scroller-status"]'),
		run: region.getByRole('button', { name: 'Run turn', exact: true }),
		reset: region.getByRole('button', { name: 'Reset', exact: true }),
		thinking: region.getByRole('button', { name: 'Thinking', exact: true }),
		thought: region.getByRole('button', { name: /^Thought for \d+ seconds?$/ }),
		approve: call.getByRole('button', { name: 'Approve', exact: true }),
		deny: call.getByRole('button', { name: 'Deny', exact: true }),
		field: call.getByRole('textbox', { name: 'Reason', exact: true }),
		marker: assistant.locator('[data-slot="marker"]', { hasText: 'Switched to the larger model' }),
		denied: assistant.getByText(deniedSentence),
		last: assistant.getByText(lastSentence)
	};
}

type AgentTurn = ReturnType<typeof agentTurn>;

interface Announcement {
	text: string;
	/** The tool call's `data-status` when the text changed, null before the call exists. */
	call: string | null;
	streaming: boolean;
	/** Characters in the assistant's body when the text changed. */
	body: number;
}

type AnnouncementWindow = Window & { __announced?: Announcement[] };

/** Records each new text of the example's status region, with the turn's state at that moment. */
const recordAnnouncements = (t: AgentTurn) =>
	t.region.evaluate((region) => {
		const status = region.querySelector('[data-slot="message-scroller-status"]');
		if (!status) throw new Error('no status region');
		const announced: Announcement[] = [];
		(window as AnnouncementWindow).__announced = announced;
		let last = status.textContent ?? '';
		new MutationObserver(() => {
			const text = status.textContent ?? '';
			if (text === last) return;
			last = text;
			if (!text) return;
			const assistant = [...region.querySelectorAll('[data-slot="message"]')].at(-1);
			const body = assistant?.querySelector('[data-slot="message-body"]');
			announced.push({
				text,
				call: region.querySelector('[data-slot="tool-call"]')?.getAttribute('data-status') ?? null,
				streaming: assistant?.hasAttribute('data-streaming') ?? false,
				body: body?.textContent?.length ?? 0
			});
		}).observe(status, { childList: true, subtree: true, characterData: true });
	});

const announcements = (page: Page) =>
	page.evaluate(() => (window as AnnouncementWindow).__announced ?? []);

const bodyLength = (t: AgentTurn) =>
	t.assistant.locator('[data-slot="message-body"]').evaluate((el) => el.textContent?.length ?? 0);

/** Runs the turn up to the tool call waiting for approval. */
async function untilApproval(t: AgentTurn) {
	await t.run.click();
	await expect(t.status).toHaveText('Assistant is replying');
	await expect(t.thinking).toHaveAttribute('aria-expanded', 'true');
	await expect(t.thought, 'the reasoning ends and closes').toHaveAttribute(
		'aria-expanded',
		'false',
		step
	);
	await expect(t.call).toHaveAttribute('data-status', 'waiting');
	await expect(t.approve).toBeVisible();
	await expect(t.status).toHaveText('read_file needs approval');
}

/**
 * Waits for the answer to end and checks the order and timing of the announcements. `decided` is
 * the call's status after Approve or Deny.
 */
async function expectReplied(t: AgentTurn, decided: 'running' | 'denied') {
	await expect(t.last).toBeVisible(step);
	await expect(t.status).toHaveText('Assistant replied', step);
	const final = await bodyLength(t);
	const said = await announcements(t.region.page());
	expect(said.map((a) => a.text)).toEqual([
		'Assistant is replying',
		'read_file needs approval',
		'Assistant is replying',
		'Assistant replied'
	]);
	expect(said[1].call, 'approval is announced once the call waits').toBe('waiting');
	expect(said[2].call, 'the reply is announced once the call is decided').toBe(decided);
	expect(said[3].body, 'the whole answer had arrived when it replied').toBe(final);
	expect(said[3].streaming, 'the message stopped streaming when it replied').toBe(false);
}

test.describe('agent turn', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/message');
	});

	test('a click on Approve runs the call, then the marker and the answer follow as scroller units', async ({
		page
	}) => {
		const t = agentTurn(page);
		await recordAnnouncements(t);
		await untilApproval(t);
		await pass(page, 2_000);
		await expect(t.call, 'the call still waits').toHaveAttribute('data-status', 'waiting');
		expect(await t.marker.count(), 'no marker before a decision').toBe(0);
		expect(await t.last.count(), 'no answer before a decision').toBe(0);

		await t.approve.click();
		await expect(t.call).toHaveAttribute('data-status', 'running');
		expect(await t.marker.count(), 'no marker while the call runs').toBe(0);
		await expect(t.call).toHaveAttribute('data-status', 'done', step);
		await expect(t.marker).toBeVisible();
		await expectReplied(t, 'running');
		await expect(t.denied).toHaveCount(0);

		const found = await t.assistant.locator('[data-slot="message-body"]').evaluate((body, last) => {
			const answer = [...body.querySelectorAll('*')].find(
				(el) => el.children.length === 0 && el.textContent?.includes(last)
			);
			const parts = [
				body.querySelector('[data-slot="reasoning"]'),
				body.querySelector('[data-slot="tool-call"]'),
				body.querySelector('[data-slot="marker"]'),
				answer
			];
			let previous: Node = body;
			let order = true;
			for (const part of parts) {
				if (!part || !(part.compareDocumentPosition(previous) & Node.DOCUMENT_POSITION_PRECEDING)) {
					order = false;
					break;
				}
				previous = part;
			}
			const unit = answer?.closest('[data-message]');
			return { order, inUnit: Boolean(unit && body.contains(unit)) };
		}, lastSentence);
		expect(found.order, 'reasoning, call, marker, answer, in that order').toBe(true);
		expect(found.inUnit, 'the answer text is in a unit inside the body').toBe(true);

		await expect(t.region.getByRole('article', { name: 'You said', exact: true })).toHaveAttribute(
			'data-message'
		);
		await expect(t.assistant).not.toHaveAttribute('data-message');
		const units = await t.region
			.locator('[data-slot="message-scroller-messages"]')
			.evaluate((messages) =>
				[...messages.querySelectorAll('[data-message]')].map((el) => ({
					slot: el.getAttribute('data-slot'),
					nested: el.parentElement?.closest('[data-message]') != null
				}))
			);
		expect(
			units.filter((u) => u.nested),
			'no unit inside another'
		).toEqual([]);
		for (const part of ['reasoning', 'tool-call', 'marker']) {
			expect(units.filter((u) => u.slot === part).length, `${part} is one unit`).toBe(1);
		}
	});

	test('Deny reached by keyboard and confirmed in the reason field denies the call, and the answer says it went without the file', async ({
		page
	}) => {
		const t = agentTurn(page);
		await recordAnnouncements(t);
		await untilApproval(t);

		for (let i = 0; i < 30; i++) {
			if (await t.deny.evaluate((el) => el === document.activeElement)) break;
			await page.keyboard.press('Tab');
		}
		await expect(t.deny, 'Tab reaches Deny').toBeFocused();
		await page.keyboard.press('Enter');
		await expect(t.field, 'Deny asks for a reason').toBeFocused();
		await page.keyboard.press('Enter');

		await expect(t.call).toHaveAttribute('data-status', 'denied');
		await expect(t.approve).toHaveCount(0);
		await expect(t.marker).toBeVisible();
		await expect(t.denied).toBeVisible(step);
		await expectReplied(t, 'denied');
	});

	test('Reset stops the turn while it thinks or runs the call, and the next run starts over', async ({
		page
	}) => {
		const t = agentTurn(page);
		await t.run.click();
		await expect(t.thinking).toBeVisible();

		await t.reset.click();
		await expect(t.assistant).toHaveCount(0);
		await expect(t.status).toHaveText('');
		await pass(page, 2_000);
		await expect(t.assistant, 'nothing of the reset turn comes back').toHaveCount(0);
		await expect(t.status, 'nor is any of it announced').toHaveText('');

		await t.run.click();
		await expect(t.thinking).toHaveAttribute('aria-expanded', 'true');
		await expect(t.status).toHaveText('Assistant is replying');
		await t.approve.click();
		await expect(t.call).toHaveAttribute('data-status', 'running');
		await t.reset.click();
		await expect(t.assistant).toHaveCount(0);

		// The next run starts within the reset call's run time, so a timer left from it lands there.
		await recordAnnouncements(t);
		await t.run.click();
		await expect(t.call).toHaveAttribute('data-status', 'waiting', step);
		await expect(t.status).toHaveText('read_file needs approval');
		const said = await announcements(page);
		expect(said.map((a) => a.text)).toEqual(['Assistant is replying', 'read_file needs approval']);
		expect(said[1].call, 'the new call waits when approval is announced').toBe('waiting');

		await t.approve.click();
		await expect(t.marker).toBeVisible(step);
		await t.reset.click();
		await expect(t.assistant).toHaveCount(0);
		await recordAnnouncements(t);
		await pass(page, 2_000);
		await expect(t.assistant, 'the reset answer does not come back').toHaveCount(0);
		expect(await announcements(page), 'nor does it announce a reply').toEqual([]);
	});
});
