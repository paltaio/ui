<!--
@component
The part of the panel that scrolls, between `Sidebar.Header` and `Sidebar.Footer`, through a
`ScrollArea` that fades its edges. Holds `Sidebar.Group`s and `Sidebar.Menu`s. Up, Down, Home and
End move through every row and every collapsible group's label in it, across menus and groups.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import ScrollArea from '../scroll-area/ScrollArea.svelte';
	import { getSidebarRoot, SidebarContentKeys, setSidebarContent } from './sidebar.svelte.js';
	import './sidebar.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const keys = new SidebarContentKeys(getSidebarRoot('Sidebar.Content'));
	setSidebarContent(keys);
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-sidebar-content', className]}
	data-slot="sidebar-content"
>
	<!-- The rows scroll into view as they take focus, so the scroller is no tab stop of its own. -->
	<ScrollArea fade focusable={false} class="palta-sidebar-scroll">
		<div class="palta-sidebar-content-body" {@attach keys.attach}>
			{@render children?.()}
		</div>
	</ScrollArea>
</div>
