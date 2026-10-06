// Checks the output of `vite build` against the package contract of @palta/ui.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const assets = join(import.meta.dirname, '../dist/assets');
if (!existsSync(assets)) {
	console.error(`${assets} not found: run \`bun run build\` from the repository root first.`);
	process.exit(1);
}

const { iconKiosk, iconRefresh } = await import('@palta/ui/icons');

const read = (extension: string) =>
	readdirSync(assets)
		.filter((name) => name.endsWith(extension))
		.map((name) => ({ name, text: readFileSync(join(assets, name), 'utf8') }));
const css = read('.css');
const js = read('.js');

let failed = false;
function check(ok: boolean, message: string) {
	console.log(`${ok ? 'ok' : 'FAIL'}: ${message}`);
	if (!ok) failed = true;
}

check(css.length > 0, `CSS files: ${css.map((file) => file.name).join(', ') || 'none'}`);
check(js.length > 0, `JS files: ${js.map((file) => file.name).join(', ') || 'none'}`);

// The first appearance of a layer name, in a statement or a block, fixes its cascade order.
// Lightning CSS minification folds the statements into the blocks, so only that order is stable.
const layerOrder = 'palta.reset, palta.tokens, palta.base, palta.components';
for (const file of css) {
	const order = new Set<string>();
	for (const [, names] of file.text.matchAll(/@layer\s*([^;{]*)/g)) {
		for (const name of names.split(',')) {
			if (name.trim().startsWith('palta.')) order.add(name.trim());
		}
	}
	const found = [...order].join(', ');
	check(found === layerOrder, `${file.name}: palta layers first appear as "${found}"`);
}

const pathData = (body: string) => [...body.matchAll(/ d="([^"]+)"/g)].map((match) => match[1]);
const bundled = (data: string) => js.some((file) => file.text.includes(data));
const used = pathData(iconRefresh.body);
const unused = pathData(iconKiosk.body);
check(used.length > 0 && used.every(bundled), 'JS holds the path data of iconRefresh');
check(unused.length > 0 && !unused.some(bundled), 'JS omits the path data of iconKiosk');

const spinnerMarkup = js.some((file) => file.text.includes('palta-spinner-label'));
check(!spinnerMarkup, 'JS omits the Spinner component');

if (failed) process.exit(1);
