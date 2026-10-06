<script lang="ts">
	import '#lib/styles/base.css';
	import type { LayoutProps } from './$types.js';

	let { children }: LayoutProps = $props();
</script>

{@render children()}
