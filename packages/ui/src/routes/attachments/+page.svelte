<script lang="ts">
	import { Attachment, Button, DropZone, FileTrigger, Textarea } from '#lib';
	import { iconAttach, iconSend } from '#lib/icons/index.js';
	import { SvelteMap } from 'svelte/reactivity';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import { fileOf, samples, Uploads, type Upload } from './uploads.svelte.js';

	interface Message {
		id: number;
		text: string;
		files: Upload[];
	}

	const uploads = new Uploads();
	uploads.addReady(fileOf(samples.chart), samples.chart.size);
	uploads.add([fileOf(samples.backup)], samples.backup.size);
	uploads.add([fileOf(samples.export)], samples.export.size, 0.55);
	$effect(() => () => uploads.destroy());

	const sentFile = (id: number, sample: (typeof samples)[keyof typeof samples]): Upload => ({
		id,
		file: fileOf(sample),
		size: sample.size,
		status: 'ready'
	});

	let messages: Message[] = $state.raw([
		{
			id: 1,
			text: 'Logs and graphs from last night, and the notes for the next release.',
			files: [
				sentFile(1, samples.photo),
				sentFile(2, samples.chart),
				sentFile(3, samples.log),
				sentFile(4, samples.notes),
				sentFile(5, samples.report)
			]
		}
	]);
	let draft = $state('');
	let nextId = 100;

	// Object URLs exist only in the browser and have to be revoked, which a $derived cannot do.
	// Sent messages never change, so each file gets one URL, revoked when the page unmounts.
	const links = new SvelteMap<File, string>();
	$effect(() => {
		for (const { file } of messages.flatMap((message) => message.files)) {
			if (!links.has(file)) links.set(file, URL.createObjectURL(file));
		}
	});
	$effect(() => () => {
		for (const url of links.values()) URL.revokeObjectURL(url);
	});

	function send() {
		const text = draft.trim();
		if (uploads.uploading || (!text && !uploads.items.some((item) => item.status === 'ready'))) {
			return;
		}
		messages = [...messages, { id: nextId++, text, files: uploads.take() }];
		draft = '';
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
		event.preventDefault();
		send();
	}

	let avatar = $state<File>();
	let avatarMessage = $state('');

	function setAvatar([file]: File[]) {
		avatar = file;
		avatarMessage = `Picked ${file.name}.`;
	}

	function rejectAvatar(files: File[]) {
		avatarMessage = `${files.map((file) => file.name).join(', ')} is not an image.`;
	}

	const noop = () => {};
	const chartFile = fileOf(samples.chart);
	const photoFile = fileOf(samples.photo);
	const longName = 'infrastructure-capacity-review-for-the-second-half-of-the-year.pdf';
</script>

{#snippet chip(item: Upload, sent = false)}
	<Attachment
		name={item.file.name}
		size={item.size}
		type={item.file.type}
		src={item.file}
		href={sent ? links.get(item.file) : undefined}
		status={item.status}
		progress={item.progress}
		error={item.error}
		onRemove={sent ? undefined : () => uploads.remove(item.id)}
		onRetry={() => uploads.retry(item.id)}
	/>
{/snippet}

<ComponentPage name="Attachments" imports={['Attachment', 'DropZone', 'FileTrigger']}>
	<Example title="Composer" align="start">
		<div class="thread">
			<ul class="messages" aria-label="Messages">
				{#each messages as message (message.id)}
					<li>
						{#if message.text}<p>{message.text}</p>{/if}
						{#if message.files.length > 0}
							<ul class="chips" aria-label="Attachments">
								{#each message.files as item (item.id)}
									<li>{@render chip(item, true)}</li>
								{/each}
							</ul>
						{/if}
					</li>
				{/each}
			</ul>
			<DropZone class="composer" onFiles={uploads.add}>
				<form
					onsubmit={(event) => {
						event.preventDefault();
						send();
					}}
				>
					{#if uploads.items.length > 0}
						<ul class="chips" aria-label="Attachments to send">
							{#each uploads.items as item (item.id)}
								<li>{@render chip(item)}</li>
							{/each}
						</ul>
					{/if}
					<div class="row">
						<FileTrigger onFiles={uploads.add}>
							{#snippet child({ props })}
								<Button {...props} variant="ghost" icon={iconAttach} aria-label="Attach files" />
							{/snippet}
						</FileTrigger>
						<Textarea
							bind:value={draft}
							rows={1}
							maxRows={6}
							placeholder="Write a message"
							aria-label="Message"
							aria-keyshortcuts="Control+Enter Meta+Enter"
							{onkeydown}
						/>
						<Button
							type="submit"
							variant="primary"
							icon={iconSend}
							aria-label="Send message"
							disabled={uploads.uploading}
						/>
					</div>
				</form>
			</DropZone>
		</div>
	</Example>

	<Example title="States">
		<div class="states">
			<Attachment name="weekly-traffic.svg" src={chartFile} size={48_200} />
			<Attachment name="server.log" type="text/plain" size={184_000} href="#states" />
			<Attachment name="release-notes.md" size={6_400} onRemove={noop} />
			<Attachment name="backup.tar.gz" status="uploading" progress={0.42} onRemove={noop} />
			<Attachment name="contacts.csv" status="uploading" onRemove={noop} />
			<Attachment
				name="rack-front.svg"
				src={photoFile}
				status="error"
				error="Larger than 10 MB"
				onRemove={noop}
			/>
			<Attachment name="build.zip" status="error" onRetry={noop} onRemove={noop} />
			<Attachment name={longName} size={1_240_000} onRemove={noop} />
		</div>
	</Example>

	<Example title="One image" align="start">
		<div class="single">
			<DropZone
				class="picker"
				accept="image/*"
				multiple={false}
				onFiles={setAvatar}
				onReject={rejectAvatar}
			>
				{#if avatar}
					<Attachment
						name={avatar.name}
						size={avatar.size}
						src={avatar}
						onRemove={() => {
							avatar = undefined;
							avatarMessage = '';
						}}
					/>
				{/if}
				<p>
					Drop an image here, or
					<FileTrigger
						class="link"
						accept="image/*"
						multiple={false}
						onFiles={setAvatar}
						onReject={rejectAvatar}>choose one</FileTrigger
					>.
				</p>
				<p class="hint" role="status">{avatarMessage}</p>
			</DropZone>
		</div>
	</Example>
</ComponentPage>

<style>
	.thread {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-4);
		inline-size: min(100%, 36rem);
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	p {
		margin: 0;
	}

	.messages {
		display: grid;
		gap: var(--palta-space-3);
	}

	.messages > li {
		display: grid;
		gap: var(--palta-space-2);
		padding: var(--palta-space-3);
		border-radius: var(--palta-radius-md);
		background-color: var(--palta-color-state-hover);
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-2);
		min-inline-size: 0;
	}

	.chips > li {
		display: flex;
		min-inline-size: 0;
		max-inline-size: 100%;
	}

	/*
	 * The overlay covers the padding, so it clears the edges of the chips and the field. The stage
	 * has no padding, so the overlay grows only above and below.
	 */
	.thread :global(.composer) {
		margin-block: calc(-1 * var(--palta-space-2));
		padding: var(--palta-space-2);
		border-radius: var(--palta-radius-lg);
	}

	form {
		display: grid;
		gap: var(--palta-space-2);
	}

	.row {
		display: flex;
		align-items: flex-end;
		gap: var(--palta-space-2);
	}

	.hint {
		min-block-size: var(--palta-leading-small);
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.states {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-2);
		inline-size: 100%;
	}

	.single :global(.picker) {
		display: grid;
		justify-items: start;
		gap: var(--palta-space-2);
		inline-size: min(100%, 24rem);
		padding: var(--palta-space-4);
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-control-fill);
		box-shadow: var(--palta-shadow-raised);
	}

	.single :global(.link) {
		color: var(--palta-color-link);
		text-decoration: underline;
		cursor: pointer;
	}

	/* Forced colors drop the fills and the shadow edge of these panels, so they take an outline. */
	@media (forced-colors: active) {
		.messages > li,
		.single :global(.picker) {
			outline: 1px solid CanvasText;
			outline-offset: -1px;
		}
	}
</style>
