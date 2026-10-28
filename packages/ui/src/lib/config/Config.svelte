<!--
@component
Sets the locale, direction, messages, and current time for the components inside it.
It renders nothing and writes nothing to the DOM: set `dir` and `lang` on the DOM yourself,
and CSS logical properties follow them. Components read `dir` and `locale` from `Config`
only for behavior computed in JavaScript, such as arrow keys, placement, and `Intl` formatting.
-->
<script lang="ts">
	import { epoch } from '../format/intl.js';
	import { getConfig, setConfig, type ConfigProps } from './context.js';
	import type { Messages } from './messages.js';

	let { locale, dir, messages, now, children }: ConfigProps = $props();

	const parent = getConfig();
	const merged = $derived.by(() => {
		const result: Record<keyof Messages, string> = { ...parent.messages };
		if (messages) {
			for (const key of Object.keys(messages) as (keyof Messages)[]) {
				const value = messages[key];
				if (value !== undefined) result[key] = value;
			}
		}
		return result;
	});

	setConfig({
		get locale() {
			return locale ?? parent.locale;
		},
		get dir() {
			return dir ?? parent.dir;
		},
		get messages() {
			return merged;
		},
		get now() {
			return now === undefined ? parent.now : epoch(now);
		}
	});
</script>

{@render children?.()}
