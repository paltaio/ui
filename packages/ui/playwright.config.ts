import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.E2E_PORT ?? 5190);
export const build = 'bun run icons && bun run --filter @paltaio/ui-tokens build && vite build';
// Tests tagged @motion count animation frames or race the first layout, which a loaded machine
// upsets. They run in a pass of their own with E2E_MOTION=1, one at a time in each engine
// (scripts/e2e-motion.ts).
const motion = process.env.E2E_MOTION === '1';
const desktop = motion
	? { grep: /@motion/, grepInvert: /@touch/ }
	: { grepInvert: /@touch|@motion/ };

// Tests of Chromium's animated mouse wheel, in a project of their own: only these launch Chromium
// with smooth scrolling and the GPU benchmarking extension, which sends animated wheel ticks.
const wheel = '**/*.wheel.e2e.ts';

export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.ts',
	testIgnore: wheel,
	reporter: 'list',
	workers: motion ? 1 : undefined,
	use: { baseURL: `http://localhost:${port}` },
	projects: [
		{ name: 'chromium', use: devices['Desktop Chrome'], ...desktop },
		{ name: 'firefox', use: devices['Desktop Firefox'], ...desktop },
		{ name: 'webkit', use: devices['Desktop Safari'], ...desktop },
		{
			name: 'chromium-animated-wheel',
			testMatch: wheel,
			testIgnore: [],
			use: {
				...devices['Desktop Chrome'],
				launchOptions: { args: ['--enable-smooth-scrolling', '--enable-gpu-benchmarking'] }
			},
			...desktop
		},
		{
			name: 'touch',
			use: {
				...devices['Desktop Chrome'],
				viewport: { width: 390, height: 844 },
				deviceScaleFactor: 3,
				isMobile: true,
				hasTouch: true
			},
			...(motion
				? { grep: /^(?=.*@touch)(?=.*@motion)/ }
				: { grep: /@touch/, grepInvert: /@motion/ })
		}
	],
	// With E2E_SERVED=1 the gallery is already built and served on the port, shared by several runs.
	webServer:
		process.env.E2E_SERVED === '1'
			? undefined
			: {
					command: `${build} && vite preview --port ${port} --strictPort`,
					port,
					timeout: 240_000
				}
});
