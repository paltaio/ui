<script lang="ts">
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import AgentTurn from './AgentTurn.svelte';
	import ChatTurns from './ChatTurns.svelte';
	import Editing from './Editing.svelte';
	import HoverActions from './HoverActions.svelte';
	import StreamingMessage from './StreamingMessage.svelte';
</script>

<ComponentPage name="Message">
	<div class="examples">
		<Example title="Chat turns" align="start">
			<ChatTurns />
		</Example>

		<Example title="Actions on hover" align="start">
			<HoverActions />
		</Example>

		<Example title="Streaming" align="start">
			<StreamingMessage />
		</Example>

		<Example title="Editing" align="start">
			<Editing />
		</Example>

		<Example title="Agent turn" align="start">
			<AgentTurn />
		</Example>
	</div>
</ComponentPage>

<style>
	.examples {
		display: contents;
	}

	.examples :global(.demo) {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-4);
		inline-size: 100%;
		min-inline-size: 0;
	}

	.examples :global(.controls) {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-3);
	}

	.examples :global(.thread) {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-5);
	}

	.examples :global(.transcript) {
		block-size: 28rem;
		border-radius: var(--palta-radius-md);
		background-color: var(--palta-color-surface-base);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	.examples :global(.column) {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-4);
		padding: var(--palta-space-4);
	}

	.examples :global(.turn) {
		--palta-marker-inset: 0;

		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-2);
	}

	.examples :global(.readout) {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-1) var(--palta-space-4);
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.examples :global(.readout > p) {
		margin: 0;
	}

	/*
	 * While editing, the bubble takes its full width for the text field. Its radius is the
	 * controls' radius plus the padding, so the corners around the field and Save share a center.
	 */
	.examples :global(.editor) {
		display: grid;
		gap: var(--palta-space-2);
		inline-size: 100%;
		padding: var(--palta-space-2);
		border-radius: calc(var(--palta-radius-md) + var(--palta-space-2));
	}

	/*
	 * Entering and leaving the editor run as a view transition whose parts are named apart, so each
	 * moves on its own and drops out of the bubble's snapshot. The bubble's group paints only its
	 * surface. The paragraph's box reaches out by the field's inset, so the text sits at the same
	 * offset in both snapshots. During the transition the DOM is already in its new state, so
	 * `.editor` tells opening from closing. The Edit row sits under the box.
	 */
	.examples :global(.edited) {
		view-transition-name: edited-message;
	}

	.examples :global(.edited-text) {
		view-transition-name: edited-message-text;
	}

	.examples :global(.editor-actions) {
		view-transition-name: edited-message-actions;
		display: flex;
		justify-content: flex-end;
		gap: var(--palta-space-2);
	}

	.examples :global(.edit-actions) {
		view-transition-name: edited-message-edit;
	}

	/* The Textarea's padding plus its 1px border, on each axis. */
	.examples :global(.palta-prose.edited-text) {
		--inset-block: calc((var(--palta-control-md) - 1lh) / 2);
		--inset-inline: calc(var(--palta-space-3) + 1px);

		margin: calc(-1 * var(--inset-block)) calc(-1 * var(--inset-inline));
		padding: var(--inset-block) var(--inset-inline);
	}

	:global(::view-transition-group(edited-message)),
	:global(::view-transition-group(edited-message-text)) {
		animation-duration: var(--palta-duration-panel);
		animation-timing-function: var(--palta-ease-standard);
	}

	:global(::view-transition-group(edited-message)) {
		z-index: 1;
	}

	:global(::view-transition-group(edited-message-text)),
	:global(::view-transition-group(edited-message-actions)) {
		z-index: 2;
	}

	:global(::view-transition-image-pair(edited-message)) {
		border-radius: var(--palta-radius-md);
		background-color: var(--palta-color-surface-card);
		box-shadow:
			inset 0 1px 0 var(--palta-color-edge-light),
			0 0 0 1px var(--palta-color-border-subtle);
		animation: edited-message-close var(--palta-duration-panel) var(--palta-ease-standard);
	}

	:global(:root:has(.editor)::view-transition-image-pair(edited-message)) {
		border-radius: calc(var(--palta-radius-md) + var(--palta-space-2));
		animation-name: edited-message-open;
	}

	:global(::view-transition-old(edited-message)),
	:global(::view-transition-new(edited-message)) {
		display: none;
	}

	:global(::view-transition-image-pair(edited-message-text)) {
		overflow: clip;
		overflow-clip-margin: var(--palta-space-1);
	}

	:global(::view-transition-old(edited-message-text)),
	:global(::view-transition-new(edited-message-text)) {
		block-size: 100%;
		object-fit: none;
		object-position: left top;
		animation-duration: var(--palta-duration-fast);
		animation-timing-function: var(--palta-ease-standard);
	}

	:global(:root:has(.editor)::view-transition-old(edited-message-text)),
	:global(:root:has(.editor)::view-transition-new(edited-message-text)) {
		animation-delay: calc(var(--palta-duration-panel) - var(--palta-duration-fast));
	}

	:global(::view-transition-new(edited-message-actions)),
	:global(::view-transition-new(edited-message-edit)) {
		animation: edited-message-row-in var(--palta-duration-fast) var(--palta-ease-enter)
			calc(var(--palta-duration-panel) - var(--palta-duration-fast)) both;
	}

	:global(::view-transition-old(edited-message-actions)) {
		animation: none;
		opacity: 0;
	}

	:global(::view-transition-old(edited-message-edit)) {
		animation: edited-message-row-out calc(var(--palta-duration-fast) / 2)
			var(--palta-ease-standard) both;
	}

	:global(:root:has(.edited)::view-transition-group(root)),
	:global(:root:has(.edited)::view-transition-old(root)),
	:global(:root:has(.edited)::view-transition-new(root)) {
		animation: none;
	}

	@keyframes -global-edited-message-open {
		from {
			border-radius: var(--palta-radius-md);
		}
	}

	@keyframes -global-edited-message-close {
		from {
			border-radius: calc(var(--palta-radius-md) + var(--palta-space-2));
		}
	}

	@keyframes -global-edited-message-row-in {
		from {
			opacity: 0;
			translate: 0 var(--palta-space-1);
		}
	}

	@keyframes -global-edited-message-row-out {
		to {
			opacity: 0;
		}
	}

	/* Forced colors drop the transcript's box-shadow ring, so it takes an outline. */
	@media (forced-colors: active) {
		.examples :global(.transcript) {
			outline: 1px solid CanvasText;
		}
	}
</style>
