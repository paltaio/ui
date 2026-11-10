import { createContext } from 'svelte';
import type { Appearance } from '@paltaio/tokens/appearance';

export const [getAppearance, setAppearance] = createContext<Required<Appearance>>();
