/** A damped spring in time scaled to its duration: the damping ratio, and radians per duration. */
export interface SpringShape {
	damping: number;
	frequency: number;
}

/**
 * The spring of a swipe's release, back into place or out past the edge. Critically damped, so
 * from a start velocity up to its frequency it does not pass its goal.
 */
export const swipeSpring: SpringShape = { damping: 1, frequency: 9 };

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

/** A transition along a spring from `from` to `to`, `duration` milliseconds long. */
export interface SpringMotion {
	from: number;
	to: number;
	duration: number;
	shape: SpringShape;
	/** The start velocity, per duration. */
	velocity: number;
}

/** The units per millisecond a spring motion moves at `elapsed` milliseconds after it started. */
export function runningRate(motion: SpringMotion, elapsed: number) {
	if (motion.duration === 0) return 0;
	const { rate } = spring(motion.shape, motion.velocity, elapsed / motion.duration);
	return ((motion.to - motion.from) * rate) / motion.duration;
}

/**
 * The start velocity, per duration, of a spring `duration` milliseconds long that covers
 * `distance` units, for something already moving at `speed` units per millisecond. It stays
 * between -8 and 16, so a short move from a fast start does not fly far past its goal, and is 0
 * for a move of under half a unit.
 */
export function seedVelocity(speed: number, duration: number, distance: number) {
	if (duration <= 0 || Math.abs(distance) < 0.5) return 0;
	return Math.min(Math.max((speed * duration) / distance, -8), 16);
}

/** A `linear()` easing that follows the spring, and ends exactly on 1. */
export function springEasing(shape: SpringShape, velocity: number) {
	const steps = 48;
	const points = Array.from({ length: steps + 1 }, (_, step) =>
		step === steps ? 1 : Math.round(spring(shape, velocity, step / steps).progress * 1e4) / 1e4
	);
	return `linear(${points.join(', ')})`;
}
