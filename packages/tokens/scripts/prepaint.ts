import { FONT_MODIFIER } from './fonts.ts';
import type { ModifierInfo } from './resolver.ts';

/**
 * Source of `paltaPrepaint(storageKey, fontsHref)`, a function an app inlines
 * in its HTML head. It applies the appearance saved as JSON under
 * `storageKey` to the root element before first paint, and links
 * `<fontsHref>/<context>.css` when the saved font context is not the default.
 */
export function prepaintSource(modifiers: Record<string, ModifierInfo>): string {
	return `function paltaPrepaint(storageKey, fontsHref) {
	const axes = ${JSON.stringify(modifiers)};
	let saved = null;
	try {
		saved = JSON.parse(localStorage.getItem(storageKey));
	} catch {}
	if (typeof saved !== 'object' || saved === null) saved = {};
	const root = document.documentElement;
	for (const name in axes) {
		const axis = axes[name];
		const value = axis.contexts.includes(saved[name]) ? saved[name] : axis.default;
		root.setAttribute('data-' + name, value);
		if (axis.schemes && axis.schemes[value]) root.style.colorScheme = axis.schemes[value];
		if (name === ${JSON.stringify(FONT_MODIFIER)} && value !== axis.default) {
			const link = document.createElement('link');
			link.rel = 'stylesheet';
			link.href = fontsHref.replace(/[/]+$/, '') + '/' + value + '.css';
			document.head.append(link);
		}
	}
	if (saved.reducedMotion === true) root.setAttribute('data-rm', '');
}
`;
}
