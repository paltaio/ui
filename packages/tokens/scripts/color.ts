export interface Color {
	colorSpace: 'oklch';
	components: [number, number, number];
	alpha?: number;
}

export type MixSpace = 'oklch' | 'oklab';

const RAD = Math.PI / 180;

function toOklab([l, c, h]: Color['components']): [number, number, number] {
	return [l, c * Math.cos(h * RAD), c * Math.sin(h * RAD)];
}

function toOklch([l, a, b]: [number, number, number]): Color['components'] {
	const hue = (Math.atan2(b, a) / RAD + 360) % 360;
	return [l, Math.hypot(a, b), hue];
}

/**
 * Computes CSS `color-mix(in <space>, base <amount>, other)`. Mixing with
 * `transparent` keeps the base color and scales its alpha by `amount`,
 * because color-mix interpolates premultiplied values and transparent has
 * no hue.
 */
export function mix(
	base: Color,
	other: Color | 'transparent',
	amount: number,
	space: MixSpace
): Color {
	const baseAlpha = base.alpha ?? 1;
	if (other === 'transparent') {
		return { colorSpace: 'oklch', components: base.components, alpha: baseAlpha * amount };
	}
	if (space !== 'oklab') {
		throw new Error(`mixing two colors in ${space} is not supported`);
	}
	const otherAlpha = other.alpha ?? 1;
	const alpha = baseAlpha * amount + otherAlpha * (1 - amount);
	if (alpha === 0) return { colorSpace: 'oklch', components: base.components, alpha: 0 };
	const a = toOklab(base.components);
	const b = toOklab(other.components);
	const channel = (i: 0 | 1 | 2) =>
		(a[i] * baseAlpha * amount + b[i] * otherAlpha * (1 - amount)) / alpha;
	const result: Color = {
		colorSpace: 'oklch',
		components: toOklch([channel(0), channel(1), channel(2)])
	};
	if (alpha !== 1) result.alpha = alpha;
	return result;
}
