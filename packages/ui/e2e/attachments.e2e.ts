import { writeFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { running } from './animation.js';
import { countChanges } from './dom.js';
import { example, open } from './gallery.js';
import { center, line, visibleBox, type Point } from './geometry.js';
import { pixels } from './tokens.js';

interface FileSpec {
	name: string;
	type: string;
}

interface Payload {
	files?: FileSpec[];
}

const composer = (page: Page) => example(page, 'Composer');
const toSend = (page: Page) => page.getByRole('list', { name: 'Attachments to send' });
const message = (page: Page) => composer(page).getByRole('textbox', { name: 'Message' });
const zoneOf = (target: Locator) =>
	target.locator('xpath=ancestor-or-self::*[@data-slot="drop-zone"][1]');
const chips = (scope: Locator) => scope.locator('[data-slot="attachment"]');
const chip = (scope: Locator, name: string) =>
	chips(scope).filter({ has: scope.page().getByText(name, { exact: true }) });

const notes = { name: 'notes.txt', type: 'text/plain' };

/**
 * Dispatches a drag event at the target with a DataTransfer that carries the payload, as the
 * browser does during a drag from the desktop.
 */
const drag = (target: Locator, type: string, payload: Payload) =>
	target.evaluate(
		(el, { type, payload }) => {
			const data = new DataTransfer();
			for (const file of payload.files ?? []) {
				data.items.add(new File(['x'], file.name, { type: file.type }));
			}
			el.dispatchEvent(
				new DragEvent(type, { bubbles: true, cancelable: true, composed: true, dataTransfer: data })
			);
		},
		{ type, payload }
	);

test.beforeEach(async ({ page }) => {
	await open(page, '/attachments');
});

test.describe('DropZone', () => {
	test('the overlay covers the zone while files are over it and clears on drop', async ({
		page
	}) => {
		const field = message(page);
		const zone = zoneOf(field);
		const overlay = zone.locator('[data-slot="drop-zone-overlay"]');
		await expect(zone).not.toHaveAttribute('data-dragging');

		await drag(field, 'dragenter', { files: [notes] });
		await expect(zone).toHaveAttribute('data-dragging');
		await expect(overlay).toBeVisible();
		await expect(overlay).toHaveText('Drop files to attach');
		const covers = await overlay.evaluate((el) => {
			const zone = el.closest('[data-slot="drop-zone"]');
			if (!zone) return false;
			const o = el.getBoundingClientRect();
			const z = zone.getBoundingClientRect();
			const style = getComputedStyle(el);
			return (
				Math.abs(o.left - z.left) < 1 &&
				Math.abs(o.top - z.top) < 1 &&
				Math.abs(o.right - z.right) < 1 &&
				Math.abs(o.bottom - z.bottom) < 1 &&
				style.borderTopLeftRadius === getComputedStyle(zone).borderTopLeftRadius
			);
		});
		expect(covers).toBe(true);

		await drag(field, 'drop', { files: [notes] });
		await expect(zone).not.toHaveAttribute('data-dragging');
		await expect(overlay).toBeHidden();
	});

	test('drag events pass through the overlay to the content', async ({ page }) => {
		const field = message(page);
		await drag(field, 'dragenter', { files: [notes] });
		await expect(zoneOf(field)).toHaveAttribute('data-dragging');
		const hit = await field.evaluate((el) => {
			const r = el.getBoundingClientRect();
			return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === el;
		});
		expect(hit).toBe(true);
	});
});

test.describe('DropZone, dragged for real', () => {
	test.skip(
		({ browserName }) => browserName === 'webkit',
		'a drag in WebKit under Playwright carries none of the files its source adds'
	);

	const name = 'meeting-notes.txt';

	/** A drag the browser runs. `to` moves it in steps from where it is; `drop` drops it there. */
	interface Drag {
		to(point: Point): Promise<void>;
		drop(): Promise<void>;
	}

	/** A file dragged in from the desktop, through the Chromium DevTools protocol. */
	async function desktopDrag(page: Page): Promise<Drag> {
		const file = test.info().outputPath(name);
		writeFileSync(file, 'Agenda for Monday');
		const cdp = await page.context().newCDPSession(page);
		const data = { items: [], files: [file], dragOperationsMask: 1 };
		let at: Point | undefined;
		return {
			async to(point) {
				const path = at ? line(at, point, 4) : [point];
				if (!at) await cdp.send('Input.dispatchDragEvent', { type: 'dragEnter', ...point, data });
				for (const p of path) {
					await cdp.send('Input.dispatchDragEvent', { type: 'dragOver', ...p, data });
				}
				at = point;
			},
			async drop() {
				if (!at) throw new Error('the drag has not started');
				await cdp.send('Input.dispatchDragEvent', { type: 'drop', ...at, data });
			}
		};
	}

	/** A file dragged with the mouse from an element added to the page that carries it. */
	async function pageDrag(page: Page): Promise<Drag> {
		const source = await page.evaluate((name) => {
			const el = document.createElement('div');
			el.draggable = true;
			el.textContent = name;
			el.style.cssText = 'position: fixed; left: 8px; bottom: 8px; padding: 8px; z-index: 9999';
			el.addEventListener('dragstart', (event) => {
				event.dataTransfer?.items.add(
					new File(['Agenda for Monday'], name, { type: 'text/plain' })
				);
			});
			document.body.append(el);
			const r = el.getBoundingClientRect();
			return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
		}, name);
		let started = false;
		return {
			async to(point) {
				if (!started) {
					await page.mouse.move(source.x, source.y);
					await page.mouse.down();
					await page.mouse.move(source.x + 12, source.y - 12, { steps: 3 });
					started = true;
				}
				await page.mouse.move(point.x, point.y, { steps: 6 });
			},
			async drop() {
				await page.mouse.up();
			}
		};
	}

	const startDrag = (page: Page, browserName: string) =>
		browserName === 'chromium' ? desktopDrag(page) : pageDrag(page);

	/** A point on the page beside the zone, outside it. */
	async function beside(zone: Locator): Promise<Point> {
		const z = await visibleBox(zone);
		return { x: z.x + z.width / 2, y: z.y > 48 ? z.y - 24 : z.y + z.height + 24 };
	}

	test.beforeEach(async ({ page }) => {
		await composer(page).scrollIntoViewIfNeeded();
	});

	test('the overlay shows while files are over the zone, stays across its children, and clears when they leave', async ({
		page,
		browserName
	}) => {
		const field = message(page);
		const zone = zoneOf(field);
		const overlay = zone.locator('[data-slot="drop-zone-overlay"]');
		const attach = composer(page).getByRole('button', { name: 'Attach files' });
		const cleared = await countChanges(zone, 'data-dragging', null);
		const drag = await startDrag(page, browserName);

		await drag.to(center(await visibleBox(field)));
		await expect(zone).toHaveAttribute('data-dragging');
		await expect(overlay).toHaveText('Drop files to attach');
		await drag.to(center(await visibleBox(attach)));
		await drag.to(center(await visibleBox(field)));
		await expect(zone).toHaveAttribute('data-dragging');
		expect(await cleared(), 'cleared while the drag crossed the children').toBe(0);

		await drag.to(await beside(zone));
		await expect(zone).not.toHaveAttribute('data-dragging');
		await expect(overlay).toBeHidden();
		expect(await cleared()).toBe(1);
	});

	test('files dropped on the zone attach, and the overlay clears', async ({
		page,
		browserName
	}) => {
		const field = message(page);
		const zone = zoneOf(field);
		const drag = await startDrag(page, browserName);
		await drag.to(center(await visibleBox(field)));
		await expect(zone).toHaveAttribute('data-dragging');
		await drag.drop();
		await expect(chip(toSend(page), name)).toBeVisible();
		await expect(zone).not.toHaveAttribute('data-dragging');
		await expect(zone.locator('[data-slot="drop-zone-overlay"]')).toBeHidden();
		await expect(page).toHaveURL(/\/attachments$/);
	});

	test('Escape ends the drag and clears the overlay', async ({ page, browserName }) => {
		test.skip(
			browserName === 'chromium',
			'a drag cancelled through the Chromium DevTools protocol fires no event in the page'
		);
		const field = message(page);
		const zone = zoneOf(field);
		const drag = await startDrag(page, browserName);
		await drag.to(center(await visibleBox(field)));
		await expect(zone).toHaveAttribute('data-dragging');
		await page.keyboard.press('Escape');
		await expect(zone).not.toHaveAttribute('data-dragging');
		await drag.drop();
		await expect(chip(toSend(page), name)).toHaveCount(0);
	});
});

test.describe('FileTrigger', () => {
	// Playwright intercepts file choosers only while the page has a filechooser listener, and turns
	// interception on and off in the browser without waiting for it. Each waitForEvent below would
	// turn it on again just before its pick, and a key press can reach the page first, where
	// Chromium opens a real chooser that the test never sees. This listener keeps it on throughout.
	test.beforeEach(({ page }) => {
		page.on('filechooser', () => {});
	});

	test('the button opens the picker, and picking the same file twice attaches it twice', async ({
		page
	}) => {
		const button = composer(page).getByRole('button', { name: 'Attach files' });
		const file = { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('notes') };

		const [first] = await Promise.all([page.waitForEvent('filechooser'), button.click()]);
		expect(first.isMultiple()).toBe(true);
		await first.setFiles(file);
		await expect(chip(toSend(page), 'notes.txt')).toHaveCount(1);

		await button.focus();
		const [second] = await Promise.all([
			page.waitForEvent('filechooser'),
			page.keyboard.press('Enter')
		]);
		await second.setFiles(file);
		await expect(chip(toSend(page), 'notes.txt')).toHaveCount(2);
	});
});

test.describe('Attachment', () => {
	test('the remove button is named with the file and removes the chip', async ({ page }) => {
		const list = toSend(page);
		await expect(chip(list, 'weekly-traffic.svg')).toBeVisible();
		await list.getByRole('button', { name: 'Remove weekly-traffic.svg' }).click();
		await expect(chip(list, 'weekly-traffic.svg')).toHaveCount(0);
	});

	test('the states show progress, errors as text, and a link for a sent file', async ({ page }) => {
		const states = example(page, 'States');
		await expect(
			chip(states, 'backup.tar.gz').getByRole('progressbar', { name: 'Uploading backup.tar.gz' })
		).toHaveAttribute('aria-valuenow', '42');
		const sweeping = chip(states, 'contacts.csv').getByRole('progressbar', {
			name: 'Uploading contacts.csv'
		});
		await expect(sweeping).toBeVisible();
		await expect(sweeping).not.toHaveAttribute('aria-valuenow');

		await expect(chip(states, 'rack-front.svg').getByText('Larger than 10 MB')).toBeVisible();
		await expect(chip(states, 'build.zip').getByText('Upload failed')).toBeVisible();
		await expect(
			chip(states, 'build.zip').getByRole('button', { name: 'Retry upload of build.zip' })
		).toBeVisible();
		await expect(states.getByRole('link', { name: 'server.log' })).toHaveAttribute(
			'href',
			'#states'
		);

		const sent = page.getByRole('list', { name: 'Messages' });
		await expect(sent.getByRole('link', { name: 'release-notes.md' })).toHaveAttribute(
			'href',
			/^blob:/
		);
		await expect(sent.getByRole('button', { name: /^Remove / })).toHaveCount(0);
	});

	test('a long name ends in an ellipsis with the full name in title, in a chip at most 20rem wide', async ({
		page
	}) => {
		const name = 'infrastructure-capacity-review-for-the-second-half-of-the-year.pdf';
		const item = chip(example(page, 'States'), name);
		const label = item.locator('[data-slot="attachment-name"]');
		await expect(label).toHaveAttribute('title', name);
		expect(await label.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
		expect(await item.evaluate((el) => el.getBoundingClientRect().width)).toBeLessThanOrEqual(320);
		await expect(item.getByText('1.2 MB')).toBeVisible();
		const height = await item.evaluate((el) => el.getBoundingClientRect().height);
		expect(height).toBeCloseTo(await pixels(page, '--palta-control-md'), 0);
	});

	test('the bar of an unset progress sweeps', async ({ page }) => {
		const bar = chip(example(page, 'States'), 'contacts.csv').locator(
			'[data-slot="attachment-progress"]'
		);
		await expect(bar).toHaveAttribute('data-indeterminate');
		expect(await running(bar)).toBeGreaterThan(0);
	});
});

test.describe('reduced motion', () => {
	test.use({ reducedMotion: 'reduce' });

	test('the overlay shows without a fade, and the bar of an unset progress rests', async ({
		page
	}) => {
		const field = message(page);
		await drag(field, 'dragenter', { files: [notes] });
		const overlay = zoneOf(field).locator('[data-slot="drop-zone-overlay"]');
		await expect(overlay).toBeVisible();
		expect(await running(overlay)).toBe(0);
		expect(await overlay.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');

		const bar = chip(example(page, 'States'), 'contacts.csv').locator(
			'[data-slot="attachment-progress"]'
		);
		expect(await running(bar)).toBe(0);
	});
});

test('a tap on the attach button opens the picker', { tag: '@touch' }, async ({ page }) => {
	const button = composer(page).getByRole('button', { name: 'Attach files' });
	await button.scrollIntoViewIfNeeded();
	const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button.tap()]);
	await chooser.setFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('png') });
	await expect(chip(toSend(page), 'photo.png')).toBeVisible();
});
