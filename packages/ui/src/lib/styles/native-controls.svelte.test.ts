import { expect, onTestFinished, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CheckboxHarness from '../components/checkbox/CheckboxHarness.test.svelte';
import RadioGroupCardHarness from '../components/radio-group/RadioGroupCardHarness.test.svelte';
import RadioGroupHarness from '../components/radio-group/RadioGroupHarness.test.svelte';
import RadioGroupSegmentedHarness from '../components/radio-group/RadioGroupSegmentedHarness.test.svelte';
import SwitchHarness from '../components/switch/SwitchHarness.test.svelte';

const native = 'input:is([type="checkbox"], [type="radio"])';

/** The class and size of every radio and checkbox on the page. */
const sizes = () =>
	[...document.querySelectorAll(native)].map((node) => {
		const { width, height } = node.getBoundingClientRect();
		return `${node.className} ${width} x ${height}`;
	});

test('every radio and checkbox keeps its size in a browser that sets a default one, as iOS does', async () => {
	await render(CheckboxHarness);
	await render(SwitchHarness);
	await render(RadioGroupHarness);
	await render(RadioGroupSegmentedHarness);
	await render(RadioGroupCardHarness, { options: [{ value: 'ssd', label: 'SSD' }] });
	const before = sizes();

	// In the first layer, so component rules win over it as over a browser default. iOS sets 16px,
	// which is the size of some controls; no control is 20px.
	const style = document.head.appendChild(document.createElement('style'));
	style.textContent = `@layer palta.reset { ${native} { width: 20px; height: 20px; } }`;
	onTestFinished(() => style.remove());

	expect(sizes()).toEqual(before);
});
