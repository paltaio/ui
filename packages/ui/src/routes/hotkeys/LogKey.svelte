<!--
@component
The backtick in the document scope: toggles the log.
-->
<script lang="ts">
	import { hotkey } from '#lib';
	import { toggleLog } from './keys.js';

	let { onFire, onToggle }: { onFire: (id: string) => void; onToggle?: () => void } = $props();

	hotkey(toggleLog, () => {
		onToggle?.();
		onFire(toggleLog.id);
	});
</script>
