/** `horizontal` lays the panels side by side; `vertical` stacks them. */
export type ResizableDirection = 'horizontal' | 'vertical';

/**
 * When a handle shows its grip. `off` renders none, and `always` shows it. `near` shows it while the
 * pointer is within 24px of the line, the handle has keyboard focus, or a drag is on, and all the
 * time where the primary pointer is coarse.
 */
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
