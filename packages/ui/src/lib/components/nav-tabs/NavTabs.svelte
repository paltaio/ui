<!--
@component
A row of links to the pages of one section, in a `<nav>`, drawn as line tabs over a rule. The link
whose `href` equals `current` has `aria-current="page"` and the line. Every link is a stop in the
tab order. The row wraps when it runs out of room. Renders nothing without items.
-->
<script lang="ts">
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import TabMark from '../tabs/TabMark.svelte';
	import type { NavTabsItem } from './types.js';
	import '../tabs/tab.css';
	import './nav-tabs.css';

	interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children'> {
		items: readonly NavTabsItem[];
		/** The `href` of the current item. With no item whose `href` equals it, no link is current. */
		current?: string;
		/** The landmark's name. */
		label: string;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let { items, current, label, class: className, ref = $bindable(null), ...rest }: Props = $props();
</script>

{#if items.length > 0}
	<nav
		bind:this={ref}
		{...rest}
		class={['palta-nav-tabs', className]}
		data-slot="nav-tabs"
		aria-label={label}
	>
		<!-- WebKit drops list semantics from a list without bullets unless it has the role. -->
		<ul class="palta-nav-tabs-list" data-slot="nav-tabs-list" role="list">
			{#each items as item (item.href)}
				<li class="palta-nav-tabs-item" data-slot="nav-tabs-item">
					<a
						class="palta-tab palta-line-tab palta-nav-tabs-link"
						data-slot="nav-tabs-link"
						href={item.href}
						aria-current={item.href === current ? 'page' : undefined}
					>
						<span class="palta-nav-tabs-label" data-slot="nav-tabs-label">{item.label}</span
						><TabMark
							count={item.count}
							max={item.max}
							dot={item.dot}
							label={item.markLabel}
							prefix="nav-tabs"
						/>
					</a>
				</li>
			{/each}
		</ul>
	</nav>
{/if}
