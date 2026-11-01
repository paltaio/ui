<!--
A test page, not in the gallery's navigation: a 320px card on the canvas whose one section holds
a block at `z-index: 1` across the card's width, filled with the info color.
-->
<script lang="ts">
	import { Card } from '#lib';
</script>

<div class="stage">
	<div class="column">
		<Card.Root data-testid="card">
			<Card.Section padding="none">
				<div class="block" data-testid="block"></div>
			</Card.Section>
		</Card.Root>
	</div>
</div>

<style>
	.stage {
		padding: 24px;
		background-color: var(--palta-color-surface-canvas);
	}

	.column {
		inline-size: 320px;
	}

	.block {
		position: relative;
		z-index: 1;
		block-size: 48px;
		background-color: var(--palta-color-status-info);
	}
</style>
