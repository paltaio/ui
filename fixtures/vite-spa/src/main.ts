import { mount } from 'svelte';
import '@paltaio/ui/base.css';
import { applyAppearance, readAppearance } from '@paltaio/ui-tokens/appearance';
import onest from '@paltaio/ui-tokens/css/fonts/onest.css?url';
import App from './App.svelte';

applyAppearance(document.documentElement, readAppearance('palta-fixture.appearance'), {
	fontsHref: { onest }
});
mount(App, { target: document.body });
