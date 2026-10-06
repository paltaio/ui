<script lang="ts">
	import type { ClassValue, SVGAttributes } from 'svelte/elements';
	import type { IconData } from '../../icons/types.js';
	import './icon.css';

	interface Props extends Omit<
		SVGAttributes<SVGSVGElement>,
		'class' | 'aria-label' | 'aria-labelledby' | 'aria-hidden' | 'role'
	> {
		icon: IconData;
		/** Accessible name. Without one the icon is decorative and hidden from assistive technology. */
		label?: string;
		class?: ClassValue;
	}

	let { icon, label, class: className, ...rest }: Props = $props();
</script>

<svg
	{...rest}
	class={['palta-icon', className]}
	viewBox={icon.viewBox}
	data-slot="icon"
	role={label ? 'img' : undefined}
	aria-label={label || undefined}
	aria-hidden={label ? undefined : 'true'}
>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- IconData.body is trusted SVG markup -->
	{@html icon.body}
</svg>
