// Checks the output of `vite build` against the package contract of @paltaio/ui.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(import.meta.dirname, '../dist');
const assets = join(dist, 'assets');
if (!existsSync(assets)) {
	console.error(`${assets} not found: run \`bun run build\` from the repository root first.`);
	process.exit(1);
}

const { iconKiosk, iconRefresh } = await import('@paltaio/ui/icons');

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

// Font sheets reference their files with relative url(); the build emits each file and rewrites
// the reference to the emitted name, `<name>-<hash>.woff2`.
const fontUrls = (text: string) =>
	[...text.matchAll(/url\(\s*['"]?([^'")]+\.woff2)['"]?\s*\)/g)].map((match) => match[1]);

function checkFonts(label: string, text: string, sheet: string) {
	const urls = fontUrls(text);
	const emitted = urls.filter((url) => existsSync(join(dist, url)));
	check(urls.length > 0 && emitted.length === urls.length, `${label}: every font url() is emitted`);
	const source = readFileSync(fileURLToPath(import.meta.resolve(sheet)), 'utf8');
	for (const name of fontUrls(source).map((url) => basename(url, '.woff2'))) {
		const pattern = new RegExp(`^${name}-[\\w-]{8}\\.woff2$`);
		check(
			emitted.some((url) => pattern.test(basename(url))),
			`${label} references ${name}.woff2`
		);
	}
}

// The app imports `@paltaio/ui-tokens/css/fonts/onest.css?url` and passes the URL to applyAppearance.
const onestUrl = js
	.map((file) => /\/assets\/onest-[\w-]{8}\.css/.exec(file.text)?.[0])
	.find((url) => url !== undefined);
const onest = onestUrl && css.find((file) => file.name === basename(onestUrl));
check(onest !== undefined, `JS links the emitted onest stylesheet: ${onestUrl ?? 'none'}`);
if (onest) checkFonts(onest.name, onest.text, '@paltaio/ui-tokens/css/fonts/onest.css');

const main = css.filter((file) => file !== onest);
checkFonts(
	main.map((file) => file.name).join(', '),
	main.map((file) => file.text).join('\n'),
	'@paltaio/ui-tokens/css/fonts/instrument.css'
);

if (failed) process.exit(1);
