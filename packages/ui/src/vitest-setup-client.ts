import './lib/styles/base.css';

declare module 'vitest/browser' {
	interface BrowserCommands {
		emulateReducedMotion: (reduce: boolean) => Promise<void>;
	}
}
