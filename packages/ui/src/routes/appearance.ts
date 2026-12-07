import { createContext } from 'svelte';
import type { Appearance } from '@paltaio/ui-tokens/appearance';

export const [getAppearance, setAppearance] = createContext<Required<Appearance>>();
