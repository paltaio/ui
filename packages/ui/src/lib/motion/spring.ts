/** A damped spring in time scaled to its duration: the damping ratio, and radians per duration. */
export interface SpringShape {
	damping: number;
	frequency: number;
}

/**
 * Progress from 0 toward 1, and its rate, at time `t` of a spring that starts at 0 moving at
 * `velocity`. Time and velocity are per duration. A damping ratio of 1 or more is critical.
 */
export function spring({ damping: z, frequency: w }: SpringShape, velocity: number, t: number) {
	const decay = Math.exp(-Math.min(z, 1) * w * t);
	if (z >= 1) {
		const b = w - velocity;
		return { progress: 1 - (1 + b * t) * decay, rate: (w * (1 + b * t) - b) * decay };
	}
	const wd = w * Math.sqrt(1 - z * z);
	const b = (z * w - velocity) / wd;
	const cos = Math.cos(wd * t);
	const sin = Math.sin(wd * t);
	return {
		progress: 1 - decay * (cos + b * sin),
		rate: -decay * ((b * wd - z * w) * cos - (wd + z * w * b) * sin)
	};
}

/**
 * The distance from its rest point, and its rate, at time `t` of a spring that starts `offset`
 * away from it moving at `velocity`, in any unit. Time and velocity are per duration. It follows
 * the curve of `spring`, and so of `springEasing`, for a motion computed frame by frame.
 */
export function springOffset(shape: SpringShape, offset: number, velocity: number, t: number) {
	const still = spring(shape, 0, t);
	const pushed = spring(shape, 1, t);
	return {
		offset: offset * (1 - still.progress) + velocity * (pushed.progress - still.progress),
		rate: -offset * still.rate + velocity * (pushed.rate - still.rate)
	};
}

/** A `linear()` easing that follows the spring, and ends exactly on 1. */
export function springEasing(shape: SpringShape, velocity: number) {
	const steps = 48;
	const points = Array.from({ length: steps + 1 }, (_, step) =>
		step === steps ? 1 : Math.round(spring(shape, velocity, step / steps).progress * 1e4) / 1e4
	);
	return `linear(${points.join(', ')})`;
}
