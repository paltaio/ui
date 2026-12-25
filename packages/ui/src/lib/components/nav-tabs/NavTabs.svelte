<!--
@component
A row of links to the pages of one section, in a `<nav>`, drawn as line tabs over a rule. The link
whose `href` equals `current` has `aria-current="page"` and the line. Every link is a stop in the
tab order. The row wraps when it runs out of room. With `variant="bar"` it is a bar for the bottom
of a phone's screen, with equal cells and the current one filled. The app places it. Renders nothing
without items.
-->
<script lang="ts">
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import TabMark from '../tabs/TabMark.svelte';
	import NavTabsCell from './NavTabsCell.svelte';
	import type { NavTabsBarItem, NavTabsItem } from './types.js';
	import '../tabs/tab.css';
	import './nav-tabs.css';

	interface SharedProps extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children'> {
		/** The `href` of the current item. With no item whose `href` equals it, no link is current. */
		current?: string;
		/** The landmark's name. */
		label: string;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	type Props = SharedProps &
		(
			| { variant?: 'line'; items: readonly NavTabsItem[] }
			| {
					variant: 'bar';
					/** Three to five. */
					items: readonly NavTabsBarItem[];
			  }
		);

	let {
		variant = 'line',
		items,
		current,
		label,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const bar = $derived(variant === 'bar');
</script>

{#if items.length > 0}
	<nav
		bind:this={ref}
		{...rest}
		class={[bar ? 'palta-nav-tabs-bar' : 'palta-nav-tabs', className]}
		data-slot="nav-tabs"
		data-variant={bar ? 'bar' : undefined}
		aria-label={label}
	>
		<!-- WebKit drops list semantics from a list without bullets unless it has the role. -->
		<ul
			class={bar ? 'palta-nav-tabs-cells' : 'palta-nav-tabs-list'}
			data-slot="nav-tabs-list"
			role="list"
		>
			{#each items as item (item.href ?? item.label)}
				<li
					class={bar ? 'palta-nav-tabs-cell-item' : 'palta-nav-tabs-item'}
					data-slot="nav-tabs-item"
				>
					{#if bar}
						<NavTabsCell {item} current={item.href === current} />
					{:else}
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
					{/if}
				</li>
			{/each}
		</ul>
	</nav>
{/if}
