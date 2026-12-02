<script lang="ts">
	import Config from '../../config/Config.svelte';
	import Button from '../button/Button.svelte';
	import * as Dialog from '../dialog/index.js';
	import * as DropdownMenu from '../dropdown-menu/index.js';
	import Input from '../input/Input.svelte';
	import * as Select from '../select/index.js';
	import * as Tooltip from '../tooltip/index.js';
	import * as Popover from './index.js';
	import type { PopoverAlign, PopoverSide } from './types.js';

	let {
		open = $bindable(false),
		onOpenChange,
		scene = 'filters',
		into = 'stage',
		autofocus = false,
		duration,
		reducedMotion = false,
		text = '12 runs this week.',
		contentStyle,
		button = false,
		inactive,
		entry = 'input',
		actions = 'pair',
		side,
		align,
		footerNote,
		dir,
		room = false
	}: {
		open?: boolean;
		onOpenChange?: (open: boolean) => void;
		/**
		 * `text` holds only text, named by an aria-label; `dialog` puts the filters in a dialog;
		 * `radios` ends on a radio group; `nested` opens a second popover from the content; `entry`
		 * holds one autofocused field that takes text, named "Note"; `footer` holds a field and two
		 * buttons in a footer.
		 */
		scene?: 'filters' | 'text' | 'dialog' | 'radios' | 'nested' | 'entry' | 'footer';
		/** `default` leaves `to` unset, so the content renders into document.body or the dialog. */
		into?: 'stage' | 'default';
		/** Sets autofocus on the Name field. */
		autofocus?: boolean;
		/** Without it motion is reduced. */
		duration?: number;
		/** Reduces motion even when a duration is set. */
		reducedMotion?: boolean;
		/** The text of the `text` scene. */
		text?: string;
		/** The style attribute of the content in the `text` and `footer` scenes. */
		contentStyle?: string;
		/** Renders the trigger and the close button as `Button`s through `child`. */
		button?: boolean;
		/** Makes the `Button` trigger loading or disabled. */
		inactive?: 'loading' | 'disabled';
		/** The autofocused field of the `entry` scene. */
		entry?: 'input' | 'textarea' | 'editable';
		/** The buttons of the `footer` scene: Cancel and Rename, or two too wide for one row at 240px. */
		actions?: 'pair' | 'long';
		/** The content's side in the `text` and `footer` scenes. */
		side?: PopoverSide;
		/** The content's alignment in the `footer` scene. */
		align?: PopoverAlign;
		/** A note the `footer` scene puts in the footer's `start`, with `data-testid="note"`. */
		footerNote?: string;
		dir?: 'ltr' | 'rtl';
		/** Puts a viewport's height of space above and below the stage, to scroll the trigger anywhere. */
		room?: boolean;
	} = $props();

	let status: string | undefined = $state();
	let sort = $state('');

	const to = $derived(into === 'stage' ? '[data-testid="stage"]' : undefined);
</script>

{#snippet note()}
	<span data-testid="note">{footerNote}</span>
{/snippet}

{#snippet popover()}
	<Popover.Root bind:open {onOpenChange}>
		{#if button}
			<Popover.Trigger>
				{#snippet child({ props })}
					<Button {...props} loading={inactive === 'loading'} disabled={inactive === 'disabled'}
						>Filters</Button
					>
				{/snippet}
			</Popover.Trigger>
		{:else}
			<Popover.Trigger>Filters</Popover.Trigger>
		{/if}
		{#if scene === 'text'}
			<Popover.Content
				{side}
				{duration}
				{to}
				style={contentStyle}
				aria-label="Usage"
				data-testid="content"
			>
				<p>{text}</p>
			</Popover.Content>
		{:else if scene === 'radios'}
			<Popover.Content {duration} {to} aria-label="Speed" data-testid="content">
				<Button>Clear</Button>
				{#each ['Slow', 'Normal', 'Fast'] as speed (speed)}
					<label>
						<input type="radio" name="speed" value={speed} checked={speed === 'Normal'} />
						{speed}
					</label>
				{/each}
			</Popover.Content>
		{:else if scene === 'entry'}
			<Popover.Content {duration} {to} aria-label="Note" data-testid="content">
				{#if entry === 'textarea'}
					<!-- svelte-ignore a11y_autofocus -->
					<textarea aria-label="Note" autofocus></textarea>
				{:else if entry === 'editable'}
					<!-- svelte-ignore a11y_autofocus -->
					<div role="textbox" tabindex="0" aria-label="Note" contenteditable="true" autofocus></div>
				{:else}
					<Input aria-label="Note" autofocus />
				{/if}
			</Popover.Content>
		{:else if scene === 'footer'}
			<Popover.Content
				{side}
				{align}
				{duration}
				{to}
				style={contentStyle}
				aria-label="Rename"
				data-testid="content"
			>
				<Input aria-label="Name" />
				<Popover.Footer start={footerNote === undefined ? undefined : note}>
					<Button>{actions === 'long' ? 'Keep the name' : 'Cancel'}</Button>
					<Button variant="primary">{actions === 'long' ? 'Rename the host' : 'Rename'}</Button>
				</Popover.Footer>
			</Popover.Content>
		{:else if scene === 'nested'}
			<Popover.Content {duration} {to} aria-label="Hosts" data-testid="content">
				<Popover.Root>
					<Popover.Trigger>More</Popover.Trigger>
					<Popover.Content {duration} {to} aria-label="More filters" data-testid="inner">
						<p>Only hosts with alerts.</p>
						<Button>Inner</Button>
					</Popover.Content>
				</Popover.Root>
			</Popover.Content>
		{:else}
			<Popover.Content {duration} {to} data-testid="content">
				<Popover.Title>Host filters</Popover.Title>
				<Popover.Description>Narrow the hosts in the list.</Popover.Description>
				<Button>Clear</Button>
				<Input aria-label="Name" autofocus={autofocus || undefined} />
				<Select.Root bind:value={status}>
					<Select.Trigger aria-label="Status" placeholder="Any status" />
					<Select.Content data-testid="select-content">
						<Select.Item value="running">Running</Select.Item>
						<Select.Item value="stopped">Stopped</Select.Item>
					</Select.Content>
				</Select.Root>
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							<Button {...props}>Sort</Button>
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content data-testid="menu-content">
						<DropdownMenu.Item onSelect={() => (sort = 'name')}>By name</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={() => (sort = 'created')}>By date</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
				<Tooltip.Root>
					<Tooltip.Trigger>
						{#snippet child({ props })}
							<Button {...props} variant="ghost">About</Button>
						{/snippet}
					</Tooltip.Trigger>
					<Tooltip.Content data-testid="tooltip">Filters apply to this list only.</Tooltip.Content>
				</Tooltip.Root>
				{#if button}
					<Popover.Close>
						{#snippet child({ props })}
							<Button {...props}>Done</Button>
						{/snippet}
					</Popover.Close>
				{:else}
					<Popover.Close>Done</Popover.Close>
				{/if}
			</Popover.Content>
		{/if}
	</Popover.Root>
{/snippet}

<Config {dir}>
	<input aria-label="Start" />

	<div
		data-testid="stage"
		data-rm={duration === undefined || reducedMotion ? '' : undefined}
		{dir}
		style:padding-block={room ? '100vh' : undefined}
	>
		{#if scene === 'dialog'}
			<Dialog.Root open>
				<Dialog.Content data-testid="dialog">
					<Dialog.Title>Hosts</Dialog.Title>
					<div>{@render popover()}</div>
				</Dialog.Content>
			</Dialog.Root>
		{:else}
			{@render popover()}
		{/if}
		<button type="button" style="color: inherit; background: none">After</button>
	</div>
</Config>

<p data-testid="status">{status ?? ''}</p>
<p data-testid="sort">{sort}</p>
