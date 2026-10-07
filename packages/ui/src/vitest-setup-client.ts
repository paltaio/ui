import './lib/styles/base.css';

export interface MouseOptions {
	to?: { selector: string; x: number; y: number };
	button?: 'down' | 'up';
}

declare module 'vitest/browser' {
	interface BrowserCommands {
		emulateReducedMotion: (reduce: boolean) => Promise<void>;
		emulateTouch: (touch: boolean) => Promise<boolean>;
		mouse: (options: MouseOptions) => Promise<void>;
	}
}
