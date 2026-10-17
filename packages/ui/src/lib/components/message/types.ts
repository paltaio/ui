/** The side of its column a `Message` sits on. */
export type MessageAlign = 'start' | 'end';

/** `plain` spans the column with no surface; `bubble` sits on a raised surface sized to its content. */
export type MessageVariant = 'plain' | 'bubble';

/** How `Message.Actions` shows: at all times, or with a mouse only while the message is hovered or holds keyboard focus. */
export type MessageReveal = 'always' | 'hover';
