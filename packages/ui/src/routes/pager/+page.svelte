<script lang="ts">
	import { Pager } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import MoreExample from './MoreExample.svelte';
	import PagesExample from './PagesExample.svelte';

	const noop = () => {};
</script>

<ComponentPage name="Pager" imports={['Pager', 'Table']}>
	<Example title="Pages">
		<PagesExample />
	</Example>

	<Example title="Show more">
		<MoreExample />
	</Example>

	<Example title="States">
		<div class="states">
			<div class="state">
				<p>At the start</p>
				<Pager hasNext onFirst={noop} onNext={noop} aria-label="At the start" />
			</div>
			<div class="state">
				<p>In the middle</p>
				<Pager hasNext hasFirst onFirst={noop} onNext={noop} aria-label="In the middle" />
			</div>
			<div class="state">
				<p>At the end</p>
				<Pager hasNext={false} hasFirst onFirst={noop} onNext={noop} aria-label="At the end" />
			</div>
			<div class="state">
				<p>One page</p>
				<Pager hasNext={false} onFirst={noop} onNext={noop} aria-label="One page" />
			</div>
			<div class="state">
				<p>Loading</p>
				<Pager hasNext loading onFirst={noop} onNext={noop} aria-label="Loading" />
			</div>
			<div class="state">
				<p>Append</p>
				<Pager mode="append" hasNext onNext={noop} aria-label="Append" />
			</div>
			<div class="state">
				<p>Append, loading</p>
				<Pager mode="append" hasNext loading onNext={noop} aria-label="Append, loading" />
			</div>
			<div class="state">
				<p>Append, all loaded</p>
				<Pager mode="append" hasNext={false} onNext={noop} aria-label="Append, all loaded" />
			</div>
		</div>
	</Example>
</ComponentPage>

<style>
	.states {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
		gap: var(--palta-space-5) var(--palta-space-6);
		inline-size: 100%;
	}

	.state {
		display: grid;
		gap: var(--palta-space-2);
		align-content: start;
	}

	p {
		margin: 0;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}
</style>
