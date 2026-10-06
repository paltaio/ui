<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button, Icon } from '#lib';
	import { iconClose, iconDownload, iconEdit } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
</script>

<ComponentPage name="Button">
	<Example title="Variants">
		<Button>Primary</Button>
		<Button variant="soft">Soft</Button>
		<Button variant="ghost">Ghost</Button>
		<Button variant="danger">Danger</Button>
	</Example>

	<Example title="Sizes">
		<Button size="sm">Small</Button>
		<Button>Medium</Button>
		<Button variant="soft" size="sm">Small</Button>
		<Button variant="soft">Medium</Button>
	</Example>

	<Example title="Icons">
		<Button variant="soft"><Icon icon={iconDownload} />Download</Button>
		<Button variant="soft" aria-label="Edit"><Icon icon={iconEdit} /></Button>
		<Button variant="ghost" aria-label="Close"><Icon icon={iconClose} /></Button>
		<Button variant="ghost" size="sm" aria-label="Close"><Icon icon={iconClose} /></Button>
	</Example>

	<Example title="Disabled and loading">
		<Button disabled>Save</Button>
		<Button variant="soft" disabled>Save</Button>
		<Button loading>Save</Button>
		<Button variant="soft" loading>Save</Button>
	</Example>

	<Example title="Link">
		<Button variant="soft" href={resolve('/tokens')}>Tokens</Button>
		<Button variant="soft" href={resolve('/tokens')} disabled>Tokens</Button>
	</Example>
</ComponentPage>
