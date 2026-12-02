<script lang="ts">
	import {
		Button,
		Card,
		Checkbox,
		CodeBlock,
		Config,
		CopyButton,
		Field,
		Message,
		Prose
	} from '#lib';
	import { iconEdit, iconRefresh } from '#lib/icons/index.js';
	import { at, utc } from './times.js';

	let rtl = $state(false);
	const dir = $derived(rtl ? 'rtl' : 'ltr');

	const command = 'bun run check';
	const answer = [
		'The type check stops at one route whose import does not resolve.',
		'routes/deploy/+page.ts imports formatSize from lib/units.',
		'formatSize is exported from lib/format.',
		'Change the import and run the check again:',
		command
	].join('\n\n');
</script>

<div class="demo">
	<div class="controls">
		<Field label="Right to left">
			{#snippet child({ props })}
				<Checkbox {...props} bind:checked={rtl} />
			{/snippet}
		</Field>
	</div>
	<Config {dir}>
		<div class="thread" {dir}>
			<Message.Root align="end" variant="bubble" label="You said">
				<Message.Header>
					<Message.Time value={at(14, 3)} format={utc} />
				</Message.Header>
				<Message.Body>
					<Prose>
						<p>
							The release build has been failing the type check since this morning. Could you look
							into it?
						</p>
					</Prose>
				</Message.Body>
				<Message.Actions>
					<Button size="sm" variant="ghost" icon={iconEdit} aria-label="Edit" />
				</Message.Actions>
			</Message.Root>

			<Message.Root>
				<Message.Header>
					<Message.Author>Assistant</Message.Author>
					<Message.Time value={at(14, 5)} format={utc} />
				</Message.Header>
				<Message.Body>
					<Prose>
						<p>The type check stops at one route whose import does not resolve.</p>
						<ul>
							<li>
								<code>routes/deploy/+page.ts</code> imports <code>formatSize</code> from
								<code>lib/units</code>.
							</li>
							<li><code>formatSize</code> is exported from <code>lib/format</code>.</li>
						</ul>
						<p>Change the import and run the check again:</p>
						<CodeBlock code={command} language="sh" />
					</Prose>
				</Message.Body>
				<Message.Actions>
					<CopyButton value={answer} />
					<Button size="sm" variant="ghost" icon={iconRefresh} aria-label="Retry" />
				</Message.Actions>
			</Message.Root>

			<Message.Root align="end" variant="bubble" label="You said">
				<Message.Header>
					<Message.Time value={at(14, 6)} format={utc} />
				</Message.Header>
				<Message.Body>
					<Prose><p>Thanks</p></Prose>
				</Message.Body>
			</Message.Root>

			<Card.Root>
				<Card.Header>
					<Card.Title level={3}>Pinned request</Card.Title>
				</Card.Header>
				<Card.Section>
					<Message.Root align="end" variant="bubble" label="You said">
						<Message.Header>
							<Message.Time value={at(13, 41)} format={utc} />
						</Message.Header>
						<Message.Body>
							<Prose><p>Keep the nightly build on the arm64 runners until Friday.</p></Prose>
						</Message.Body>
					</Message.Root>
				</Card.Section>
			</Card.Root>
		</div>
	</Config>
</div>
