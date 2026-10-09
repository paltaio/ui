<script lang="ts">
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import EditorExample from './EditorExample.svelte';
	import NestedExample from './NestedExample.svelte';
	import PersistedExample from './PersistedExample.svelte';
	import ShellExample from './ShellExample.svelte';
	import type { PageProps } from './$types.js';

	let { data }: PageProps = $props();
</script>

<ComponentPage name="Resizable" imports={['Resizable']}>
	<Example title="App shell">
		<ShellExample />
	</Example>

	<Example title="Editor and terminal">
		<EditorExample />
	</Example>

	<Example title="Nested">
		<NestedExample />
	</Example>

	<Example title="Persisted size">
		<PersistedExample hostsSize={data.hostsSize} />
	</Example>
</ComponentPage>
