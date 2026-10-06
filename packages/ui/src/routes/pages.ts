import type { RouteId } from '$app/types';

export interface GalleryPage {
	id: RouteId;
	label: string;
}

export const pages: GalleryPage[] = Object.keys(import.meta.glob('./**/+page.svelte'))
	.map((file) => {
		const id = file.slice(1, -'/+page.svelte'.length) || '/';
		const name = id.slice(id.lastIndexOf('/') + 1) || 'index';
		return { id: id as RouteId, label: name[0].toUpperCase() + name.slice(1) };
	})
	.sort((a, b) => a.id.localeCompare(b.id));
