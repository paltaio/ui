<script lang="ts">
	import { getConfig, setConfig, type ConfigProps } from './context.js';
	import type { Messages } from './messages.js';

	let { locale, dir, messages, children }: ConfigProps = $props();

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
		}
	});
</script>

{@render children?.()}
