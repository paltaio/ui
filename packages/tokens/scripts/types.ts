/** A modifier's contexts and default, as listed under `modifiers` in `tokens.json`. */
export interface ModifierInfo {
	contexts: string[];
	default: string;
	/** The color scheme of each context that sets one. */
	schemes?: Record<string, string>;
	/** Each context other than the default has its own stylesheet, `css/fonts/<context>.css`. */
	stylesheets?: true;
}

export type ModifierMap = Record<string, ModifierInfo>;

/** One context for each modifier. */
export type ContextsOf<M extends ModifierMap> = { [K in keyof M]: M[K]['contexts'][number] };

/**
 * A saved appearance: a context for any modifier, and whether to reduce motion. Over a map with
 * unknown modifier names, any record, whose values are checked at run time.
 */
export type AppearanceOf<M extends ModifierMap> = string extends keyof M
	? Readonly<Record<string, unknown>>
	: Partial<ContextsOf<M>> & { reducedMotion?: boolean };

/** The contexts of the modifiers that have stylesheets. */
export type StylesheetContextsOf<M extends ModifierMap> = string extends keyof M
	? string
	: {
			[K in keyof M]: M[K] extends { stylesheets: true } ? M[K]['contexts'][number] : never;
		}[keyof M];

export interface ApplyOptions<M extends ModifierMap> {
	/**
	 * Where the stylesheet of each font context other than the default is: either the URL of a
	 * directory holding `<context>.css`, or a map from context to stylesheet URL.
	 */
	fontsHref: string | Partial<Record<StylesheetContextsOf<M>, string>>;
}

/**
 * Reads the appearance saved as JSON under `storageKey` in `localStorage`. A missing or unknown
 * value, unreadable JSON, or blocked storage gives that modifier's default.
 */
export type ReadAppearance<M extends ModifierMap> = (
	storageKey: string
) => Required<AppearanceOf<M>>;

/**
 * Sets `data-<modifier>` for every modifier on `root`, using the default where `appearance` has
 * no valid context, sets `color-scheme` to the theme's scheme, and sets `data-rm` when
 * `reducedMotion` is true. Links the stylesheet of a font context other than the default once.
 * A theme or accent change turns on the `palta-theme-swap` class for two frames. Returns the
 * appearance it applied.
 */
export type ApplyAppearance<M extends ModifierMap> = (
	root: HTMLElement,
	appearance: AppearanceOf<M>,
	options: ApplyOptions<M>
) => Required<AppearanceOf<M>>;

export interface Measure {
	value: number;
	unit: string;
}

export interface Color {
	colorSpace: 'oklch';
	components: [number, number, number];
	alpha?: number;
}

export interface ShadowLayer {
	color: Color;
	offsetX: Measure;
	offsetY: Measure;
	blur: Measure;
	spread: Measure;
	inset: boolean;
}

/** The resolved value of each token type. */
export interface TokenValues {
	color: Color;
	dimension: Measure;
	duration: Measure;
	cubicBezier: [number, number, number, number];
	fontFamily: string[];
	fontWeight: number;
	number: number;
	shadow: ShadowLayer[];
}

export type TokenEntry = {
	[T in keyof TokenValues]: {
		type: T;
		value: TokenValues[T];
		/** Set on numbers that carry a unit, such as `em` on tracking. */
		unit?: string;
		/** The custom property in `tokens.css` and its value in CSS syntax. */
		css: { name: string; value: string };
	};
}[keyof TokenValues];

export interface PermutationOf<M extends ModifierMap> {
	input: ContextsOf<M>;
	/** Every token, keyed by path. */
	tokens: Record<string, TokenEntry>;
}

/** The contents of `tokens.json`. */
export interface TokensFileOf<M extends ModifierMap> {
	modifiers: M;
	permutations: PermutationOf<M>[];
}
