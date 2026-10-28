import type { ResolvedConfig } from '../config/context.js';
import type { Platform } from './shortcut.js';

/** The platform read from the browser, once a component that shows or binds a shortcut mounts. */
let detected: Platform | undefined = $state();

/**
 * Reads the platform from `navigator.platform`: no feature test says which modifier the system
 * uses for shortcuts. iPadOS reports `MacIntel`. Call it from an effect, so the server render and
 * hydration see no platform.
 */
export function detectPlatform() {
	const platform = /^(Mac|iPhone|iPad|iPod)/.test(navigator.platform) ? 'apple' : 'other';
	if (detected !== platform) detected = platform;
}

/** The platform for the components under this config: its own setting, or the one detected. */
export function platformOf(config: ResolvedConfig): Platform | undefined {
	return config.hotkeys.platform ?? detected;
}
