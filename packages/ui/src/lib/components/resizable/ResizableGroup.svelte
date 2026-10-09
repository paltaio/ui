<!--
@component
Lays out `Resizable.Panel`s in a row or a column, with a `Resizable.Handle` between two of them.
Renders a `<div>` that fills its container; give the container a height.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { ResizableGroupState, setResizableGroup } from './resizable.svelte.js';
	import type { ResizableDirection } from './types.js';
	import './resizable.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Side by side, or stacked. */
		direction?: ResizableDirection;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		direction = 'horizontal',
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const group = new ResizableGroupState({
		get direction() {
			return direction;
		}
	});
	setResizableGroup(group);

	if (DEV) {
		$effect(() => {
			const panels = group.panels;
			if (panels.length > 1 && panels.every((panel) => panel.sized)) {
				console.warn(
					'Resizable.Group: every panel has a defaultSize, so the last one takes the space left; leave one panel without a defaultSize to fill it'
				);
			}
			const percent = panels
				.filter((panel) => panel.unit === '%')
				.reduce((sum, panel) => sum + (panel.defaultSize ?? 0), 0);
			if (percent > 100) {
				console.warn(
					`Resizable.Group: the defaultSize values in percent add up to ${percent}, above 100; the panels shrink to fit the group`
				);
			}
		});
	}

	function attach(node: HTMLElement) {
		group.element = node;
		return () => {
			if (group.element === node) group.element = null;
		};
	}
</script>

<div
	bind:this={ref}
	bind:clientWidth={null, (width) => (group.width = width ?? 0)}
	bind:clientHeight={null, (height) => (group.height = height ?? 0)}
	{...rest}
	{@attach attach}
	class={['palta-resizable-group', className]}
	data-slot="resizable-group"
	data-direction={direction}
>
	{@render children?.()}
</div>
