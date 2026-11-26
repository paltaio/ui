<!--
A skip link first in the root. The inset holds a bar with the trigger, then a `<main>` with a
button inside, or with `main={false}` a plain `<div>`, then a `#details` section. `theme` sets the
theme around it.
-->
<script lang="ts">
	import { iconActivity, iconHome } from '../../icons/index.js';
	import * as Sidebar from './index.js';

	let {
		main = true,
		target,
		detailsTabindex,
		theme
	}: {
		main?: boolean;
		/** The skip link's `target`. */
		target?: string;
		detailsTabindex?: number;
		theme?: string;
	} = $props();
</script>

<input aria-label="Start" />

<div data-rm="" data-theme={theme}>
	<Sidebar.Root breakpoint="0px" data-testid="root" style="block-size: 480px">
		<Sidebar.SkipLink {target} />
		<Sidebar.Panel>
			<Sidebar.Header>
				<Sidebar.Menu>
					<Sidebar.Item>
						<Sidebar.Button href="#home" icon={iconHome}>Home</Sidebar.Button>
					</Sidebar.Item>
				</Sidebar.Menu>
			</Sidebar.Header>
			<Sidebar.Content>
				<Sidebar.Menu>
					<Sidebar.Item>
						<Sidebar.Button href="#activity" icon={iconActivity}>Activity</Sidebar.Button>
					</Sidebar.Item>
				</Sidebar.Menu>
			</Sidebar.Content>
		</Sidebar.Panel>
		<Sidebar.Inset data-testid="inset">
			<Sidebar.Trigger />
			{#if main}
				<main data-testid="main">
					<h1>Runs</h1>
					<button type="button">Retry</button>
				</main>
			{:else}
				<div>
					<p>Runs</p>
					<button type="button">Retry</button>
				</div>
			{/if}
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<section id="details" data-testid="details" tabindex={detailsTabindex}>
				<p>Details</p>
				<button type="button">Cancel run</button>
			</section>
		</Sidebar.Inset>
	</Sidebar.Root>
</div>
