import type { Node } from 'prosemirror-model';
import type { NodeView, ViewMutationRecord } from 'prosemirror-view';
import { mount, unmount, type Snippet } from 'svelte';
import type { HostedLabel, LabelHost } from '../label/host.js';
import type { LabelValue } from '../label/value.js';
import LabelMount from './LabelMount.svelte';
import { toLabel } from './schema.js';
import type { LabelState } from './types.js';

/** What a label view needs from the composer. */
export interface LabelViews {
	readonly contexts: Map<unknown, unknown>;
	readonly snippet: Snippet<[LabelValue, LabelState]> | undefined;
	stateOf(id: string): LabelState;
	/** Registers what the label tells the editor, by id; returns the function that removes it. */
	connect(id: () => string, label: HostedLabel): () => void;
	select(id: string): void;
	restore(id: string): HTMLElement | null;
}

/** The label view of each label element in an editor. */
export const labelViews = new WeakMap<Element, LabelView>();

/**
 * The view of one label node: an inline-block span the editor does not edit, into which the
 * label renders through the composer's `label` snippet.
 */
export class LabelView implements NodeView {
	readonly dom: HTMLSpanElement;
	readonly #props: { label: LabelValue; selected: boolean };
	readonly #app: ReturnType<typeof mount>;

	constructor(node: Node, views: LabelViews) {
		const dom = document.createElement('span');
		dom.className = 'palta-composer-label';
		dom.dataset.slot = 'composer-label';
		dom.contentEditable = 'false';
		this.dom = dom;
		labelViews.set(dom, this);

		const props = $state({ label: toLabel(node), selected: false });
		this.#props = props;
		const host: LabelHost = {
			get kind() {
				return props.label.kind;
			},
			get selected() {
				return props.selected;
			},
			connect: (label) => views.connect(() => props.label.id, label),
			select: () => views.select(props.label.id),
			restore: () => views.restore(props.label.id)
		};
		this.#app = mount(LabelMount, {
			target: dom,
			props: {
				get label() {
					return props.label;
				},
				source: views,
				host
			},
			context: views.contexts
		});
	}

	get id() {
		return this.#props.label.id;
	}

	update(node: Node) {
		// A different label gets a view of its own, so no Svelte state carries over to it.
		if (node.attrs.id !== this.id) return false;
		this.#props.label = toLabel(node);
		return true;
	}

	selectNode() {
		this.#props.selected = true;
		this.dom.dataset.selected = '';
	}

	deselectNode() {
		this.#props.selected = false;
		delete this.dom.dataset.selected;
	}

	/** Presses and keys on a button inside the label, such as its menu button, are the button's. */
	stopEvent(event: Event) {
		const target = event.target;
		return target instanceof Element && target !== this.dom && target.closest('button') !== null;
	}

	/** The label renders itself; only selection changes inside it concern the editor. */
	ignoreMutation(mutation: ViewMutationRecord) {
		return mutation.type !== 'selection';
	}

	destroy() {
		labelViews.delete(this.dom);
		unmount(this.#app);
	}
}
