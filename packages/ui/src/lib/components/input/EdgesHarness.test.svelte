<!--
Every kind of field box, each in a Field whose test id names it, an EditableText while editing and
a Composer. `error` makes every Field invalid; `readonly` makes the Input, the Textarea and the
CodeInput read-only.
-->
<script lang="ts">
	import { Composer } from '../../composer.js';
	import Checkbox from '../checkbox/Checkbox.svelte';
	import CodeInput from '../code-input/CodeInput.svelte';
	import * as Combobox from '../combobox/index.js';
	import DatePicker from '../date-picker/DatePicker.svelte';
	import * as EditableText from '../editable-text/index.js';
	import Field from '../field/Field.svelte';
	import * as RadioGroup from '../radio-group/index.js';
	import * as Select from '../select/index.js';
	import Switch from '../switch/Switch.svelte';
	import TagInput from '../tag-input/TagInput.svelte';
	import Textarea from '../textarea/Textarea.svelte';
	import TimeField from '../time-field/TimeField.svelte';
	import Input from './Input.svelte';

	let { error, readonly = false }: { error?: string; readonly?: boolean } = $props();
</script>

<div
	data-rm=""
	style="display: grid; gap: 16px; inline-size: 360px; padding: 16px; background-color: var(--palta-color-surface-card)"
>
	<Field label="Name" {error} data-testid="input">
		{#snippet child({ props })}
			<Input {...props} value="web-01" {readonly} />
		{/snippet}
	</Field>
	<Field label="Notes" {error} data-testid="textarea">
		{#snippet child({ props })}
			<Textarea {...props} value="Restart after the backup." {readonly} />
		{/snippet}
	</Field>
	<Field label="Window" {error} data-testid="select">
		{#snippet child({ props })}
			<span class="palta-select">
				<select {...props}>
					<option>Sunday 02:00 to 04:00</option>
				</select>
			</span>
		{/snippet}
	</Field>
	<Field label="Region search" {error} data-testid="combobox">
		{#snippet child({ props })}
			<Combobox.Root>
				<Combobox.Input {...props} placeholder="Search regions" />
				<Combobox.Content>
					<Combobox.Item value="ams">Amsterdam</Combobox.Item>
				</Combobox.Content>
			</Combobox.Root>
		{/snippet}
	</Field>
	<Field label="Tags" {error} data-testid="tag-input">
		{#snippet child({ props })}
			<TagInput {...props} value={['nightly']} />
		{/snippet}
	</Field>
	<Field label="Starts at" {error} data-testid="time-field">
		{#snippet child({ props })}
			<TimeField {...props} />
		{/snippet}
	</Field>
	<Field label="Region" {error} data-testid="select-trigger">
		{#snippet child({ props })}
			<Select.Root>
				<Select.Trigger {...props} placeholder="Pick a region" />
				<Select.Content>
					<Select.Item value="ams">Amsterdam</Select.Item>
				</Select.Content>
			</Select.Root>
		{/snippet}
	</Field>
	<Field label="Expires" {error} data-testid="date-picker">
		{#snippet child({ props })}
			<DatePicker {...props} />
		{/snippet}
	</Field>
	<Field label="Pairing code" {error} data-testid="code-input">
		{#snippet child({ props })}
			<CodeInput {...props} value="482913" length={6} group={3} {readonly} />
		{/snippet}
	</Field>
	<Field label="Notify on failure" {error} data-testid="checkbox">
		{#snippet child({ props })}
			<Checkbox {...props} />
		{/snippet}
	</Field>
	<Field label="Effort" {error} data-testid="radio">
		{#snippet child({ props })}
			<RadioGroup.Root {...props}>
				<RadioGroup.Item value="low">Low</RadioGroup.Item>
				<RadioGroup.Item value="high">High</RadioGroup.Item>
			</RadioGroup.Root>
		{/snippet}
	</Field>
	<Field label="Retry failed runs" {error} data-testid="switch">
		{#snippet child({ props })}
			<Switch {...props} />
		{/snippet}
	</Field>
	<div data-testid="editable-text">
		<EditableText.Root value="web-01" editing>
			<EditableText.Field label="Host name" />
		</EditableText.Root>
	</div>
	<div data-testid="composer">
		<Composer.Root>
			<Composer.Input label="Message" />
		</Composer.Root>
	</div>
</div>
