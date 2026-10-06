import { createContext } from 'svelte';
import tokensJson from '@palta/tokens/tokens.json?raw';
import type { Token } from './tokens/groups.js';

export interface Modifier {
	contexts: string[];
	default: string;
	schemes?: Record<string, string>;
	stylesheets?: true;
}

export interface TokensFile {
	modifiers: Record<string, Modifier>;
	permutations: { input: Record<string, string>; tokens: Record<string, Token> }[];
}

export interface Appearance {
	/** The selected context of every token modifier, keyed by modifier name. */
	contexts: Record<string, string>;
	reducedMotion: boolean;
}

export const tokens: TokensFile = JSON.parse(tokensJson);

export const [getAppearance, setAppearance] = createContext<Appearance>();
