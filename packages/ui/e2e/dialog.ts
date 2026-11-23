import { expect, type Locator, type Page } from '@playwright/test';
import { waitForStillPage } from './animation.js';
import type { Box } from './geometry.js';

/** What one frame shows of a dialog. */
export interface Look {
	/** Milliseconds from the first click. */
	t: number;
	/** Whether the dialog is in the page and shown. */
	shown: boolean;
	opacity: number;
	/** The alpha the backdrop is drawn with. */
	backdrop: number;
	box: Box;
	modal: boolean;
	/** Where focus is: on nothing, inside an open dialog, or on the page behind. */
	focus: 'none' | 'dialog' | 'page';
}

export interface Cue {
	/** The button to click, by name: one of the dialog's own when it has one, else one on the page. */
	press: string;
	/** Clicks on the first frame where a value of the shown dialog passes a number; without it, at once. */
	when?: { key: 'opacity' | 'x'; above?: number; below?: number };
}

/**
 * Clicks a button for each cue, in order, and reads the dialog named `name` on every animation
 * frame until it has held still for 10 frames after the last click. The clicks come from page
 * script, on the frame their cue names, which input from Playwright cannot hit. `cuedAt` holds the
 * index of the first frame after each click.
 */
export function film(page: Page, name: string, cues: Cue[]) {
	return page.evaluate(
		({ name, cues }) =>
			new Promise<{ looks: Look[]; cuedAt: number[] }>((resolve, reject) => {
				const find = () =>
					[...document.querySelectorAll('dialog')].find((d) => {
						const id = d.getAttribute('aria-labelledby');
						return !!id && document.getElementById(id)?.textContent?.trim() === name;
					});
				const label = (b: Element) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim();
				const button = (n: string) => {
					const d = find();
					const own = d?.open
						? [...d.querySelectorAll('button')].find(
								(b) => label(b) === n && b.closest('dialog') === d
							)
						: undefined;
					const any = own ?? [...document.querySelectorAll('button')].find((b) => label(b) === n);
					if (!any) throw new Error(`no button named ${n}`);
					return any;
				};
				const alpha = (d: Element) => {
					const style = getComputedStyle(d, '::backdrop');
					const color = style.backgroundColor;
					const slash = color.match(/\/\s*([\d.]+)(%?)\s*\)$/);
					const rgba = color.match(/^rgba\(([^)]+)\)$/);
					let a = 1;
					if (color === 'transparent') a = 0;
					else if (slash) a = parseFloat(slash[1]) / (slash[2] ? 100 : 1);
					else if (rgba) a = parseFloat(rgba[1].split(',')[3]);
					return a * Number(style.opacity);
				};
				const looks: Look[] = [];
				const cuedAt: number[] = [];
				let next = 0;
				let still = 0;
				let start = 0;
				const fire = () => {
					button(cues[next].press).click();
					next++;
					cuedAt.push(looks.length);
				};
				const read = (t: number): Look => {
					const d = find();
					const shown = !!d?.open;
					const r = d?.getBoundingClientRect();
					const active = document.activeElement;
					return {
						t,
						shown,
						opacity: d && shown ? Number(getComputedStyle(d).opacity) : 0,
						backdrop: d && shown ? alpha(d) : 0,
						box:
							r && shown
								? { x: r.x, y: r.y, width: r.width, height: r.height }
								: { x: 0, y: 0, width: 0, height: 0 },
						modal: !!d?.matches(':modal'),
						focus:
							!active || active === document.body || active === document.documentElement
								? 'none'
								: active.closest('dialog[open]')
									? 'dialog'
									: 'page'
					};
				};
				const step = (now: number) => {
					try {
						const look = read(now - start);
						const last = looks.at(-1);
						looks.push(look);
						const when = cues[next]?.when;
						if (when && look.shown) {
							const value = when.key === 'x' ? look.box.x : look.opacity;
							if (when.above !== undefined ? value > when.above : value < (when.below ?? -Infinity))
								fire();
						}
						const same =
							!!last &&
							last.shown === look.shown &&
							Math.abs(last.opacity - look.opacity) < 0.001 &&
							Math.abs(last.backdrop - look.backdrop) < 0.001 &&
							Math.abs(last.box.x - look.box.x) < 0.01 &&
							Math.abs(last.box.y - look.box.y) < 0.01;
						still = next >= cues.length && same ? still + 1 : 0;
						if (still >= 10 || looks.length >= 600) resolve({ looks, cuedAt });
						else requestAnimationFrame(step);
					} catch (error) {
						reject(error);
					}
				};
				start = performance.now();
				if (!cues[0].when) fire();
				requestAnimationFrame(step);
			}),
		{ name, cues }
	);
}

/**
 * Gives an open dialog a duration, and an easing, through the custom properties its `duration`
 * and `easing` props set, so a gallery example moves slowly enough to measure. Then waits for the
 * page to hold still.
 */
export async function retime(dialog: Locator, ms: number, easing?: string) {
	await dialog.evaluate(
		(el, [ms, easing]) => {
			const style = (el as HTMLElement).style;
			style.setProperty('--palta-dialog-duration', `${ms}ms`);
			if (easing) style.setProperty('--palta-dialog-easing', easing);
		},
		[ms, easing] as const
	);
	await waitForStillPage(dialog.page());
}

/** Fails on a value that moves against `direction`, 1 for up and -1 for down, by more than `slack`. */
export function expectHeading(values: number[], direction: 1 | -1, slack: number, what: string) {
	for (let i = 1; i < values.length; i++)
		expect((values[i] - values[i - 1]) * direction, `${what}, frame ${i}`).toBeGreaterThanOrEqual(
			-slack
		);
}
