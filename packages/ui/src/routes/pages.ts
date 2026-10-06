import type { RouteId } from '$app/types';

export interface GalleryPage {
	id: RouteId;
	label: string;
}

// Typed by route id, so adding or removing a page route without updating this list fails the check.
const labels: Record<RouteId, string> = {
	'/': 'Index',
	'/button': 'Button',
	'/icons': 'Icons',
	'/spinner': 'Spinner',
	'/tokens': 'Tokens'
};

const isRouteId = (id: string): id is RouteId => Object.hasOwn(labels, id);

export const pages: GalleryPage[] = Object.keys(labels)
	.filter(isRouteId)
	.map((id) => ({ id, label: labels[id] }));
