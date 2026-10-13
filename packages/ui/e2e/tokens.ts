import type { Page } from '@playwright/test';

/** A CSS color, custom properties and all, as RGBA bytes. */
export const rgba = (page: Page, color: string) =>
	page.evaluate((value) => {
		const probe = document.createElement('div');
		probe.style.color = value;
		document.body.append(probe);
		const resolved = getComputedStyle(probe).color;
		probe.remove();
		const context = new OffscreenCanvas(1, 1).getContext('2d');
		if (!context) throw new Error('no 2d context');
		context.fillStyle = resolved;
		context.fillRect(0, 0, 1, 1);
		return [...context.getImageData(0, 0, 1, 1).data];
	}, color);

/**
 * The computed value of a color token, as the browser serializes a color set from it. Throws when
 * the root does not define the token.
 */
export const tokenColor = (page: Page, token: string) =>
	page.evaluate((name) => {
		if (!getComputedStyle(document.documentElement).getPropertyValue(name).trim()) {
			throw new Error(`${name} is not defined`);
		}
		const probe = document.createElement('span');
		probe.style.color = `var(${name})`;
		document.body.append(probe);
		const color = getComputedStyle(probe).color;
		probe.remove();
		return color;
	}, token);

/** A CSS length in pixels: a value such as `20rem`, or a token name such as `--palta-row-h`. */
export const pixels = (page: Page, length: string) =>
	page.evaluate((value) => {
		const probe = document.createElement('div');
		probe.style.blockSize = value.startsWith('--') ? `var(${value})` : value;
		probe.style.position = 'absolute';
		document.body.append(probe);
		const px = probe.getBoundingClientRect().height;
		probe.remove();
		return px;
	}, length);

/** A token duration in milliseconds, such as `--palta-duration-quick`. */
export const tokenDuration = (page: Page, token: string) =>
	page.evaluate((name) => {
		const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
		return value.endsWith('ms') ? parseFloat(value) : parseFloat(value) * 1000;
	}, token);
