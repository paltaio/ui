import { defineConfig, type TestProjectInlineConfiguration } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import { sveltekit } from '@sveltejs/kit/vite';
import { Features } from 'lightningcss';
import type { CDPSession, Page } from 'playwright';
import type { BrowserCommand } from 'vitest/node';
import type { MouseOptions, TouchOptions } from './src/vitest-setup-client.js';

const emulateReducedMotion: BrowserCommand<[reduce: boolean]> = async ({ page }, reduce) => {
	await page.emulateMedia({ reducedMotion: reduce ? 'reduce' : 'no-preference' });
};

const emulateForcedColors: BrowserCommand<[forced: boolean]> = async ({ page }, forced) => {
	await page.emulateMedia({ forcedColors: forced ? 'active' : 'none' });
};

const sessions = new WeakMap<Page, CDPSession>();

const isChromium = (page: Page) => page.context().browser()?.browserType().name() === 'chromium';

async function cdp(page: Page) {
	let session = sessions.get(page);
	if (!session) {
		session = await page.context().newCDPSession(page);
		sessions.set(page, session);
	}
	return session;
}

/**
 * Emulates a touch screen, whose pointer is coarse and cannot hover, or puts back the real
 * pointer with `false`. Only Chromium can; elsewhere this returns false and changes nothing.
 */
const emulateTouch: BrowserCommand<[touch: boolean]> = async ({ page }, touch) => {
	if (!isChromium(page)) return false;
	const session = await cdp(page);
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
 * Puts one finger down on a point of an element, given as fractions of its box, moves it to
 * another, or lifts it. Only Chromium can; elsewhere this returns false and does nothing.
 */
const touch: BrowserCommand<[options: TouchOptions]> = async ({ page, iframe }, options) => {
	if (!isChromium(page)) return false;
	const session = await cdp(page);
	if (options.type === 'end') {
		await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
		return true;
	}
	const { selector, x, y } = options.to;
	const box = await iframe.locator(selector).boundingBox();
	if (!box) throw new Error(`${selector} is not visible`);
	await session.send('Input.dispatchTouchEvent', {
		type: options.type === 'start' ? 'touchStart' : 'touchMove',
		touchPoints: [{ x: box.x + box.width * x, y: box.y + box.height * y }]
	});
	return true;
};

/**
 * Moves the mouse to a point of an element, given as fractions of its box, then presses or
 * releases the left button, or the right one with `right`. A drag made of these steps can be
 * checked between moves.
 */
const mouse: BrowserCommand<[options: MouseOptions]> = async ({ page, iframe }, options) => {
	if (options.to) {
		const { selector, x, y } = options.to;
		const box = await iframe.locator(selector).boundingBox();
		if (!box) throw new Error(`${selector} is not visible`);
		await page.mouse.move(box.x + box.width * x, box.y + box.height * y);
	}
	const button = options.right ? 'right' : 'left';
	if (options.button === 'down') await page.mouse.down({ button });
	if (options.button === 'up') await page.mouse.up({ button });
};

/**
 * Renders a component exported from the package index on the server, and returns the HTML of
 * the body for a test to hydrate.
 */
const serverRender: BrowserCommand<[name: string, props: Record<string, unknown>]> = async (
	{ project },
	name,
	props
) => {
	const { render } = await project.vite.ssrLoadModule('svelte/server');
	const library = await project.vite.ssrLoadModule('/src/lib/index.ts');
	if (!library[name]) throw new Error(`the package index exports no ${name}`);
	return render(library[name], { props }).body;
};

/** Resolves when the session that last asked for the clipboard has released it. */
let clipboardFree = Promise.resolve();
/** The release of each hold not yet released, by the number `holdClipboard` returned for it. */
const clipboardHolds = new Map<number, () => void>();
let lastHold = 0;

/**
 * Waits until no other session holds the clipboard, then holds it and returns the number of the
 * hold for `releaseClipboard`. Test files run side by side in pages of one browser, which share one
 * clipboard, so a copy in one file could otherwise land between the copy and the paste of another.
 * A hold ends by itself after half the test timeout: the page that took it may be gone, and a
 * test still waiting then has time left to paste.
 */
const holdClipboard: BrowserCommand<[]> = async ({ project }) => {
	const free = clipboardFree;
	let release = () => {};
	clipboardFree = new Promise((resolve) => (release = resolve));
	await free;
	const hold = ++lastHold;
	const end = () => {
		clearTimeout(timer);
		clipboardHolds.delete(hold);
		release();
	};
	const timer = setTimeout(end, project.config.testTimeout / 2);
	clipboardHolds.set(hold, end);
	return hold;
};

const releaseClipboard: BrowserCommand<[hold: number]> = (_context, hold) =>
	clipboardHolds.get(hold)?.();

type Browser = 'chromium' | 'firefox' | 'webkit';

const browserProject = (
	name: string,
	browsers: Browser[],
	include: string[],
	{
		fileParallelism = true,
		groupOrder = 0,
		exclude = []
	}: { fileParallelism?: boolean; groupOrder?: number; exclude?: string[] } = {}
): TestProjectInlineConfiguration => ({
	test: {
		name,
		fileParallelism,
		sequence: { groupOrder },
		browser: {
			enabled: true,
			// Headless Chromium hides scrollbars; without the flag they take up space, as on desktop
			// Linux and Windows.
			provider: playwright({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } }),
			instances: browsers.map((browser) => ({ browser, headless: true })),
			commands: {
				emulateForcedColors,
				emulateReducedMotion,
				emulateTouch,
				holdClipboard,
				mouse,
				releaseClipboard,
				serverRender,
				touch
			}
		},
		include,
		exclude,
		setupFiles: ['src/vitest-setup-client.ts']
	}
});

const browserTests = '*.svelte.{test,spec}.{js,ts}';
// Tests that sample animation frames or race real time. A loaded machine drops frames, so they
// run apart from the rest, one file at a time.
const motionTests = '*.motion.svelte.{test,spec}.{js,ts}';

// The suites that also run in Firefox and WebKit.
const engineSuites = [
	'src/lib/components/*',
	'src/lib/focus',
	'src/lib/overlay',
	'src/lib/styles',
	'src/routes/**'
];
const inEngineSuites = (files: string) => engineSuites.map((dir) => `${dir}/${files}`);
const engineTests = [
	...inEngineSuites(browserTests),
	// Hotkey tests of the window and document keydown listeners, which each engine orders itself.
	'src/lib/keys/dispatch.svelte.test.ts'
];

/** A project per browser, each in its own group, so no two motion files ever run at once. */
const motionProjects = (['chromium', 'firefox', 'webkit'] as const).map((browser, index) =>
	browserProject(
		`motion-${browser}`,
		[browser],
		browser === 'chromium' ? [`src/**/${motionTests}`] : inEngineSuites(motionTests),
		{ fileParallelism: false, groupOrder: index + 1 }
	)
);

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			}
		})
	],
	// The workspace links @paltaio/ui-tokens to its source directory, outside node_modules.
	server: { fs: { allow: ['../tokens/dist'] } },
	// The minifier lowers :dir(rtl) to a list of :lang() selectors for its default targets, which
	// matches by language rather than by the dir attribute.
	css: { lightningcss: { exclude: Features.DirSelector } },
	test: {
		expect: { requireAssertions: true },
		// Files per project at once, so the three browsers running side by side share the CPU.
		maxWorkers: '50%',
		projects: [
			browserProject('client', ['chromium'], [`src/**/${browserTests}`], {
				exclude: [`src/**/${motionTests}`]
			}),
			// Files run one at a time: the pages of one Firefox take window focus from each other,
			// which blurs the page that lost it and stalls its animations.
			browserProject('engines', ['firefox', 'webkit'], engineTests, {
				fileParallelism: false,
				exclude: [`src/**/${motionTests}`]
			}),
			...motionProjects,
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
