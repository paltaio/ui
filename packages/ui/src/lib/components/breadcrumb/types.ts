import type { IconData } from '../../icons/types.js';
import type { BadgeTone } from '../badge/types.js';

/**
 * One step of a `Breadcrumb`. `href` makes it a link, `onSelect` without `href` a button, and
 * neither plain text. The last item is the current one and ignores both.
 */
export type BreadcrumbItem = {
	/** Key in the list. */
	id: string;
	label: string;
	/** Leading icon, decorative. With `status`, it replaces the status icon. */
	icon?: IconData;
} & (
	| {
			status: BadgeTone;
			/** The state in words, such as "Failed". */
			statusLabel: string;
	  }
	| { status?: never; statusLabel?: never }
) &
	({ href: string; onSelect?: never } | { href?: never; onSelect?: () => void });

/**
 * How the trail is drawn. `plain`: text crumbs with slash separators. `well`: the crumbs in a tinted
 * well, the current one filled.
 */
export type BreadcrumbVariant = 'plain' | 'well';

/**
 * What the trail ends with on screen. `parent`: the current item stays in the list and for
 * assistive tech, and is hidden from view, for a trail beside a heading that names the page.
 */
export type BreadcrumbEnd = 'current' | 'parent';
