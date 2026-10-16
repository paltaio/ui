import { expect, test, type Page } from '@playwright/test';
import { frames } from './animation.js';
import { countChanges } from './dom.js';
import { open } from './gallery.js';
import {
	endFrame,
	expectStill,
	modes,
	recordPainted,
	settle,
	topIn,
	topInFrame,
	topmostVisible,
	watchScrollWrites,
	withoutScrollAnchoring
} from './message-scroller.js';

/**
 * Work around the transcript from outside the component: a Tooltip and a Popover open on a
 * message, which position themselves in an animation frame after each scroll, an app listener that
 * reads a message's box in the viewport's `scroll` events, and an app listener that positions a
 * fixed marker next to a message there. `appStopsAnchoring` marks the app work that stops scroll
 * anchoring in WebKit, so the tests that need anchoring do not run there.
 */
const cases = [
	{
		name: 'with a Tooltip and a Popover open on a message',
		query: '?overlays',
		overlays: true,
		appStopsAnchoring: false,
		// At the end, enough chunks to carry the host message out of the top of the view.
		chunks: 300
	},
	{
		name: 'with an app scroll listener that reads a box',
		query: '?listener=read',
		overlays: false,
		appStopsAnchoring: false,
		chunks: 150
	},
	{
		name: 'with an app scroll listener that positions a marker',
		query: '?listener=position',
		overlays: false,
		appStopsAnchoring: true,
		chunks: 150
	}
] as const;

const appStopsAnchoring =
	'positioning in a viewport scroll listener stops scroll anchoring in WebKit';

/** The harness page's transcript and controls. */
function harness(page: Page) {
	const root = page.locator('[data-slot="message-scroller"]');
	return {
		root,
		viewport: page.getByRole('region', { name: 'Harness transcript', exact: true }),
		jump: root.locator('[data-slot="message-scroller-jump"]'),
		status: root.locator('[data-slot="message-scroller-status"]'),
		all: root.locator('[data-message]'),
		toggle: page.getByRole('button', { name: /^(Start|Stop) stream$/ }),
		host: page.getByRole('spinbutton', { name: 'Host message' }),
		opened: page.getByRole('checkbox', { name: 'Open overlays' }),
		tooltip: page.getByRole('tooltip'),
		popover: page.getByRole('dialog', { name: 'Message options' })
	};
}

type Harness = ReturnType<typeof harness>;

/**
 * Puts the overlays on message `id` and opens them from page script, so no pointer moves and no
 * scroll runs, when the case has overlays.
 */
async function openOverlays(h: Harness, id: string | number, overlays: boolean) {
	if (!overlays) return;
	await h.host.evaluate((el, id) => {
		const input = el as HTMLInputElement;
		input.value = id;
		input.dispatchEvent(new Event('input', { bubbles: true }));
	}, String(id));
	await h.opened.evaluate((el) => (el as HTMLElement).click());
	await expect(h.tooltip).toBeVisible();
	await expect(h.popover).toBeVisible();
}

/**
 * Fails unless the popover is still open, when the case has overlays. The tooltip closes on the
 * first scroll of the transcript, by its own rule.
 */
async function expectOverlaysOpen(h: Harness, overlays: boolean) {
	if (!overlays) return;
	await expect(h.popover, 'the popover stays open').toBeVisible();
}

/** Starts or stops the stream from page script, so no pointer moves. */
async function stream(h: Harness, on: boolean) {
	await h.toggle.evaluate((el) => (el as HTMLElement).click());
	await expect(h.toggle).toHaveAttribute('aria-pressed', on ? 'true' : 'false');
}

/** Waits until the stream has sent `count` chunks. */
const chunks = (page: Page, count: number) =>
	page.waitForFunction(
		(count) => Number(document.querySelector('[data-testid="chunks"]')?.textContent) >= count,
		count,
		{ timeout: 120_000 }
	);

/** Scrolls the viewport up and back by a pixel in two frames, so its scroll events run. */
const nudge = (h: Harness) =>
	h.viewport.evaluate(async (el) => {
		const frame = () => new Promise(requestAnimationFrame);
		el.scrollTop -= 1;
		await frame();
		el.scrollTop += 1;
		await frame();
	});

for (const kind of cases) {
	for (const mode of modes) {
		test.describe(`${kind.name}, ${mode.name}`, () => {
			test.beforeEach(async ({ page }) => {
				if (!mode.native) await withoutScrollAnchoring(page);
				await open(page, `/harness/message-scroller${kind.query}`);
			});

			test(
				`${kind.chunks} chunks at the end keep the end in view in every frame, and the jump control never shows`,
				{ tag: '@motion' },
				async ({ page, browserName }) => {
					test.skip(
						kind.appStopsAnchoring && mode.native && browserName === 'webkit',
						appStopsAnchoring
					);
					test.setTimeout(60_000);
					const h = harness(page);
					await h.viewport.scrollIntoViewIfNeeded();
					await expect(h.root).toHaveAttribute('data-at-end');
					await openOverlays(h, 599, kind.overlays);
					const shows = await countChanges(h.jump, 'data-state', 'visible');
					const writes = await watchScrollWrites(h.viewport);
					const values = await recordPainted(
						h.viewport,
						endFrame,
						async () => {
							await stream(h, true);
							await chunks(page, kind.chunks);
							await stream(h, false);
						},
						100
					);
					await expectOverlaysOpen(h, kind.overlays);
					expect(values.length).toBeGreaterThan(50);
					expect(
						values.filter((v) => Math.abs(v.fromEnd) >= 1).map((v) => Math.round(v.fromEnd)),
						'frames away from the end'
					).toEqual([]);
					expect(values.filter((v) => v.jump !== 'hidden').length, 'frames with the jump').toBe(0);
					expect(await shows(), 'the jump control shown').toBe(0);
					if (mode.native) {
						expect(await writes(), 'scroll writes').toBe(0);
					} else {
						const perFrame = values.map((v, i) => (i === 0 ? 0 : v.writes - values[i - 1].writes));
						expect(Math.max(...perFrame), 'scroll writes in one frame').toBeLessThanOrEqual(1);
					}
				}
			);

			test(
				'away, 150 chunks move the message in view in no frame',
				{ tag: '@motion' },
				async ({ page }) => {
					test.setTimeout(60_000);
					const h = harness(page);
					await h.viewport.scrollIntoViewIfNeeded();
					const target = h.all.nth(100);
					await target.evaluate((el) => el.scrollIntoView({ block: 'start' }));
					await settle(h.viewport);
					await expect(h.root).not.toHaveAttribute('data-at-end');
					await nudge(h);
					await settle(h.viewport);
					const id = await topmostVisible(h.viewport);
					await openOverlays(h, id, kind.overlays);
					const watched = h.root.locator(`[data-message="${id}"]`);
					const top = await topIn(watched);
					const arrivals = await countChanges(h.root, 'data-at-end', '');
					const values = await recordPainted(
						watched,
						topInFrame,
						async () => {
							await stream(h, true);
							await chunks(page, 150);
							await stream(h, false);
						},
						100
					);
					await expectOverlaysOpen(h, kind.overlays);
					expect(values.length).toBeGreaterThan(50);
					expectStill(values, top);
					expect(await arrivals(), 'back at the end').toBe(0);
				}
			);

			// Without scroll anchoring the very top takes the same path as any other offset.
			const places = mode.native
				? (['half a viewport down', 'the very top'] as const)
				: (['half a viewport down'] as const);
			for (const where of places) {
				test(
					`older messages loaded with the reader ${where} move the message in view in no frame`,
					{ tag: '@motion' },
					async ({ page, browserName }) => {
						// At the very top the component holds the reader itself, with or without anchoring.
						test.skip(
							kind.appStopsAnchoring &&
								mode.native &&
								browserName === 'webkit' &&
								where === 'half a viewport down',
							appStopsAnchoring
						);
						const h = harness(page);
						await h.viewport.scrollIntoViewIfNeeded();
						await h.viewport.evaluate(
							(el, top) => el.scrollTo({ top: top ? 0 : el.clientHeight / 2, behavior: 'instant' }),
							where === 'the very top'
						);
						await frames(page, 2);
						const id = await topmostVisible(h.viewport);
						await openOverlays(h, id, kind.overlays);
						const watched = h.root.locator(`[data-message="${id}"]`);
						const top = await topIn(watched);
						expect(await h.all.count(), 'the load has not landed yet').toBe(200);
						const values = await recordPainted(
							watched,
							topInFrame,
							() => expect(h.status).toHaveText('100 older messages loaded', { timeout: 10_000 }),
							300
						);
						await expectOverlaysOpen(h, kind.overlays);
						expect(await h.all.count()).toBe(300);
						expectStill(values, top);
					}
				);
			}
		});
	}
}
