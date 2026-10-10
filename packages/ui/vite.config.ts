import { defineConfig, type TestProjectInlineConfiguration } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import { sveltekit } from '@sveltejs/kit/vite';
import type { CDPSession, Page } from 'playwright';
import type { BrowserCommand } from 'vitest/node';
import type { MouseOptions } from './src/vitest-setup-client.js';

const emulateReducedMotion: BrowserCommand<[reduce: boolean]> = async ({ page }, reduce) => {
	await page.emulateMedia({ reducedMotion: reduce ? 'reduce' : 'no-preference' });
};

const sessions = new WeakMap<Page, CDPSession>();

/**
 * Emulates a touch screen, whose pointer is coarse and cannot hover, or puts back the real
 * pointer with `false`. Only Chromium can; elsewhere this returns false and changes nothing.
 */
const emulateTouch: BrowserCommand<[touch: boolean]> = async ({ page }, touch) => {
	if (page.context().browser()?.browserType().name() !== 'chromium') return false;
	let session = sessions.get(page);
	if (!session) {
		session = await page.context().newCDPSession(page);
		sessions.set(page, session);
	}
	await session.send('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: 1 });
	// Turning touch off puts back the pointer and hover of the devices Chromium detects, and
	// headless it detects none, so hover: none would last for the rest of the page.
	// The mouse Playwright sets with --blink-settings comes back whenever Chromium resends the
	// page preferences, which a screenshot beyond the viewport does.
	if (!touch) {
		await session.send('Page.captureScreenshot', {
			captureBeyondViewport: true,
			clip: { x: 0, y: 0, width: 1, height: 1, scale: 1 }
		});
	}
	return true;
};

/**
 * Moves the mouse to a point of an element, given as fractions of its box, then presses or
 * releases the button. A drag made of these steps can be checked between moves.
 */
const mouse: BrowserCommand<[options: MouseOptions]> = async ({ page, iframe }, options) => {
	if (options.to) {
		const { selector, x, y } = options.to;
		const box = await iframe.locator(selector).boundingBox();
		if (!box) throw new Error(`${selector} is not visible`);
		await page.mouse.move(box.x + box.width * x, box.y + box.height * y);
	}
	if (options.button === 'down') await page.mouse.down();
	if (options.button === 'up') await page.mouse.up();
};

const browserProject = (
	name: string,
	browsers: ('chromium' | 'firefox' | 'webkit')[],
	include: string[],
	fileParallelism = true
): TestProjectInlineConfiguration => ({
	test: {
		name,
		fileParallelism,
		browser: {
			enabled: true,
			// Headless Chromium hides scrollbars; without the flag they take up space, as on desktop
			// Linux and Windows.
			provider: playwright({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } }),
			instances: browsers.map((browser) => ({ browser, headless: true })),
			commands: { emulateReducedMotion, emulateTouch, mouse }
		},
		include,
		setupFiles: ['src/vitest-setup-client.ts']
	}
});

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			}
		})
	],
	// The workspace links @palta/tokens to its source directory, outside node_modules.
	server: { fs: { allow: ['../tokens/dist'] } },
	test: {
		expect: { requireAssertions: true },
		projects: [
			browserProject('client', ['chromium'], ['src/**/*.svelte.{test,spec}.{js,ts}']),
			// The suites that also run in Firefox and WebKit. Their files run one at a time: the pages
			// of one Firefox take window focus from each other, which blurs the page that lost it and
			// stalls its animations.
			browserProject(
				'engines',
				['firefox', 'webkit'],
				[
					'src/lib/components/alert-dialog/*.svelte.{test,spec}.{js,ts}',
					'src/lib/components/collapsible/*.svelte.{test,spec}.{js,ts}',
					'src/lib/components/combobox/*.svelte.{test,spec}.{js,ts}',
					'src/lib/components/dialog/*.svelte.{test,spec}.{js,ts}',
					'src/lib/components/dropdown-menu/*.svelte.{test,spec}.{js,ts}',
					'src/lib/components/field/*.svelte.{test,spec}.{js,ts}',
					'src/lib/components/input/*.svelte.{test,spec}.{js,ts}',
					'src/lib/components/popover/*.svelte.{test,spec}.{js,ts}',
					'src/lib/components/resizable/*.svelte.{test,spec}.{js,ts}',
					'src/lib/components/scroll-area/*.svelte.{test,spec}.{js,ts}',
					'src/lib/components/select/*.svelte.{test,spec}.{js,ts}',
					'src/lib/components/sidebar/*.svelte.{test,spec}.{js,ts}',
					'src/lib/components/tabs/*.svelte.{test,spec}.{js,ts}',
					'src/lib/components/textarea/*.svelte.{test,spec}.{js,ts}',
					'src/lib/components/tooltip/*.svelte.{test,spec}.{js,ts}',
					'src/lib/overlay/*.svelte.{test,spec}.{js,ts}',
					'src/routes/*.svelte.{test,spec}.{js,ts}',
					'src/routes/resizable/*.svelte.{test,spec}.{js,ts}'
				],
				false
			),
			{
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}', 'scripts/**/*.{test,spec}.ts'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
