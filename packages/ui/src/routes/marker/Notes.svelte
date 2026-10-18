<script lang="ts">
	import { Marker, Message } from '#lib';
	import {
		iconHistory,
		iconLayers,
		iconRefresh,
		iconStatusDanger,
		iconStatusInfo,
		iconStatusSuccess
	} from '#lib/icons/index.js';
	import { at, utc } from '../message/times.js';
</script>

<div class="column">
	<Marker icon={iconHistory}>Session resumed</Marker>
	<Marker icon={iconLayers}>Context compacted</Marker>
	<Marker icon={iconRefresh}>
		Switched to the larger model at <Message.Time value={at(14, 5)} format={utc} />
	</Marker>
	<Marker icon={iconStatusDanger} tone="danger">Connection lost. Retrying.</Marker>
	<Marker icon={iconStatusSuccess} tone="success">Build finished</Marker>
	<Marker icon={iconStatusInfo} tone="info">
		The earlier turns were summarized to fit the context window. The summary stands in for them from
		here on, and the full turns stay in the session log.
	</Marker>
</div>
