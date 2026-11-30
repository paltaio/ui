<!-- The status badge of a host. -->
<script lang="ts">
	import { StatusBadge } from '#lib';
	import { statusBadges, type Status } from './hosts.js';

	let { status }: { status: Status } = $props();
</script>

<StatusBadge status={statusBadges[status].tone}>{statusBadges[status].label}</StatusBadge>
