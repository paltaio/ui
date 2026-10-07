<script lang="ts">
	import { iconBack, iconForward } from '../../icons/index.js';
	import type { ButtonVariant } from '../button/context.js';
	import Button from '../button/Button.svelte';
	import ButtonGroup from '../button-group/ButtonGroup.svelte';
	import Separator from './Separator.svelte';

	const variants: ButtonVariant[] = ['soft', 'ghost', 'primary', 'danger'];
</script>

<div data-testid="block">
	<p>Account</p>
	<Separator data-testid="block-separator" />
	<p>Billing</p>
</div>

<div data-testid="column" style:display="flex" style:flex-direction="column">
	<span>Account</span>
	<Separator data-testid="column-separator" />
	<span>Billing</span>
</div>

<div
	data-testid="row"
	style:display="flex"
	style:align-items="center"
	style:gap="var(--palta-space-2)"
	style:block-size="var(--palta-space-12)"
>
	<span>12 files</span>
	<Separator orientation="vertical" data-testid="row-separator" />
	<span>Updated today</span>
</div>

<div
	data-testid="grid"
	style:display="grid"
	style:grid-template-columns="1fr auto 1fr"
	style:block-size="var(--palta-space-12)"
>
	<span>Inbox</span>
	<Separator orientation="vertical" data-testid="grid-separator" />
	<span>Archive</span>
</div>

{#each variants as variant (variant)}
	<ButtonGroup aria-label={`Navigation ${variant}`} {variant}>
		<Button icon={iconBack} aria-label={`Back ${variant}`} />
		<Button icon={iconForward} aria-label={`Forward ${variant}`} />
		<Separator orientation="vertical" decorative={false} />
		<Button>{`Latest ${variant}`}</Button>
	</ButtonGroup>
{/each}
