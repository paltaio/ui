import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ConfigHarness from './ConfigHarness.test.svelte';
import ConfigProbe from './ConfigProbe.test.svelte';

const probe = page.getByTestId('probe');

test('uses the defaults without a Config', async () => {
	await render(ConfigProbe);

	await expect.element(probe).toHaveAttribute('lang', 'en');
	await expect.element(probe).toHaveAttribute('dir', 'ltr');
	await expect.element(probe).toHaveTextContent('Loading');
});

test('applies Config overrides', async () => {
	await render(ConfigHarness, { outer: { locale: 'es', messages: { loading: 'Cargando' } } });

	await expect.element(probe).toHaveAttribute('lang', 'es');
	await expect.element(probe).toHaveAttribute('dir', 'ltr');
	await expect.element(probe).toHaveTextContent('Cargando');
});

test('merges a nested Config over its parent', async () => {
	await render(ConfigHarness, {
		outer: { locale: 'es', dir: 'rtl', messages: { loading: 'Cargando' } },
		inner: { locale: 'es-CL' }
	});

	await expect.element(probe).toHaveAttribute('lang', 'es-CL');
	await expect.element(probe).toHaveAttribute('dir', 'rtl');
	await expect.element(probe).toHaveTextContent('Cargando');
});

test('a nested Config overrides parent messages', async () => {
	await render(ConfigHarness, {
		outer: { messages: { loading: 'Cargando' } },
		inner: { messages: { loading: 'Chargement' } }
	});

	await expect.element(probe).toHaveTextContent('Chargement');
});

test('updates children when Config props change', async () => {
	const { rerender } = await render(ConfigHarness, { outer: {} });
	await expect.element(probe).toHaveTextContent('Loading');

	await rerender({ outer: { locale: 'ar', dir: 'rtl', messages: { loading: 'Loading...' } } });

	await expect.element(probe).toHaveAttribute('lang', 'ar');
	await expect.element(probe).toHaveAttribute('dir', 'rtl');
	await expect.element(probe).toHaveTextContent('Loading...');
});

test('an undefined message keeps the inherited text', async () => {
	await render(ConfigHarness, {
		outer: { messages: { loading: 'Cargando' } },
		inner: { messages: { loading: undefined } }
	});

	await expect.element(probe).toHaveTextContent('Cargando');
});
