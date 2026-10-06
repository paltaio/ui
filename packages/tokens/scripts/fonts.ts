import { join } from 'node:path';
import { family, GENERIC_FAMILIES, LAYER_ORDER } from './css.ts';
import { merge, resolve, type Step } from './resolver.ts';

export const FONT_MODIFIER = 'font';

export interface FontSource {
	package: string;
	css: string[];
	/** License file in this package, for families whose Fontsource LICENSE lacks the copyright. */
	license?: string;
}

/** Fontsource package and stylesheets for each family the tokens name. */
export const FONT_SOURCES: Record<string, FontSource> = {
	'Instrument Sans': { package: '@fontsource-variable/instrument-sans', css: ['wght.css'] },
	'Bricolage Grotesque': { package: '@fontsource-variable/bricolage-grotesque', css: ['opsz.css'] },
	'Fragment Mono': { package: '@fontsource/fragment-mono', css: ['400.css'] },
	Onest: { package: '@fontsource-variable/onest', css: ['wght.css'] },
	'Commit Mono': {
		package: '@fontsource/commit-mono',
		css: ['400.css', '500.css', '600.css'],
		license: 'src/licenses/commit-mono.txt'
	},
	Figtree: { package: '@fontsource-variable/figtree', css: ['wght.css'] },
	'JetBrains Mono': { package: '@fontsource-variable/jetbrains-mono', css: ['wght.css'] }
};

const SUBSETS = new Set(['latin', 'latin-ext']);

export interface Face {
	file: string;
	subset: string;
	style: string;
	weight: string;
	unicodeRange: string | null;
}

export interface FontFile {
	from: string;
	to: string;
}

export interface FontPlan {
	sheets: Record<string, string>;
	files: FontFile[];
}

const root = join(import.meta.dir, '..');

const resolvePackageFile = (pkg: string, file: string) =>
	Bun.resolveSync(`${pkg}/${file}`, import.meta.dir);

const slugOf = (pkg: string) => pkg.slice(pkg.indexOf('/') + 1);

/**
 * Reads the `@font-face` rules of a Fontsource stylesheet. Fontsource names
 * files `<slug>-<subset>-<axis or weight>-<style>.woff2`.
 */
export function parseFaces(css: string, slug: string): Face[] {
	return [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => {
		const props = new Map(
			body
				.split(';')
				.map((line) => line.trim())
				.filter(Boolean)
				.map((line) => {
					const colon = line.indexOf(':');
					return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()] as const;
				})
		);
		const file = /url\(\.\/files\/([^)]+\.woff2)\)/.exec(props.get('src') ?? '')?.[1];
		if (!file || !file.startsWith(`${slug}-`))
			throw new Error(`${slug}: no woff2 source in ${body}`);
		const subset = file
			.slice(slug.length + 1, -'.woff2'.length)
			.split('-')
			.slice(0, -2)
			.join('-');
		const style = props.get('font-style');
		const weight = props.get('font-weight');
		if (!subset || !style || !weight) throw new Error(`${slug}: incomplete @font-face for ${file}`);
		return { file, subset, style, weight, unicodeRange: props.get('unicode-range') ?? null };
	});
}

export const keepFace = (face: Face) => face.style === 'normal' && SUBSETS.has(face.subset);

/**
 * Families each font context loads: the families its own tokens name, and
 * for the default context every family the tokens use.
 */
export function fontSheets(steps: Step[]): Record<string, string[]> {
	const step = steps.find((s) => s.kind === 'modifier' && s.name === FONT_MODIFIER);
	if (step?.kind !== 'modifier') throw new Error(`no ${FONT_MODIFIER} modifier`);
	return Object.fromEntries(
		Object.entries(step.contexts).map(([context, sources]) => {
			const tokens = resolve(merge(steps, { [FONT_MODIFIER]: context }));
			const own = new Set(sources.flatMap((source) => source.tokens.map((token) => token.path)));
			const families = [...tokens.values()].flatMap((token) =>
				token.type === 'fontFamily' && (context === step.default || own.has(token.path))
					? token.value.filter((name) => !GENERIC_FAMILIES.has(name))
					: []
			);
			return [context, [...new Set(families)]];
		})
	);
}

function fontFace(name: string, slug: string, face: Face): string {
	const lines = [
		`font-family: ${family(name)};`,
		`font-style: ${face.style};`,
		`font-weight: ${face.weight};`,
		'font-display: swap;',
		`src: url(../../fonts/${slug}/${face.file}) format('woff2');`,
		...(face.unicodeRange ? [`unicode-range: ${face.unicodeRange};`] : [])
	];
	return `@font-face {\n${lines.map((line) => `\t${line}`).join('\n')}\n}`;
}

/**
 * Builds the stylesheet for each font context, which the build writes to
 * `css/fonts/<context>.css`, and lists the package files to copy to
 * `fonts/<slug>/`: each family's license and the woff2 files the sheets use.
 */
export async function planFonts(
	steps: Step[],
	sources: Record<string, FontSource> = FONT_SOURCES
): Promise<FontPlan> {
	const files = new Map<string, FontFile>();

	const sheet = async (families: string[]) => {
		const faces = await Promise.all(
			families.map(async (name) => {
				const source = sources[name];
				if (!source) throw new Error(`no font source for ${name}`);
				const slug = slugOf(source.package);
				files.set(`fonts/${slug}/LICENSE`, {
					from: source.license
						? join(root, source.license)
						: resolvePackageFile(source.package, 'LICENSE'),
					to: `fonts/${slug}/LICENSE`
				});
				const css = await Promise.all(
					source.css.map((file) => Bun.file(resolvePackageFile(source.package, file)).text())
				);
				return css
					.flatMap((text) => parseFaces(text, slug))
					.filter(keepFace)
					.map((face) => {
						const to = `fonts/${slug}/${face.file}`;
						files.set(to, { from: resolvePackageFile(source.package, `files/${face.file}`), to });
						return fontFace(name, slug, face);
					});
			})
		);
		return `${LAYER_ORDER}\n\n${faces.flat().join('\n\n')}\n`;
	};

	const sheets = Object.fromEntries(
		await Promise.all(
			Object.entries(fontSheets(steps)).map(
				async ([context, families]) => [context, await sheet(families)] as const
			)
		)
	);
	return { sheets, files: [...files.values()] };
}
