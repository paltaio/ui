/** 16, 20, 32 and 40px. */
export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg';

/** `circle` for people, `square` for agents, projects and organizations. */
export type AvatarShape = 'circle' | 'square';

/** `soft` fills the fallback with a neutral tint; `outline` draws an edge around every avatar. */
export type AvatarVariant = 'soft' | 'outline';

/** `none` when there is no `src`. */
export type AvatarStatus = 'loading' | 'loaded' | 'error' | 'none';
