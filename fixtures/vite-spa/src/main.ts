import { mount } from 'svelte';
import '@palta/ui/base.css';
import { applyAppearance, readAppearance } from '@palta/tokens/appearance';
import onest from '@palta/tokens/css/fonts/onest.css?url';
import App from './App.svelte';

applyAppearance(document.documentElement, readAppearance('palta-fixture.appearance'), {
	fontsHref: { onest }
});
mount(App, { target: document.body });
