import './lib/styles/base.css';

export interface MouseOptions {
	to?: { selector: string; x: number; y: number };
	button?: 'down' | 'up';
	right?: boolean;
}

export type TouchOptions =
	| { type: 'start' | 'move'; to: { selector: string; x: number; y: number } }
	| { type: 'end' };

declare module 'vitest/browser' {
	interface BrowserCommands {
		emulateForcedColors: (forced: boolean) => Promise<void>;
		emulateReducedMotion: (reduce: boolean) => Promise<void>;
		emulateTouch: (touch: boolean) => Promise<boolean>;
		holdClipboard: () => Promise<number>;
		mouse: (options: MouseOptions) => Promise<void>;
		releaseClipboard: (hold: number) => Promise<void>;
		serverRender: (name: string, props: Record<string, unknown>) => Promise<string>;
		touch: (options: TouchOptions) => Promise<boolean>;
	}
}
