<script lang="ts">
	import * as Resizable from './index.js';

	let {
		last = 'fill',
		middle = false,
		collapsed = false,
		unnamed = false
	}: {
		/** Whether the last panel fills the space left or has a size of its own. */
		last?: 'fill' | 'sized';
		/** Renders a sized panel, with the handle before it, after the first sized panel. */
		middle?: boolean;
		/** Collapses the last panel when it has a size. */
		collapsed?: boolean;
		/** Leaves out the aria-label of the handle before the last panel. */
		unnamed?: boolean;
	} = $props();
</script>

<div data-rm style="inline-size: 401px; block-size: 301px">
	<Resizable.Group data-testid="group">
		<Resizable.Panel unit="px" data-testid="a"><p>Main</p></Resizable.Panel>
		<Resizable.Handle aria-label="Resize b" />
		<Resizable.Panel defaultSize={100} minSize={50} maxSize={200} unit="px" data-testid="b">
			<p>Files</p>
		</Resizable.Panel>
		{#if middle}
			<Resizable.Handle aria-label="Resize m" />
			<Resizable.Panel defaultSize={80} minSize={40} maxSize={160} unit="px" data-testid="m">
				<p>Outline</p>
			</Resizable.Panel>
		{/if}
		{#if unnamed}
			<Resizable.Handle />
		{:else}
			<Resizable.Handle aria-label="Resize c" />
		{/if}
		{#if last === 'sized'}
			<Resizable.Panel
				defaultSize={100}
				minSize={50}
				maxSize={200}
				unit="px"
				collapsible
				{collapsed}
				data-testid="c"
			>
				<p>Details</p>
			</Resizable.Panel>
		{:else}
			<Resizable.Panel unit="px" data-testid="c"><p>Log</p></Resizable.Panel>
		{/if}
	</Resizable.Group>
</div>
