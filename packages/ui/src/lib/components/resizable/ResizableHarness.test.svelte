<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import * as Resizable from './index.js';
	import type {
		ResizableDirection,
		ResizableGrip,
		ResizableState,
		ResizableUnit
	} from './types.js';

	let {
		size = $bindable(),
		onSizeChange,
		collapsed = $bindable(false),
		onCollapsedChange,
		state = $bindable(),
		onStateChange,
		sheetOpen = $bindable(false),
		onSheetOpenChange,
		direction = 'horizontal',
		dir = 'ltr',
		order = 'end',
		unit = 'px',
		defaultSize = 150,
		minSize = 100,
		maxSize = 250,
		fillMin = 0,
		collapsible = false,
		collapsedSize,
		duration,
		easing,
		reducedMotion = false,
		breakpoint,
		nested = false,
		heavy = false,
		three = false,
		startCollapsed = false,
		iframe = false,
		split = false,
		width = 401,
		grip = 'off',
		header = false,
		theme
	}: {
		size?: number;
		onSizeChange?: (size: number) => void;
		collapsed?: boolean;
		onCollapsedChange?: (collapsed: boolean) => void;
		state?: ResizableState;
		onStateChange?: (state: ResizableState) => void;
		sheetOpen?: boolean;
		onSheetOpenChange?: (open: boolean) => void;
		direction?: ResizableDirection;
		dir?: Direction;
		/** Whether the sized panel comes after the handle or before it. */
		order?: 'start' | 'end';
		unit?: ResizableUnit;
		defaultSize?: number;
		minSize?: number;
		/** `null` leaves the panel without a maximum. */
		maxSize?: number | null;
		/** The minimum of the panel that fills, in pixels. */
		fillMin?: number;
		collapsible?: boolean;
		collapsedSize?: number;
		/** Without it motion is reduced. */
		duration?: number;
		easing?: string;
		/** Reduces motion even when a duration is set. */
		reducedMotion?: boolean;
		/** Below this viewport width the sized panel is a sheet. */
		breakpoint?: string;
		/**
		 * Splits the panel that fills in two, across the group: an editor and a terminal, with a
		 * collapsible terminal.
		 */
		nested?: boolean;
		/** Fills the panels with content that has a large intrinsic size in both directions. */
		heavy?: boolean;
		/** Adds a collapsible panel at the start, in `unit`, with its own handle. */
		three?: boolean;
		startCollapsed?: boolean;
		/** Puts a frame in the panel that fills. */
		iframe?: boolean;
		/** Splits the sized panel in two, across the group, with a handle of its own. */
		split?: boolean;
		/** The width of the group's container, in pixels. */
		width?: number;
		/** Shows the grip on the outer handle. */
		grip?: ResizableGrip;
		/** Starts the sized panel with a header button that expands it. */
		header?: boolean;
		theme?: string;
	} = $props();

	// Unstyled buttons take the engine's system colors, which fail the contrast check in WebKit's
	// dark color scheme.
	const plain = 'color: inherit; background: none';
	const narrow = $derived(new MediaQuery(`(width < ${breakpoint ?? '0px'})`));
	const across = $derived(direction === 'horizontal' ? 'vertical' : 'horizontal');
	const rows = Array.from({ length: 60 }, (_, index) => index + 1);
	const image =
		'data:image/svg+xml,' +
		encodeURIComponent(
			'<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="gray"/></svg>'
		);
</script>

{#snippet bulk()}
	{#if heavy}
		<pre>{rows
				.map((row) => `${row} pulling layer sha256:${'0f'.repeat(40)} from registry.local`)
				.join('\n')}</pre>
		<table>
			<tbody>
				<tr>
					{#each rows.slice(0, 12) as row (row)}
						<td style="white-space: nowrap">web-{row} healthy 0.42 load</td>
					{/each}
				</tr>
			</tbody>
		</table>
		<img alt="" src={image} width="600" height="400" />
		<p>{'unbroken'.repeat(30)}</p>
		<div style="min-inline-size: 500px; min-block-size: 300px">fixed</div>
	{/if}
{/snippet}

{#snippet sized()}
	<Resizable.Panel
		{defaultSize}
		bind:size
		{onSizeChange}
		{minSize}
		maxSize={maxSize ?? undefined}
		{unit}
		{collapsible}
		{collapsedSize}
		bind:collapsed
		{onCollapsedChange}
		bind:state
		{onStateChange}
		{duration}
		{easing}
		sheet={narrow.current}
		bind:sheetOpen
		{onSheetOpenChange}
		label="Details"
		data-testid="panel"
	>
		{#if header}
			<button type="button" style={plain} onclick={() => (collapsed = false)}>Logs</button>
		{/if}
		<p data-testid="details">Health checks pass on web-01 and web-02.</p>
		<button type="button" style={plain}>Open logs</button>
		{#if split}
			<Resizable.Group direction={across}>
				<Resizable.Panel><p>Checks</p></Resizable.Panel>
				<Resizable.Handle aria-label="Resize events" />
				<Resizable.Panel
					defaultSize={120}
					minSize={40}
					maxSize={400}
					unit="px"
					data-testid="events"
				>
					<p>Events</p>
				</Resizable.Panel>
			</Resizable.Group>
		{/if}
		{@render bulk()}
	</Resizable.Panel>
{/snippet}

{#snippet fill()}
	<Resizable.Panel minSize={fillMin} unit="px" data-testid="fill">
		{#if nested}
			<Resizable.Group direction={across} data-testid="inner">
				<Resizable.Panel data-testid="editor">
					<pre>deploy.ts</pre>
					{@render bulk()}
				</Resizable.Panel>
				<Resizable.Handle aria-label="Resize terminal" />
				<Resizable.Panel
					defaultSize={40}
					minSize={20}
					maxSize={80}
					collapsible
					{duration}
					data-testid="terminal"
				>
					<pre>$ tail -f /var/log/deploy.log</pre>
					{@render bulk()}
				</Resizable.Panel>
			</Resizable.Group>
		{:else}
			<p data-testid="log">
				Deploy 4f2a1c started on web-01. The image was pulled, the service restarted, and the health
				check passed after twelve seconds.
			</p>
			<button type="button" style={plain} onclick={() => (sheetOpen = !sheetOpen)}>Details</button>
			{#if iframe}
				<iframe title="Preview" srcdoc="<p>preview</p>" style="inline-size: 100%; block-size: 200px"
				></iframe>
			{/if}
			{@render bulk()}
		{/if}
	</Resizable.Panel>
{/snippet}

<Config {dir}>
	<div
		{dir}
		data-theme={theme}
		data-rm={duration === undefined || reducedMotion ? '' : undefined}
		style:inline-size={`${width}px`}
		style:block-size="301px"
	>
		<Resizable.Group {direction} data-testid="group">
			{#if order === 'start'}
				{@render sized()}
				<Resizable.Handle />
				{@render fill()}
			{:else}
				{#if three}
					<Resizable.Panel
						defaultSize={80}
						minSize={60}
						maxSize={140}
						{unit}
						collapsible
						collapsed={startCollapsed}
						{duration}
						data-testid="start"
					>
						<p>Files</p>
						{@render bulk()}
					</Resizable.Panel>
					<Resizable.Handle aria-label="Resize start" />
				{/if}
				{@render fill()}
				<Resizable.Handle {grip} />
				{@render sized()}
			{/if}
		</Resizable.Group>
	</div>
</Config>

<p data-testid="state" data-panel-state={state}>
	{size ?? 'unset'}
	{collapsed ? 'collapsed' : 'expanded'}
	{sheetOpen ? 'sheet open' : 'sheet closed'}
</p>
