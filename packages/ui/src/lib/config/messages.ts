/** English text for every built-in string palta components render. */
export const defaultMessages = {
	loading: 'Loading'
} as const satisfies Record<string, string>;

export type Messages = { readonly [K in keyof typeof defaultMessages]: string };
