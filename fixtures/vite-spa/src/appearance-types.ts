// Type checks of the published appearance types; svelte-check fails if an expected error is gone.
import { applyAppearance, readAppearance } from '@paltaio/ui-tokens/appearance';

export function typeChecks(root: HTMLElement) {
	const saved = readAppearance('palta-fixture.appearance');
	applyAppearance(root, { ...saved, density: 'compact' }, { fontsHref: { figtree: '/f.css' } });
	// @ts-expect-error `onset` is not a font context
	applyAppearance(root, saved, { fontsHref: { onset: '/onset.css' } });
	// @ts-expect-error `compactt` is not a density context
	applyAppearance(root, { density: 'compactt' }, { fontsHref: '/fonts' });
}
