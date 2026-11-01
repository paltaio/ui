<script lang="ts">
	import StatusBadge from '../status-badge/StatusBadge.svelte';
	import Badge from './Badge.svelte';

	const tones = [
		'neutral',
		'success',
		'progress',
		'info',
		'warning',
		'danger',
		'disabled'
	] as const;
	const surfaces = ['base', 'card', 'overlay'] as const;
	const variants = ['soft', 'outline', 'ghost'] as const;
</script>

{#each surfaces as surface (surface)}
	<div style:background-color={`var(--palta-color-surface-${surface})`}>
		{#each variants as variant (variant)}
			{#each tones as tone (tone)}
				<Badge {tone} {variant}>128</Badge>
				<Badge {tone} {variant} href="#target">Open</Badge>
				<StatusBadge status={tone} {variant}>{tone}</StatusBadge>
			{/each}
		{/each}
	</div>
{/each}
