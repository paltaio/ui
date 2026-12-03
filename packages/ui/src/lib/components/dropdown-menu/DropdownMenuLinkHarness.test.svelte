<!--
An open menu with a link item that downloads a file, with every attribute only a link takes, and
the same item disabled.
-->
<script module lang="ts">
	import type { AnchorOnly } from './types.js';

	/** The link-only attributes both items pass. */
	export const anchorOnly = {
		download: 'build.log',
		hreflang: 'en',
		media: 'screen',
		ping: '/files/seen',
		referrerpolicy: 'no-referrer',
		rel: 'nofollow',
		target: '_blank',
		type: 'text/plain'
	} as const satisfies Required<AnchorOnly>;
</script>

<script lang="ts">
	import * as DropdownMenu from './index.js';
</script>

<DropdownMenu.Root open>
	<DropdownMenu.Trigger>Files</DropdownMenu.Trigger>
	<DropdownMenu.Content>
		<DropdownMenu.Item href="/files/build.log" {...anchorOnly}>Download log</DropdownMenu.Item>
		<DropdownMenu.Item href="/files/build.log" {...anchorOnly} disabled
			>Download archive</DropdownMenu.Item
		>
	</DropdownMenu.Content>
</DropdownMenu.Root>
