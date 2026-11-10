<script lang="ts">
	import { Composer } from '#lib/composer.js';
	import { Config, DropdownMenu, Label, LabelText, Message, type ComposerValue } from '#lib';
	import { iconConsole, iconEntry, iconExternal, iconMembers } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import ChatComposer from './ChatComposer.svelte';
	import CommandsExample from './CommandsExample.svelte';
	import { longValue, readOnly } from './data.js';

	const longFile = 'quarterly-capacity-review-for-every-region-and-every-host.pdf';
	let long = $state(longValue());
	const disabledValue: ComposerValue = {
		version: 1,
		pieces: [
			'The reply is on its way. ',
			{ type: 'label', id: 'd-1', kind: 'file', text: 'notes.txt' }
		]
	};
</script>

<ComponentPage
	name="Composer"
	lines={[
		"import { DropZone, FileTrigger, Label, LabelText, emptyValue } from '@paltaio/ui';",
		"import { Composer } from '@paltaio/ui/composer';"
	]}
>
	<Example title="Composer" align="start">
		<ChatComposer />
	</Example>

	<Example title="Labels">
		<div class="labels">
			<Label text="weekly-traffic.svg" icon={iconEntry} />
			<Label text="backup.tar.gz" icon={iconEntry} status="uploading" progress={0.4} />
			<Label text="contacts.csv" icon={iconEntry} status="uploading" />
			<Label text="build.zip" icon={iconEntry} status="error" />
			<Label text="@ana" icon={iconMembers} />
			<Label text="/summarize" icon={iconConsole} />
			<Label text="the runbook" icon={iconExternal} href="https://example.com/runbook" />
			<Label text={longFile} icon={iconEntry} />
			<Label text="agenda.md" icon={iconEntry}>
				{#snippet actions()}
					<DropdownMenu.Item>Open</DropdownMenu.Item>
					<DropdownMenu.Item>Remove</DropdownMenu.Item>
				{/snippet}
			</Label>
		</div>
	</Example>

	<Example title="Read-only">
		<Message.Root align="end" variant="bubble" label="You said">
			<Message.Body><LabelText value={readOnly} /></Message.Body>
		</Message.Root>
	</Example>

	<Example title="Commands" align="start">
		<CommandsExample />
	</Example>

	<Example title="Long value" align="start">
		<Composer.Root bind:value={long} class="single">
			<Composer.Input label="Message" />
		</Composer.Root>
	</Example>

	<Example title="Disabled" align="start">
		<Composer.Root value={disabledValue} disabled class="single">
			<Composer.Input label="Message" placeholder="Write a message" />
			<Composer.Send />
		</Composer.Root>
	</Example>

	<Example title="Right to left" align="start">
		<Config dir="rtl">
			<div dir="rtl" class="rtl">
				<ChatComposer label="הודעה" placeholder="כתבו הודעה" sentLabel="נשלח" />
			</div>
		</Config>
	</Example>
</ComponentPage>

<style>
	.labels {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-2);
		align-items: baseline;
		max-inline-size: 36rem;
		font-size: var(--palta-text-body);
		line-height: var(--palta-leading-body);
	}

	:global(.palta-composer.single) {
		display: flex;
		align-items: flex-end;
		gap: var(--palta-space-2);
		inline-size: min(100%, 36rem);
	}

	.rtl {
		display: contents;
	}
</style>
