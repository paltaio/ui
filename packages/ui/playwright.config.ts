import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.E2E_PORT ?? 5190);
// Tests tagged @motion count animation frames, which a loaded machine drops. They run on their
// own, one at a time, with E2E_MOTION=1.
const motion = process.env.E2E_MOTION === '1';
const desktop = motion
	? { grep: /@motion/, grepInvert: /@touch/ }
	: { grepInvert: /@touch|@motion/ };

export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.ts',
	reporter: 'list',
	workers: motion ? 1 : undefined,
	use: { baseURL: `http://localhost:${port}` },
	projects: [
		{ name: 'chromium', use: devices['Desktop Chrome'], ...desktop },
		{ name: 'firefox', use: devices['Desktop Firefox'], ...desktop },
		{ name: 'webkit', use: devices['Desktop Safari'], ...desktop },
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
	webServer: {
		command: `bun run icons && bun run --filter @palta/tokens build && vite build && vite preview --port ${port} --strictPort`,
		port,
		timeout: 240_000
	}
});
