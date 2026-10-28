<!--
Form controls in a focus scope "Fields" whose Escape stays out of text fields, with bindings for
`1`, `mod+enter`, `escape` and `enter` in the document scope.
-->
<script lang="ts">
	import Config from '../config/Config.svelte';
	import Region from './Region.test.svelte';

	let { onFire }: { onFire?: (name: string) => void } = $props();
</script>

<Config hotkeys={{ platform: 'other' }}>
	<Region
		{onFire}
		bindings={[
			{ shortcut: '1' },
			{ shortcut: 'mod+enter' },
			{ shortcut: 'escape' },
			{ shortcut: 'enter' }
		]}
	/>
	<Region
		label="Fields"
		scope={{}}
		{onFire}
		bindings={[{ name: 'fields escape', shortcut: 'escape', options: { inText: false } }]}
	>
		<input aria-label="Name" />
		<label><input type="checkbox" /> Done</label>
		<textarea aria-label="Notes"></textarea>
		<select aria-label="Choice">
			<option>Zero</option>
			<option>1</option>
		</select>
	</Region>
</Config>
