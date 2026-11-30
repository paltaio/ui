import { createContext } from 'svelte';

/**
 * What a component's content sits in:
 * - `surface`: a box whose stylesheet sets `--palta-table-surface` to its fill, such as a surface
 *   Card, a Dialog or a Popover;
 * - `box`: a box that sets no table fill, such as a Callout or a ToolCall;
 * - `section`: a flat Card on the page;
 * - `null`: the page.
 */
export type Frame = 'surface' | 'box' | 'section' | null;

const [getFrame, setFrameGetter, hasFrame] = createContext<() => Frame>();

/**
 * Sets the frame of the content inside a component, as a getter the content reads whenever it
 * changes. A box that reads the frame around it calls `findFrame` first. Call it during component
 * initialization.
 */
export function setFrame(get: () => Frame) {
	setFrameGetter(get);
}

/**
 * The getter of the nearest frame; it returns `null` without one. Call it during component
 * initialization.
 */
export function findFrame(): () => Frame {
	return hasFrame() ? getFrame() : () => null;
}

/** Whether content in `frame` sits inside a box, so a box there draws no edge of its own. */
export function inBox(frame: Frame) {
	return frame === 'surface' || frame === 'box';
}
