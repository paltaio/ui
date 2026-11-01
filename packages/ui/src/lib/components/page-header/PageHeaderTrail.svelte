<!--
@component
Renders its children with every `Breadcrumb` in them ending at its parent unless it sets `end`.
Adds no element.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { setBreadcrumbEnd } from '../breadcrumb/context.js';

	let { children }: { children: Snippet } = $props();

	setBreadcrumbEnd('parent');
</script>

{@render children()}
