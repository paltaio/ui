/** `horizontal` lays the panels side by side; `vertical` stacks them. */
export type ResizableDirection = 'horizontal' | 'vertical';

/** When a handle shows its grip: never, always, or while the mouse is within 24px of the line. */
export type ResizableGrip = 'off' | 'always' | 'near';

/** Pixels, or percent of the group. */
export type ResizableUnit = 'px' | '%';

/** What a panel is doing: at rest, animating, or following a drag. */
export type ResizableState =
	| 'expanded'
	| 'collapsed'
	| 'expanding'
	| 'collapsing'
	| 'resizing'
	| 'peeking';
