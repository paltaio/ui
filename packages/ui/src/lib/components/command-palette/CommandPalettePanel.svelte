<!--
@component
What the open palette shows, mounted each time it opens: the field row, the crumbs while a page is
open, the list, the status region and the footer. Holds the loaded groups, the highlight and the
announcements of the current page.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import { getAbortSignal, untrack, type Snippet } from 'svelte';
	import { on } from 'svelte/events';
	import { getConfig } from '../../config/context.js';
	import { formatCount } from '../../format/count.js';
	import { iconBack, iconClose, iconSearch } from '../../icons/index.js';
	import { isComposing } from '../../keys/composition.js';
	import { platformOf } from '../../keys/platform.svelte.js';
	import { matchesShortcut, resolveShortcut, type HotkeyDefinition } from '../../keys/shortcut.js';
	import { ListCore, ListStatus } from '../../overlay/list-core.svelte.js';
	import Breadcrumb from '../breadcrumb/Breadcrumb.svelte';
	import type { BreadcrumbItem } from '../breadcrumb/types.js';
	import Button from '../button/Button.svelte';
	import Icon from '../icon/Icon.svelte';
	import CommandPaletteFooter from './CommandPaletteFooter.svelte';
	import CommandPaletteKeys from './CommandPaletteKeys.svelte';
	import CommandPaletteOption from './CommandPaletteOption.svelte';
	import { CommandLoad, getCommandPalette } from './command-palette.svelte.js';
	import type { CommandPage, CommandRowSnippet } from './types.js';
	import { buildView, type PaletteRow } from './view.js';

	let {
		dialog,
		height,
		row: rowContent,
		empty,
		footer
	}: {
		dialog: HTMLDialogElement | null;
		height: 'fixed' | 'fit';
		row?: CommandRowSnippet;
		empty?: Snippet<[string]>;
		footer?: Snippet;
	} = $props();

	const palette = getCommandPalette('CommandPalette.Content');
	const config = getConfig();
	const messages = $derived(config.messages);

	let input: HTMLInputElement | null = $state(null);
	let listbox: HTMLElement | null = $state(null);

	const page = $derived(palette.page);
	const query = $derived(palette.query);
	const depth = $derived(palette.depth);
	/**
	 * The current page as the palette knows it: its depth and id. A new page object with the same key
	 * updates the rows in place and keeps the highlight, the loaded groups and the expanded groups.
	 */
	const pageKey = $derived(`${depth}:${page.id}`);

	/** The answers of the current page's `load`. */
	const load = new CommandLoad();
	/** The groups whose "more" row was chosen, for the page and query they were chosen at. */
	let expanded: { page: string | null; query: string; keys: readonly string[] } = $state.raw({
		page: null,
		query: '',
		keys: []
	});
	/** How the current page came: `push`, `pop`, or neither since the palette opened. */
	let direction: 'push' | 'pop' | undefined = $state();
	/** Set by a push or a pop, until the next `input` event of the field. */
	let navigated = $state(false);

	// A warning is given once, not on every keystroke that builds the rows again.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- development warnings, never rendered
	const warned = new Set<string>();
	function warn(message: string) {
		if (!DEV || warned.has(message)) return;
		warned.add(message);
		console.warn(message);
	}

	const expandedKeys = $derived(
		expanded.page === pageKey && expanded.query === query ? expanded.keys : []
	);
	const view = $derived(
		buildView({
			page,
			query,
			loaded: load.loaded,
			expanded: expandedKeys,
			base: palette.id,
			warn
		})
	);
	const shown = $derived(view.rows.size > 0);

	/** The options the keys reach, enabled, in DOM order. */
	const options = () =>
		listbox
			? [...listbox.querySelectorAll<HTMLElement>('[role="option"]:not([data-disabled])')]
			: [];

	/** The DOM id of the option the highlight goes to at the next sync, while it follows the start. */
	let target: string | null = null;
	const list = new ListCore({
		options,
		selected: () => {
			const node = target ? document.getElementById(target) : null;
			return node && listbox?.contains(node) ? node : undefined;
		},
		active: () => palette.open,
		enabled: (option) => !option.hasAttribute('data-disabled'),
		choose: (option, event) => {
			const row = view.rows.get(option.id);
			if (row) activate(row, event);
		}
	});
	const highlighted = $derived(
		list.highlighted ? (view.rows.get(list.highlighted.id) ?? null) : null
	);

	/** Set by a push or a pop, which choose the highlight's start themselves. */
	let planned = false;
	/** Set by a pop, so the restored query has the caret at its end. */
	let caretToEnd = false;
	let lastQuery: string | null = null;
	let lastPage: string | null = null;

	// Once the rows are in the DOM: a new query or page starts the highlight on the first row, and
	// the highlight follows its start to the rows now shown. A pop puts the caret at the end of the
	// query it restores.
	$effect(() => {
		void view;
		const node = listbox;
		const q = query;
		const p = pageKey;
		untrack(() => {
			if (q !== lastQuery || p !== lastPage) {
				if (!planned) {
					target = null;
					list.start('typed');
				}
				planned = false;
				lastQuery = q;
				lastPage = p;
			}
			if (!node) return;
			list.sync();
			if (caretToEnd && input) {
				caretToEnd = false;
				input.setSelectionRange(input.value.length, input.value.length);
			}
		});
	});

	// Each call aborts the one before, and closing aborts the last.
	// A new page object with the same key calls nothing; its `load` serves the next call.
	$effect(() => {
		const key = pageKey;
		const q = query;
		const signal = getAbortSignal();
		untrack(() => load.call(key, page, q, signal));
	});

	const status = new ListStatus(() => input !== null && document.activeElement === input);

	const noResults = $derived(messages.commandNoResults.replace('{query}', () => query));
	const showEmpty = $derived(view.searching && view.results === 0 && !load.busy);

	function countText(count: number) {
		const one = new Intl.PluralRules(config.locale).select(count) === 'one';
		const text = one ? messages.commandResultsOne : messages.commandResults;
		return text.replace('{count}', () => formatCount(count, config.locale));
	}

	// One message at a time: a page's name at once after a push or a pop, until the field's next
	// input; otherwise, once typing pauses, "Loading", the empty line or the count of results.
	$effect(() => {
		if (navigated) return status.say(page.label, 0);
		const { searching, results } = view;
		if (load.busy) return status.say(messages.loading);
		if (!searching) return status.say(null);
		return status.say(results === 0 ? noResults : countText(results));
	});

	// Each open selects the text, also an open during the exit, so typing replaces the kept query:
	// at once when the field has focus, else as it takes focus. The dialog element arrives once it
	// is shown and has focused the field; WebKit puts the caret at the start of a field focused
	// from script after its focus event, so the selection is made again then.
	let selectOnFocus = true;
	$effect(() => {
		const node = input;
		void dialog;
		if (!palette.open || !node) return;
		untrack(() => {
			if (document.activeElement !== node) {
				selectOnFocus = true;
				return;
			}
			selectOnFocus = false;
			node.select();
		});
	});

	function focused() {
		if (!selectOnFocus) return;
		selectOnFocus = false;
		input?.select();
	}

	function typed(value: string) {
		navigated = false;
		palette.setQuery(value);
	}

	function push(next: CommandPage, opener: string | null) {
		planned = true;
		target = null;
		list.start('typed');
		direction = 'push';
		navigated = true;
		palette.push(next, opener);
	}

	/** Pops to the page at `to`, 0 for the root, with the highlight on the row that opened the next. */
	function popTo(to: number) {
		planned = true;
		target = palette.pop(to);
		list.start('first');
		caretToEnd = true;
		direction = 'pop';
		navigated = true;
	}

	function expand(row: PaletteRow) {
		expanded = { page: pageKey, query, keys: [...expandedKeys, row.section.key] };
		target = row.next;
		list.start('first');
	}

	/** What Enter does on the row: shows the rest of its group, opens its page, or runs it. */
	function activate(row: PaletteRow, event: KeyboardEvent | MouseEvent) {
		const item = row.item;
		if (!item) expand(row);
		else if (item.page) push(item.page, row.id);
		else palette.run(item, event);
	}

	const platform = $derived(platformOf(config) ?? 'other');
	const modEnter = $derived(resolveShortcut('mod+enter', config.hotkeys, platform).keys);

	/** Highlights the first enabled row of the next or the previous group, staying at the ends. */
	function jumpGroup(step: 1 | -1) {
		const all = options();
		const current = list.highlighted;
		const index = current ? all.indexOf(current) : -1;
		if (!current || index === -1) {
			if (all[0]) list.highlight(all[0]);
			return;
		}
		const groupOf = (option: HTMLElement) => option.closest('[role="group"]');
		const own = groupOf(current);
		let found: HTMLElement | undefined;
		if (step === 1) {
			found = all.slice(index + 1).find((option) => groupOf(option) !== own);
		} else {
			const before = all.slice(0, index).findLast((option) => groupOf(option) !== own);
			if (before) found = all.find((option) => groupOf(option) === groupOf(before));
		}
		if (found) list.highlight(found);
	}

	function keydown(event: KeyboardEvent) {
		if (event.defaultPrevented || isComposing(event)) return;
		const { key } = event;
		if (matchesShortcut(event, modEnter)) {
			event.preventDefault();
			if (!event.repeat && view.fallback) activate(view.fallback, event);
			return;
		}
		if (key === 'Enter') {
			// A held Enter acts once: it never acts on the page or the rows its first keydown showed.
			if (event.repeat) event.preventDefault();
			else list.keydown(event);
			return;
		}
		if (
			(key === 'ArrowDown' || key === 'ArrowUp') &&
			event.altKey &&
			!event.ctrlKey &&
			!event.metaKey &&
			!event.shiftKey
		) {
			event.preventDefault();
			jumpGroup(key === 'ArrowDown' ? 1 : -1);
			return;
		}
		const letter = key.toLowerCase();
		if (
			platform === 'apple' &&
			event.ctrlKey &&
			!event.metaKey &&
			!event.altKey &&
			!event.shiftKey &&
			(letter === 'n' || letter === 'p')
		) {
			event.preventDefault();
			list.move(letter === 'n' ? 1 : -1);
			return;
		}
		if (key === 'Backspace') {
			if (query !== '' || depth === 0) return;
			event.preventDefault();
			if (!event.repeat) popTo(depth - 1);
			return;
		}
		if (key === 'Escape') {
			if (query !== '') {
				event.preventDefault();
				palette.setQuery('');
			} else if (depth > 0) {
				event.preventDefault();
				if (!event.repeat) popTo(depth - 1);
			} else if (event.repeat) {
				// On the root a held Escape is stopped here; a first one is left alone, so the dialog
				// closes on its cancel.
				event.preventDefault();
			}
			return;
		}
		list.keydown(event);
	}

	/** A press anywhere in the panel but a control leaves focus in the field. */
	function holdFocus(node: HTMLElement) {
		return on(node, 'mousedown', (event) => {
			const pressed = event.target instanceof Element ? event.target : null;
			if (!pressed?.closest('input, button, a')) event.preventDefault();
		});
	}

	function attachList(node: HTMLElement) {
		listbox = node;
		const detach = list.attach(node);
		return () => {
			detach();
			if (listbox === node) listbox = null;
		};
	}

	const crumbs: BreadcrumbItem[] = $derived(
		palette.stack.map((entry, index) => ({
			id: `${index}:${entry.id}`,
			label: entry.label,
			onSelect:
				index < depth
					? () => {
							popTo(index);
							input?.focus();
						}
					: undefined
		}))
	);

	/** Runs the first enabled item of the page with the shortcut, as Enter does. */
	function runShortcut(shortcut: HotkeyDefinition, event: KeyboardEvent) {
		for (const group of page.groups ?? []) {
			const item = group.items.find(
				(candidate) => candidate.shortcut?.id === shortcut.id && !candidate.disabled
			);
			if (!item) continue;
			if (item.page) {
				push(item.page, [...view.rows.values()].find((row) => row.item === item)?.id ?? null);
			} else {
				palette.run(item, event);
			}
			return;
		}
	}
</script>

<div
	{@attach holdFocus}
	class="palta-command-palette-panel"
	data-slot="command-palette"
	data-page={page.id}
	data-busy={load.busy ? '' : undefined}
	data-height={height}
	data-direction={direction}
>
	<div class="palta-command-palette-field" data-slot="command-palette-field">
		<Button
			variant="ghost"
			size="md"
			icon={iconBack}
			aria-label={messages.commandBack}
			class="palta-command-palette-back"
			data-slot="command-palette-back"
			onclick={() => {
				if (depth === 0) {
					palette.setOpen(false);
					return;
				}
				popTo(depth - 1);
				input?.focus();
			}}
		/>
		<Icon icon={iconSearch} class="palta-command-palette-search" />
		<!-- The dialog opens on the field, which keeps focus while the palette is open. -->
		<!-- svelte-ignore a11y_autofocus -->
		<input
			bind:this={input}
			bind:value={() => query, typed}
			type="text"
			role="combobox"
			autocomplete="off"
			spellcheck="false"
			enterkeyhint="go"
			autocorrect="off"
			autocapitalize="off"
			autofocus
			aria-autocomplete="list"
			aria-expanded="true"
			aria-controls={palette.listboxId}
			aria-activedescendant={list.highlighted?.id || undefined}
			aria-label={page.label}
			placeholder={page.placeholder ?? page.label}
			class="palta-command-palette-input"
			data-slot="command-palette-input"
			onkeydown={keydown}
			onfocus={focused}
		/>
		{#if query !== ''}
			<Button
				variant="ghost"
				size="sm"
				icon={iconClose}
				aria-label={messages.commandClear}
				data-slot="command-palette-clear"
				onclick={() => {
					palette.setQuery('');
					input?.focus();
				}}
			/>
		{/if}
	</div>
	{#if depth > 0}
		<div class="palta-command-palette-crumbs" data-slot="command-palette-crumbs">
			<Breadcrumb variant="plain" current="location" label={messages.commandPages} items={crumbs} />
		</div>
	{/if}
	{#key pageKey}
		<div class="palta-command-palette-list" data-slot="command-palette-list">
			{#if showEmpty}
				<p class="palta-command-palette-empty" data-slot="command-palette-empty">
					{#if empty}{@render empty(query)}{:else}{noResults}{/if}
				</p>
			{/if}
			<div
				{@attach attachList}
				id={palette.listboxId}
				role={shown ? 'listbox' : undefined}
				aria-label={shown ? page.label : undefined}
				aria-busy={load.busy ? 'true' : undefined}
				class="palta-command-palette-listbox"
				data-slot="command-palette-listbox"
			>
				{#each view.sections as section (section.key)}
					{#if section.separator}
						<div class="palta-list-separator" aria-hidden="true"></div>
					{/if}
					<div
						role="group"
						aria-labelledby={section.group.heading ? section.headingId : undefined}
						data-slot="command-palette-group"
					>
						{#if section.group.heading}
							<div class="palta-list-label" id={section.headingId}>{section.group.heading}</div>
						{/if}
						{#each section.rows as row (row.key)}
							<CommandPaletteOption {row} active={highlighted === row} content={rowContent} />
						{/each}
					</div>
				{/each}
			</div>
		</div>
	{/key}
	<span class="palta-command-palette-status" data-slot="command-palette-status" role="status">
		{status.text}
	</span>
	<CommandPaletteFooter {highlighted} fallback={view.fallback} content={footer} />
</div>
<CommandPaletteKeys
	{dialog}
	shortcut={palette.shortcut}
	page={pageKey}
	groups={page.groups ?? []}
	onWarn={warn}
	onClose={() => palette.setOpen(false)}
	onItem={runShortcut}
/>
