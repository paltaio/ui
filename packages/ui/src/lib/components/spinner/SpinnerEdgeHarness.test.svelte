<!--
A 120px box, `box`, that scrolls its overflow, with a spinner at the inline end of its line whose
turn is paused an eighth of a turn in.
-->
<script lang="ts">
	import Spinner from './Spinner.svelte';
</script>

<div class="box" data-testid="box">
	<Spinner />
</div>

<style>
	.box {
		display: flex;
		justify-content: flex-end;
		inline-size: 120px;
		overflow: auto;
	}

	.box :global(.palta-spinner-icon) {
		animation-play-state: paused;
		animation-delay: calc(var(--palta-duration-slow) * 3 / -8);
	}
</style>
