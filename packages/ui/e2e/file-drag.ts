import { writeFileSync } from 'node:fs';
import { test, type Page } from '@playwright/test';
import { line, type Point } from './geometry.js';

/** A drag the browser runs. `to` moves it in steps from where it is; `drop` drops it there. */
interface Drag {
	to(point: Point): Promise<void>;
	drop(): Promise<void>;
}

/** A text file dragged in from the desktop, through the Chromium DevTools protocol. */
async function desktopDrag(page: Page, name: string, text: string): Promise<Drag> {
	const file = test.info().outputPath(name);
	writeFileSync(file, text);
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

/** A text file dragged with the mouse from an element added to the page that carries it. */
async function pageDrag(page: Page, name: string, text: string): Promise<Drag> {
	const source = await page.evaluate(
		({ name, text }) => {
			const el = document.createElement('div');
			el.draggable = true;
			el.textContent = name;
			el.style.cssText = 'position: fixed; left: 8px; bottom: 8px; padding: 8px; z-index: 9999';
			el.addEventListener('dragstart', (event) => {
				event.dataTransfer?.items.add(new File([text], name, { type: 'text/plain' }));
			});
			document.body.append(el);
			const r = el.getBoundingClientRect();
			return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
		},
		{ name, text }
	);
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

/**
 * Starts a drag of a text file: from the desktop in Chromium, from an element on the page in
 * Firefox. A drag in WebKit under Playwright carries none of the files its source adds.
 */
export const startFileDrag = (page: Page, browserName: string, name: string, text: string) =>
	browserName === 'chromium' ? desktopDrag(page, name, text) : pageDrag(page, name, text);
