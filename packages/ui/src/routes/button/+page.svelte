<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button, ButtonGroup, DropdownMenu } from '#lib';
	import {
		iconBack,
		iconClose,
		iconDown,
		iconDownload,
		iconEdit,
		iconForward
	} from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
</script>

<ComponentPage name="Button" imports={['Button', 'ButtonGroup', 'DropdownMenu']}>
	<Example title="Variants">
		<Button variant="primary">Primary</Button>
		<Button variant="soft">Soft</Button>
		<Button variant="ghost">Ghost</Button>
		<Button variant="danger">Danger</Button>
	</Example>

	<Example title="Sizes">
		<Button variant="primary" size="sm">Small</Button>
		<Button variant="primary">Medium</Button>
		<Button variant="soft" size="sm">Small</Button>
		<Button variant="soft">Medium</Button>
	</Example>

	<Example title="With icon">
		<Button variant="soft" icon={iconDownload}>Download</Button>
		<Button variant="primary" icon={iconDownload}>Download</Button>
	</Example>

	<Example title="Icon only">
		<Button variant="ghost" icon={iconEdit} aria-label="Edit" />
		<Button variant="soft" icon={iconEdit} aria-label="Edit" />
		<Button variant="primary" icon={iconEdit} aria-label="Edit" />
		<Button variant="ghost" size="sm" icon={iconClose} aria-label="Close" />
		<Button variant="soft" size="sm" icon={iconClose} aria-label="Close" />
		<Button variant="soft" icon={iconEdit} aria-label="Edit" loading />
		<Button variant="soft" icon={iconEdit} aria-label="Edit" disabled />
	</Example>

	<Example title="Group">
		<ButtonGroup aria-label="History">
			<Button icon={iconBack} aria-label="Back" />
			<Button>Today</Button>
			<Button icon={iconForward} aria-label="Forward" />
		</ButtonGroup>
		<ButtonGroup aria-label="View" size="sm">
			<Button>Day</Button>
			<Button>Week</Button>
			<Button>Month</Button>
		</ButtonGroup>
		<ButtonGroup aria-label="File" variant="ghost">
			<Button icon={iconEdit} aria-label="Edit" />
			<Button icon={iconDownload} aria-label="Download" />
			<Button icon={iconClose} aria-label="Close" />
		</ButtonGroup>
	</Example>

	<Example title="Split button">
		<ButtonGroup aria-label="Deploy" variant="primary">
			<Button>Deploy</Button>
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} icon={iconDown} aria-label="More deploy options" />
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end">
					<DropdownMenu.Item>Deploy to staging</DropdownMenu.Item>
					<DropdownMenu.Item>Deploy a preview</DropdownMenu.Item>
					<DropdownMenu.Separator />
					<DropdownMenu.Item>Roll back</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</ButtonGroup>
		<ButtonGroup aria-label="Export">
			<Button>Export</Button>
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} icon={iconDown} aria-label="More export options" />
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end">
					<DropdownMenu.Item>Export as CSV</DropdownMenu.Item>
					<DropdownMenu.Item>Export as JSON</DropdownMenu.Item>
					<DropdownMenu.Item>Export as PDF</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</ButtonGroup>
	</Example>

	<Example title="Disabled and loading">
		<Button variant="primary" disabled>Save</Button>
		<Button variant="soft" disabled>Save</Button>
		<Button variant="primary" loading>Save</Button>
		<Button variant="soft" loading>Save</Button>
	</Example>

	<Example title="Link">
		<Button variant="soft" href={resolve('/tokens')}>Tokens</Button>
		<Button variant="soft" href={resolve('/tokens')} disabled>Tokens</Button>
	</Example>
</ComponentPage>
