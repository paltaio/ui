<script lang="ts">
	import { getConfig } from './context.js';

	const config = getConfig();
</script>

<p data-testid="probe" lang={config.locale} dir={config.dir}>{config.messages.loading}</p>
