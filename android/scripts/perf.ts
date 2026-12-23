import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';

const gallery = 'io.palta.ui.gallery';
const animation = 'global animator_duration_scale';
const mutatedSettings = [
	animation,
	'global stay_on_while_plugged_in',
	'system peak_refresh_rate',
	'system min_refresh_rate'
] as const;
const readOnlySettings = [
	'system font_scale',
	'system accelerometer_rotation',
	'system user_rotation',
	'secure navigation_mode'
] as const;

type MutatedSetting = (typeof mutatedSettings)[number];
type Setting = MutatedSetting | (typeof readOnlySettings)[number];
type Histogram = Record<number, number>;

interface SwipeCoordinates {
	node: string;
	cx: number;
	cy: number;
	scrim: number;
	backEdge: [number, number];
	x: (pixel: number) => number;
	bottom: number;
	top: number;
	restart: number;
	y: (pixel: number) => number;
}

export function swipeCoordinates(w: number, h: number, devices: string): SwipeCoordinates {
	if (!Number.isSafeInteger(w) || !Number.isSafeInteger(h) || w < 2 || h < 2)
		throw new Error('Invalid display dimensions');
	const cx = Math.round(w / 2);
	const bottom = Math.round(h * 0.75);
	const top = Math.round(h * 0.22);
	for (const block of devices.split(/^add device \d+:[ \t]*/m).slice(1)) {
		if (!/\bINPUT_PROP_DIRECT\b/.test(block)) continue;
		const x = block.match(/\bABS_MT_POSITION_X\b.*/)?.[0];
		const y = block.match(/\bABS_MT_POSITION_Y\b.*/)?.[0];
		if (!x || !y) continue;
		const node = block.split(/\r?\n/, 1)[0]?.trim();
		if (!node || !/^\/dev\/input\/event\d+$/.test(node))
			throw new Error('Invalid touchscreen path');
		const scale = (axis: string, pixels: number) => {
			const range = axis.match(/\bmin\s+(-?\d+),\s*max\s+(-?\d+)\b/);
			const min = Number(range?.[1]);
			const max = Number(range?.[2]);
			if (!(min >= -2147483648 && min < max && max <= 2147483647))
				throw new Error(`Invalid touchscreen range: ${axis}`);
			return (pixel: number) => Math.round(min + (pixel / (pixels - 1)) * (max - min));
		};
		const tx = scale(x, w);
		const ty = scale(y, h);
		return {
			node,
			cx: tx(cx),
			cy: ty(Math.round(h * 0.5)),
			scrim: ty(Math.round(h * 0.08)),
			backEdge: [tx(10), tx(Math.round(w * 0.28))],
			x: tx,
			bottom: ty(bottom),
			top: ty(top),
			restart: ty(Math.round(h / 4)),
			y: ty
		};
	}
	throw new Error('No multitouch touchscreen with INPUT_PROP_DIRECT found');
}

const EV_SYN = 0;
const EV_KEY = 1;
const EV_ABS = 3;
const SYN_REPORT = 0;
const ABS_MT_SLOT = 47;
const ABS_MT_POSITION_X = 53;
const ABS_MT_POSITION_Y = 54;
const ABS_MT_TRACKING_ID = 57;
const BTN_TOUCH = 330;

// Each 64-bit input_event starts with a zero timeval.
function touchPacket(...events: [number, number, number][]) {
	events.push([EV_SYN, SYN_REPORT, 0]);
	const data = Buffer.alloc(events.length * 24);
	for (const [index, [type, code, value]] of events.entries()) {
		const offset = index * 24 + 16;
		data.writeUInt16LE(type, offset);
		data.writeUInt16LE(code, offset + 2);
		data.writeInt32LE(value, offset + 4);
	}
	return data;
}

type Touch = { x: number; y: number } & (
	| { tapSteps: number }
	| { toX: number; steps?: number }
	| { toY: number; returnToStart?: boolean }
);
type HorizontalDrag = Extract<Touch, { toX: number }>;

export function* touchPackets(touch: Touch, trackingId: number) {
	yield touchPacket(
		[EV_ABS, ABS_MT_SLOT, 0],
		[EV_ABS, ABS_MT_TRACKING_ID, trackingId],
		[EV_ABS, ABS_MT_POSITION_X, touch.x],
		[EV_ABS, ABS_MT_POSITION_Y, touch.y],
		[EV_KEY, BTN_TOUCH, 1]
	);
	const horizontal = 'toX' in touch;
	const axis = horizontal ? ABS_MT_POSITION_X : ABS_MT_POSITION_Y;
	const from = horizontal ? touch.x : touch.y;
	const to = horizontal ? touch.toX : 'toY' in touch ? touch.toY : from;
	const back = 'toY' in touch && touch.returnToStart;
	const steps =
		'tapSteps' in touch ? touch.tapSteps : 'toX' in touch ? (touch.steps ?? 10) : back ? 48 : 12;
	for (let step = 1; step <= (back ? 2 * steps : steps); step++) {
		const fraction = 1 - Math.abs(step / steps - 1);
		yield touchPacket([EV_ABS, axis, Math.round(from + (to - from) * fraction)]);
	}
}

function parseHistogram(lines: string[]) {
	const histogram: Histogram = {};
	for (const line of lines) {
		for (const [, ms, count] of line.matchAll(/(\d+)ms=(\d+)/g)) {
			const bucket = Number(ms);
			histogram[bucket] = (histogram[bucket] ?? 0) + Number(count);
		}
	}
	return histogram;
}

function frameValue(value: string | undefined) {
	return value && /^\d+$/.test(value) ? BigInt(value) : null;
}

export function parseFrameStats(output: string, seen?: Set<string>) {
	const flagged = seen ?? new Set<string>();
	const appFrameMs: number[] = [];
	const mountFrameMs: number[] = [];
	let flaggedLateFrames = 0;
	let windowIndex = -1;
	for (const [, section] of output.matchAll(/---PROFILEDATA---(.*?)---PROFILEDATA---/gs)) {
		windowIndex++;
		if (!section) continue;
		const lines = section.trim().split(/\r?\n/);
		const header = lines.findIndex((line) => line.trimStart().startsWith('Flags,'));
		const columns = lines[header]?.trim().split(',');
		if (!columns) continue;
		const flagsIndex = columns.indexOf('Flags');
		const inputIndex = columns.indexOf('HandleInputStart');
		const queuedIndex = columns.indexOf('SyncQueued');
		const syncIndex = columns.indexOf('SyncStart');
		const swapIndex = columns.indexOf('SwapBuffers');
		const dequeueIndex = columns.indexOf('DequeueBufferDuration');
		const intendedIndex = columns.indexOf('IntendedVsync');
		const deadlineIndex = columns.indexOf('FrameDeadline');
		const completedIndex = columns.indexOf('FrameCompleted');
		for (const line of lines.slice(header + 1)) {
			const key = line.trim();
			const row = key.split(',');
			const flags = frameValue(row[flagsIndex]);
			if (flags === null) continue;
			if ((flags & 1n) !== 0n) {
				// The first block belongs to the Activity. Only dialog windows contribute mount latency.
				const completed = frameValue(row[completedIndex]);
				if (completed === null || completed <= 0n) continue;
				if (flagged.has(key)) continue;
				flagged.add(key);
				const deadline = frameValue(row[deadlineIndex]);
				if (deadline !== null && deadline > 0n && completed > deadline) flaggedLateFrames++;
				const intended = frameValue(row[intendedIndex]);
				if (windowIndex > 0 && intended !== null && intended > 0n && completed >= intended)
					mountFrameMs.push(Number(completed - intended) / 1e6);
				continue;
			}
			const inputStart = frameValue(row[inputIndex]);
			const syncQueued = frameValue(row[queuedIndex]);
			if (inputStart === null || syncQueued === null) continue;
			if (inputStart <= 0n || syncQueued < inputStart) continue;
			const syncStart = frameValue(row[syncIndex]);
			const swapBuffers = frameValue(row[swapIndex]);
			if (syncStart === null || swapBuffers === null) continue;
			if (syncStart < syncQueued || swapBuffers < syncStart) continue;
			if (dequeueIndex < 0 || seen?.has(key)) continue;
			seen?.add(key);
			const dequeue = frameValue(row[dequeueIndex]) ?? 0n;
			const ui = syncQueued - inputStart;
			const rt = swapBuffers - syncStart - dequeue;
			appFrameMs.push(Number(ui + (rt > 0n ? rt : 0n)) / 1e6);
		}
	}
	return { appFrameMs, mountFrameMs, flaggedLateFrames };
}

export function parseGfxInfo(output: string) {
	const profile = output.search(/^[ \t]*Profile data in ms:/m);
	const summary = profile < 0 ? output : output.slice(0, profile);
	const total = summary.match(/^\s*Total frames rendered:\s*(\d+)/m);
	const jank = summary.match(/^\s*Janky frames:\s*(\d+)/m);
	if (!total || (!jank && Number(total[1]) > 0)) throw new Error('Missing gfxinfo frame counts');
	return {
		totalFrames: Number(total[1]),
		jankyFrames: Number(jank?.[1] ?? 0),
		appFrameMs: parseFrameStats(output).appFrameMs,
		gpuHistogram: parseHistogram(summary.match(/^[ \t]*GPU HISTOGRAM:.*$/gm) ?? []),
		histogram: parseHistogram(summary.match(/^[ \t]*HISTOGRAM:.*$/gm) ?? [])
	};
}

function percentile(sorted: number[], fraction: number) {
	const index = (sorted.length - 1) * fraction;
	const lower = sorted[Math.floor(index)];
	const upper = sorted[Math.ceil(index)];
	if (lower === undefined || upper === undefined) return null;
	return lower + (upper - lower) * (index - Math.floor(index));
}

function histogramPercentile(histogram: Histogram, fraction: number, previous: number) {
	const samples = Object.values(histogram).reduce((sum, n) => sum + n, 0);
	if (!samples) return null;
	let remaining = samples * fraction;
	for (const bucket of Object.keys(histogram)
		.map(Number)
		.sort((a, b) => a - b)) {
		const count = histogram[bucket] ?? 0;
		if (count && remaining <= count) return previous + (bucket - previous) * (remaining / count);
		remaining -= count;
		previous = bucket;
	}
	throw new Error('Invalid frame histogram');
}

function mergeHistograms(histograms: Histogram[]) {
	const histogram: Histogram = {};
	for (const source of histograms) {
		for (const [key, count] of Object.entries(source)) {
			const ms = Number(key);
			histogram[ms] = (histogram[ms] ?? 0) + count;
		}
	}
	return histogram;
}

export function aggregateHistograms(runs: ReturnType<typeof parseGfxInfo>[]) {
	const totalFrames = runs.reduce((sum, run) => sum + run.totalFrames, 0);
	const jankyFrames = runs.reduce((sum, run) => sum + run.jankyFrames, 0);
	const appFrameMs = runs.flatMap((run) => run.appFrameMs).sort((a, b) => a - b);
	const gpuHistogram = mergeHistograms(runs.map((run) => run.gpuHistogram));
	const histogram = mergeHistograms(runs.map((run) => run.histogram));
	return {
		totalFrames,
		jankyFrames,
		appFrames: appFrameMs.length,
		p95: percentile(appFrameMs, 0.95),
		p99: percentile(appFrameMs, 0.99),
		gpuP95: histogramPercentile(gpuHistogram, 0.95, 0),
		gpuP99: histogramPercentile(gpuHistogram, 0.99, 0),
		legacyP95: histogramPercentile(histogram, 0.95, 5),
		legacyP99: histogramPercentile(histogram, 0.99, 5),
		jankPercent: totalFrames ? (100 * jankyFrames) / totalFrames : null,
		gpuHistogram,
		histogram
	};
}

interface OverlayRun {
	cycles: number;
	jankyFrames: number;
	flaggedLateFrames: number;
	mountFrameMs: number[];
}

export function aggregateOverlays(runs: OverlayRun[]) {
	const totalCycles = runs.reduce((sum, run) => sum + run.cycles, 0);
	const totalFlaggedLate = runs.reduce((sum, run) => sum + run.flaggedLateFrames, 0);
	const totalJanky = runs.reduce((sum, run) => sum + run.jankyFrames, 0);
	const mounts = runs.flatMap((run) => run.mountFrameMs).sort((a, b) => a - b);
	return {
		totalCycles,
		totalFlaggedLate,
		mountFrames: runs.every((run) => run.mountFrameMs.length >= run.cycles),
		mountP95: percentile(mounts, 0.95),
		jankPerCycle: totalCycles > 0 ? Math.max(0, totalJanky - totalFlaggedLate) / totalCycles : null
	};
}

// Box lengths include the header. A zero length extends to the end of the parent.
function* boxes(parent: Buffer, type: string) {
	for (let offset = 0; offset < parent.length;) {
		const size = parent.readUInt32BE(offset);
		const header = size === 1 ? 16 : 8;
		const length =
			size === 1 ? Number(parent.readBigUInt64BE(offset + 8)) : size || parent.length - offset;
		if (length < header || length > parent.length - offset)
			throw new Error('Invalid MP4 box length');
		if (parent.toString('ascii', offset + 4, offset + 8) === type) {
			yield parent.subarray(offset + header, offset + length);
		}
		offset += length;
	}
}

function child(parent: Buffer, type: string): Buffer {
	const box = boxes(parent, type).next().value;
	if (!box) throw new Error(`Missing MP4 ${type} box`);
	return box;
}

export function countMp4VideoFrames(data: Uint8Array): number {
	const file = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
	for (const track of boxes(child(file, 'moov'), 'trak')) {
		const media = child(track, 'mdia');
		if (child(media, 'hdlr').toString('ascii', 8, 12) !== 'vide') continue;
		const sizes = child(child(child(media, 'minf'), 'stbl'), 'stsz');
		const count = sizes.readUInt32BE(8);
		if (!sizes.readUInt32BE(4) && sizes.length < 12 + count * 4) {
			throw new Error('Truncated video sample table');
		}
		return count;
	}
	throw new Error('Missing MP4 video track');
}

function parseCorners(value = 'squircle'): 'squircle' | 'rounded' {
	if (value !== 'squircle' && value !== 'rounded')
		throw new Error('Expected --corners squircle or rounded');
	return value;
}

interface CornerSummary {
	p95: number | null;
	gpuP95: number | null;
}

export function aggregateCornerDelta<T extends CornerSummary>(squircle: T, rounded: T) {
	const delta = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b);
	return {
		squircle,
		rounded,
		appP95DeltaMs: delta(squircle.p95, rounded.p95),
		gpuP95DeltaMs: delta(squircle.gpuP95, rounded.gpuP95)
	};
}

const navStyles = ['docked', 'floating'];
const tabs = ['tvs', 'content', 'schedules'];
const navTabsStyle = (scenario: string) => scenario.match(/^nav-tabs-(docked|floating)$/)?.[1];

export function options(args = process.argv.slice(2)) {
	const apkDir = join(import.meta.dirname, '../gallery/build/outputs/apk');
	const { values } = parseArgs({
		args,
		options: {
			serial: { type: 'string' },
			out: { type: 'string' },
			apk: { type: 'string', default: join(apkDir, 'release/gallery-release.apk') },
			'test-apk': {
				type: 'string',
				default: join(apkDir, 'androidTest/debug/gallery-debug-androidTest.apk')
			},
			scenario: { type: 'string', default: 'scroll' },
			route: { type: 'string' },
			corners: { type: 'string' },
			open: { type: 'string' },
			toast: { type: 'string' },
			'nav-style': { type: 'string' },
			tab: { type: 'string' },
			appearance: { type: 'string', default: 'carbon' },
			refresh: { type: 'string', default: 'both' },
			runs: { type: 'string', default: '10' },
			idle: { type: 'string', default: '5' },
			record: { type: 'boolean', default: false },
			jank: { type: 'boolean', default: false },
			'skip-install': { type: 'boolean', default: false },
			adb: { type: 'string', default: process.env.ADB ?? 'adb' }
		}
	});
	const { serial, out, refresh, scenario } = values;
	const delta = scenario === 'squircle-delta';
	const mediaList = scenario === 'media-list';
	const slider = scenario === 'slider';
	const tabsStyle = navTabsStyle(scenario);
	const route =
		values.route ??
		(delta ? 'squircle-ab' : mediaList || tabsStyle ? 'media' : slider ? 'controls' : 'synthetic');
	const navStyle = values['nav-style'] ?? (mediaList ? 'floating' : tabsStyle);
	const tab = values.tab ?? (mediaList ? 'content' : tabsStyle && 'tvs');
	if (navStyle !== undefined && !navStyles.includes(navStyle))
		throw new Error('Expected --nav-style docked or floating');
	if (tab !== undefined && !tabs.includes(tab))
		throw new Error('Expected --tab tvs, content or schedules');
	if (tabsStyle && (route !== 'media' || navStyle !== tabsStyle || tab !== 'tvs'))
		throw new Error(`${scenario} starts on the ${tabsStyle} media route's TVs tab`);
	const corners = parseCorners(values.corners);
	if (
		delta &&
		(route !== 'squircle-ab' || values.open !== undefined || values.corners !== undefined)
	)
		throw new Error(
			'squircle-delta measures both modes on squircle-ab without --open or --corners'
		);
	const sheet = scenario === 'sheet' || scenario === 'sheet-ime';
	const motion = scenario === 'shadow-motion';
	const overlays = scenario === 'overlays';
	const touchRoute = mediaList || slider || tabsStyle !== undefined;
	if (scenario !== 'scroll' && !touchRoute && !motion && !overlays && !sheet && !delta)
		throw new Error(
			'Expected --scenario scroll, media-list, slider, nav-tabs-docked, nav-tabs-floating, shadow-motion, overlays, sheet, sheet-ime or squircle-delta'
		);
	const { toast, open } = values;
	if (
		toast !== undefined &&
		(!['success', 'info', 'warning', 'danger', 'neutral'].includes(toast) ||
			scenario !== 'scroll' ||
			open !== undefined ||
			(route !== 'synthetic' && route !== 'toast'))
	)
		throw new Error(
			'Expected --toast success, info, warning, danger or neutral on the toast route'
		);
	const idleOnly = (open !== undefined || toast !== undefined) && scenario === 'scroll';
	if (
		open !== undefined &&
		(!/^[\w.-]+$/.test(open) || motion || sheet || touchRoute || route === 'toast')
	)
		throw new Error('Expected --open <key> on a static route or overlays');
	if (
		route === 'sheet' &&
		open !== undefined &&
		!['container', 'pair', 'network', 'long', 'plain', 'nested', 'rows'].includes(open)
	)
		throw new Error('Unknown sheet specimen');
	if (touchRoute && (refresh === '60' || values.jank))
		throw new Error(`${scenario} requires 120 Hz without --jank`);
	const requires120 = delta || motion || overlays || sheet || idleOnly;
	if (requires120 && (refresh === '60' || values.record || values.jank))
		throw new Error('These measurements require 120 Hz without --record or --jank');
	if (!serial || !out) throw new Error('Expected --serial <serial> and --out <dir>');
	if (!/^[\w.-]+$/.test(route)) throw new Error('Invalid route name');
	if (!['carbon', 'graphite', 'paper'].includes(values.appearance))
		throw new Error('Expected --appearance carbon, graphite or paper');
	if (!['120', '60', 'both'].includes(refresh))
		throw new Error('Expected --refresh 120, 60 or both');
	const runs = Number(values.runs);
	const idle = Number(values.idle);
	if (!Number.isSafeInteger(runs) || runs < 1)
		throw new Error('Expected a positive integer for --runs');
	if (delta && runs !== 10) throw new Error('squircle-delta requires 10 runs per mode');
	if (idleOnly && idle === 0)
		throw new Error('Expected a positive --idle interval for a static measurement');
	if (!values.idle || !Number.isFinite(idle) || idle < 0 || idle * 1000 > 2147483647) {
		throw new Error('Invalid idle interval');
	}
	return {
		...values,
		corners,
		delta,
		serial,
		out,
		runs,
		idle,
		idleOnly,
		navStyle,
		tab,
		sheet,
		ime: scenario === 'sheet-ime',
		open: open ?? (overlays ? 'restart' : sheet ? 'container' : undefined),
		route: motion
			? 'primitives-motion'
			: sheet
				? 'sheet'
				: toast !== undefined
					? 'toast'
					: overlays || (idleOnly && route === 'synthetic')
						? 'overlays'
						: route,
		rates: requires120 || touchRoute ? [120] : refresh === 'both' ? [120, 60] : [Number(refresh)]
	};
}

type Config = ReturnType<typeof options>;

export function routeExtras({
	route,
	appearance,
	navStyle,
	tab
}: Pick<Config, 'route' | 'appearance' | 'navStyle' | 'tab'>): Record<string, string> {
	return { route, appearance, ...(navStyle && { navStyle }), ...(tab && { tab }) };
}

interface OverlayTargets {
	trigger: number;
	drag?: [number, number];
}

export function nodeCenter(tree: string, text: string) {
	for (const [node] of tree.matchAll(/<node\b[^>]*>/g)) {
		if (!node.includes(`text="${text}"`) || !node.includes(`package="${gallery}"`)) continue;
		const bounds = node.match(/bounds="\[\d+,(\d+)\]\[\d+,(\d+)\]"/);
		const top = Number(bounds?.[1]);
		const bottom = Number(bounds?.[2]);
		if (top < bottom && Number.isSafeInteger(bottom)) return Math.round((top + bottom) / 2);
	}
	throw new Error(`Missing gallery bounds for ${text}`);
}

type Bounds = [left: number, top: number, right: number, bottom: number];

function galleryBounds(tree: string, attribute: 'text' | 'content-desc', value: string) {
	const found: Bounds[] = [];
	for (const [node] of tree.matchAll(/<node\b[^>]*>/g)) {
		if (!node.includes(` ${attribute}="${value}"`) || !node.includes(`package="${gallery}"`))
			continue;
		const bounds = node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
		const [left = NaN, top = NaN, right = NaN, bottom = NaN] = bounds?.slice(1).map(Number) ?? [];
		if (left < right && top < bottom) found.push([left, top, right, bottom]);
	}
	return found;
}

interface SliderTrack {
	y: number;
	left: number;
	right: number;
}

/** The slider's row on screen, with y at the middle of its track: 56 dp down the 80 dp row. */
export function sliderTrack(tree: string, label: string): SliderTrack {
	const [bounds] = galleryBounds(tree, 'content-desc', label);
	if (!bounds) throw new Error(`Missing gallery slider ${label}`);
	const [left, top, right, bottom] = bounds;
	return { y: Math.round(top + (bottom - top) * 0.7), left, right };
}

/** A drag out and one back. One packet every 8 ms keeps each in contact for 640 ms. */
export function sliderSweeps(
	{ y, left, right }: SliderTrack,
	scale: Pick<SwipeCoordinates, 'x' | 'y'>
): [HorizontalDrag, HorizontalDrag] {
	const x = (share: number) => scale.x(Math.round(left + (right - left) * share));
	const sweep = (from: number, to: number) => ({
		x: x(from),
		y: scale.y(y),
		toX: x(to),
		steps: 80
	});
	return [sweep(0.2, 0.85), sweep(0.85, 0.15)];
}

export function sheetDrag(
	header: number,
	density: string,
	y: SwipeCoordinates['y']
): [number, number] {
	const match =
		density.match(/^Override density: (\d+)$/m) ?? density.match(/^Physical density: (\d+)$/m);
	const dpi = Number(match?.[1]);
	if (!Number.isSafeInteger(dpi) || dpi <= 0) throw new Error('Invalid display density');
	return [y(header), y(header + Math.round((100 * dpi) / 160))];
}

export async function waitForKeyboard(
	state: 'open' | 'closed',
	read: (timeout: number) => Promise<string>,
	wait: (ms: number) => Promise<void>,
	now = () => performance.now()
) {
	const expected = state === 'open' ? /\bmInputShown=true\b/ : /\bmInputShown=false\b/;
	const failure = state === 'open' ? 'Pair keyboard did not open' : 'Pair keyboard did not close';
	const deadline = now() + 2500;
	while (true) {
		const remaining = Math.ceil(deadline - now());
		if (remaining <= 0) break;
		let status: string;
		try {
			status = await read(Math.max(remaining, 1000));
		} catch (error) {
			if (now() < deadline) throw error;
			throw new Error(failure, { cause: error });
		}
		if (now() > deadline) break;
		if (expected.test(status)) return;
		const pause = Math.min(100, deadline - now());
		if (pause <= 0) break;
		await wait(pause);
	}
	throw new Error(failure);
}

interface OverlayInput {
	touch(gesture: Touch): Promise<void>;
	wait(ms: number): Promise<void>;
	overlayWindow(open: boolean, closing?: boolean): Promise<string>;
	keyboard(state: 'open' | 'closed'): Promise<void>;
}

export async function overlayCycles(
	{ trigger, drag }: OverlayTargets,
	ime: boolean,
	{ cx, cy, backEdge, scrim }: Pick<SwipeCoordinates, 'cx' | 'cy' | 'backEdge' | 'scrim'>,
	input: OverlayInput
) {
	const seen = new Set<string>();
	const cycles = 10;
	const appFrameMs: number[] = [];
	const mountFrameMs: number[] = [];
	let flaggedLateFrames = 0;
	async function sample(closing: boolean) {
		const dump = await input.overlayWindow(true, closing);
		const cycle = parseFrameStats(dump, seen);
		appFrameMs.push(...cycle.appFrameMs);
		mountFrameMs.push(...cycle.mountFrameMs);
		flaggedLateFrames += cycle.flaggedLateFrames;
	}
	for (let i = 0; i < cycles; i++) {
		await input.touch({ x: cx, y: trigger, tapSteps: 12 });
		await input.wait(700);
		// Capture the mount before the drag or keyboard fills the window's frame history.
		if (drag || ime) await sample(false);
		if (drag) {
			await input.touch({ x: cx, y: drag[0], toY: drag[1], returnToStart: true });
			await input.wait(600);
		}
		if (ime) {
			await input.keyboard('open');
			await input.touch({ x: backEdge[0], y: cy, toX: backEdge[1] });
			await input.wait(550);
			await input.keyboard('closed');
		}
		if (drag || ime) {
			await input.touch({ x: cx, y: scrim, tapSteps: 2 });
			await input.wait(160);
			await sample(false);
			await input.wait(700);
		} else {
			await sample(true);
			await input.wait(350);
		}
		await input.overlayWindow(false);
	}
	return { cycles, appFrameMs, mountFrameMs, flaggedLateFrames };
}

async function save(path: string, data: unknown) {
	const temp = `${path}.${process.pid}`;
	await writeFile(temp, JSON.stringify(data, null, 2) + '\n', { flush: true });
	await rename(temp, path);
}

function device(config: Config, signal: AbortSignal) {
	async function run(args: string[], cleanup = false, stdin?: Uint8Array, timeout = 120000) {
		if (!cleanup) signal.throwIfAborted();
		const child = Bun.spawn([config.adb, '-s', config.serial, ...args], {
			stdin,
			stdout: 'pipe',
			stderr: 'pipe',
			timeout: cleanup ? 5000 : timeout,
			killSignal: 'SIGKILL',
			...(cleanup ? {} : { signal })
		});
		const [code, stdout, stderr] = await Promise.all([
			child.exited,
			new Response(child.stdout).text(),
			new Response(child.stderr).text()
		]);
		if (code !== 0) throw new Error(`${args.join(' ')} exited ${code}: ${stderr || stdout}`);
		return stdout.trim();
	}

	const wait = (ms: number) => sleep(ms, undefined, { signal });
	const shell = (...args: string[]) => run(['shell', ...args]);
	const cleanup = (...args: string[]) => run(['shell', ...args], true);
	const get = (name: Setting) => cleanup('settings', 'get', ...name.split(' '));
	const put = (name: MutatedSetting, value: string) =>
		shell('settings', 'put', ...name.split(' '), value);
	const restore = (name: MutatedSetting, value: string) =>
		!value || value === 'null'
			? cleanup('settings', 'delete', ...name.split(' '))
			: cleanup('settings', 'put', ...name.split(' '), value);

	async function snapshot() {
		const baseline = new Map<MutatedSetting, string>();
		for (const name of mutatedSettings) {
			signal.throwIfAborted();
			const value = await get(name);
			if (value && value !== 'null' && !/^-?\d+(?:\.\d+)?$/.test(value)) {
				throw new Error(`Invalid setting ${name}: ${value}`);
			}
			baseline.set(name, value);
		}
		const values = Object.fromEntries(baseline);
		for (const name of readOnlySettings) {
			signal.throwIfAborted();
			values[name] = await get(name);
		}
		return { baseline, values };
	}

	async function restoreBaseline(baseline: Map<MutatedSetting, string>) {
		const errors = [];
		for (const [name, value] of baseline) {
			try {
				await restore(name, value);
			} catch (error) {
				errors.push(error);
			}
		}
		for (const [name, value] of baseline) {
			try {
				const current = await get(name);
				if ((current || 'null') !== (value || 'null')) {
					errors.push(new Error(`${name}: expected ${value}, found ${current}`));
				}
			} catch (error) {
				errors.push(error);
			}
		}
		if (errors.length) {
			throw new Error('Device baseline restoration failed', { cause: new AggregateError(errors) });
		}
	}

	async function prepare() {
		await shell('input', 'keyevent', 'KEYCODE_WAKEUP');
		await put('global stay_on_while_plugged_in', '7');
		await shell('wm', 'dismiss-keyguard');
		if (!config['skip-install']) {
			await run(['install', '-r', config.apk]);
			await run(['install', '-r', '-t', config['test-apk']]);
		}
		const info = await shell('dumpsys', 'package', gallery);
		const flags = info.match(/^[ \t]*(?:pkgFlags|flags)=\[[^\]]*\]/gm);
		if (
			!info.includes(`Package [${gallery}]`) ||
			!flags ||
			flags.some((line) => /\bDEBUGGABLE\b/.test(line))
		) {
			throw new Error('Expected the installed, non-debuggable gallery release');
		}
		const result = await shell('cmd', 'package', 'compile', '-m', 'speed', '-f', gallery);
		if (/failure|error/i.test(result)) throw new Error(result);
		await put(animation, '1');
		const scroll = !config.jank && !config.idleOnly && config.scenario === 'scroll';
		if (config.delta) {
			await instrument('verifyRoute', 'squircle');
			await instrument('verifyRoute', 'rounded');
		} else {
			await instrument(scroll ? 'scrollSyntheticList' : 'verifyRoute');
		}
		// Disconnect UiAutomation before collecting frame times.
		await stop();
		await wait(300);
	}

	async function displaySize(): Promise<SwipeCoordinates> {
		const output = await shell('wm', 'size');
		const size = output.match(/^Override size:(.*)$/m) ?? output.match(/^Physical size:(.*)$/m);
		const dimensions = size?.[1]?.trim().match(/^([1-9]\d*)x([1-9]\d*)$/);
		if (!dimensions) throw new Error(`Cannot parse display dimensions from wm size: ${output}`);
		const w = Number(dimensions[1]);
		const h = Number(dimensions[2]);
		return swipeCoordinates(w, h, await shell('getevent', '-pl'));
	}

	let trackingId = 0;
	async function touchSwipe(node: string, gesture: Touch) {
		signal.throwIfAborted();
		trackingId = (trackingId % 65535) + 1;
		const writer = `dd of=${node} bs=24 status=none`;
		const up = touchPacket([EV_ABS, ABS_MT_TRACKING_ID, -1], [EV_KEY, BTN_TOUCH, 0]);
		const command = `printf 'R\\n' && exec ${writer}`;
		const child = Bun.spawn([config.adb, '-s', config.serial, 'shell', command], {
			stdin: 'pipe',
			stdout: 'pipe',
			stderr: 'inherit',
			timeout: 5000,
			killSignal: 'SIGKILL'
		});
		const stopWriter = () => {
			if (child.exitCode === null) child.kill('SIGKILL');
		};
		// Wait for the remote shell before timing moves, or startup can batch them together.
		const reader = child.stdout.getReader();
		signal.addEventListener('abort', stopWriter, { once: true });
		try {
			const { value } = await reader.read();
			signal.throwIfAborted();
			if (value?.[0] !== 'R'.charCodeAt(0)) throw new Error('Missing touchscreen ready marker');
		} catch (error) {
			stopWriter();
			await child.exited;
			throw error;
		} finally {
			// Once contact starts, cancellation must leave the pipe open for the release packet.
			signal.removeEventListener('abort', stopWriter);
			reader.releaseLock();
		}

		async function send(packet: Buffer) {
			if (child.exitCode !== null) throw new Error('Touchscreen writer exited early');
			await child.stdin.write(packet);
			await child.stdin.flush();
		}
		async function release() {
			try {
				await send(up);
				await child.stdin.end();
				const code = await child.exited;
				if (code !== 0) throw new Error(`Touchscreen writer exited ${code}`);
			} catch (error) {
				stopWriter();
				await child.exited;
				// A broken pipe may have left a contact down. Release it on a fresh connection.
				await run(['shell', writer], true, up);
				throw error;
			}
		}
		try {
			for (const packet of touchPackets(gesture, trackingId)) {
				await send(packet);
				await wait(8);
			}
		} finally {
			await release();
		}
	}

	async function swipePairs(count: number, { node, cx, bottom, top }: SwipeCoordinates) {
		async function swipe(from: number, to: number) {
			await touchSwipe(node, { x: cx, y: from, toY: to });
			await wait(700);
		}
		for (let i = 0; i < count; i++) {
			await swipe(bottom, top);
			await swipe(top, bottom);
		}
	}

	const uiTree = () => run(['shell', '-tt', 'uiautomator', 'dump', '/dev/tty']);

	async function volumeSweeps(size: SwipeCoordinates) {
		return sliderSweeps(sliderTrack(await uiTree(), 'Volume'), size);
	}

	async function sweep(node: string, sweeps: Touch[], settle = 500) {
		for (const gesture of sweeps) {
			await touchSwipe(node, gesture);
			await wait(settle);
		}
	}

	/** Finds the taps for a run, and leaves the route as it was. */
	async function tabTaps(size: SwipeCoordinates, settle: number): Promise<Touch[]> {
		function tap(tree: string, attribute: 'text' | 'content-desc', label: string): Touch {
			// The screen's title repeats the selected tab's label, above it.
			const bounds = galleryBounds(tree, attribute, label).sort((a, b) => b[1] - a[1])[0];
			if (!bounds) throw new Error(`Missing gallery bounds for ${label}`);
			const [left, top, right, bottom] = bounds;
			return {
				x: size.x(Math.round((left + right) / 2)),
				y: size.y(Math.round((top + bottom) / 2)),
				tapSteps: 2
			};
		}
		const tree = await uiTree();
		const glides = ['Schedules', 'Content', 'Schedules', 'TVs'].map((label) =>
			tap(tree, 'text', label)
		);
		const select = tap(tree, 'text', 'Select');
		await sweep(size.node, [select], settle);
		const clear = tap(await uiTree(), 'content-desc', 'Clear');
		await sweep(size.node, [clear], settle);
		return [...glides, select, clear];
	}

	async function activeMode() {
		const display = await shell('dumpsys', 'display');
		return (display.match(/^.*mActiveSfDisplayMode=.*$/m) ??
			display.match(/^.*mActiveMode=.*$/m) ??
			display.match(/^.*(?:mDisplayInfo=DisplayInfo|DisplayDeviceInfo).*$/m))?.[0]
			?.split('supportedModes')[0]
			?.trim();
	}

	async function refresh(rate: number) {
		await put('system peak_refresh_rate', `${rate}.0`);
		await put('system min_refresh_rate', `${rate}.0`);
		await wait(300);
		const mode = await activeMode();
		console.log(`${rate} Hz requested, ${mode ?? 'active mode unavailable'}`);
		return mode;
	}

	const stop = () => shell('am', 'force-stop', gallery);
	async function launch(jank: boolean, open?: string, corners = config.corners) {
		const output = await shell(
			'am',
			'start',
			'-W',
			'-n',
			`${gallery}/.MainActivity`,
			...Object.entries(routeExtras(config)).flatMap(([key, value]) => ['--es', key, value]),
			'--es',
			'corners',
			corners,
			'--ez',
			'jank',
			String(jank),
			...(open ? ['--es', 'open', open] : []),
			...(config.ime && !open ? ['--es', 'ime', 'true'] : []),
			...(config.toast ? ['--es', 'toast', config.toast] : [])
		);
		if (!/^Status: ok$/m.test(output)) throw new Error(output);
	}

	async function overlayWindow(open: boolean, closing = false) {
		const prefix = closing ? 'input keyevent KEYCODE_ESCAPE && sleep 0.16 && ' : '';
		const dump = await shell(`${prefix}dumpsys gfxinfo ${gallery} framestats`);
		const count = dump.match(/^\s*Window:/gm)?.length ?? 0;
		if (count !== (open ? 2 : 1))
			throw new Error(
				`Expected the overlay to be ${open ? 'open' : 'closed'}, found ${count} windows`
			);
		return dump;
	}

	async function overlayTargets(size: SwipeCoordinates): Promise<OverlayTargets> {
		if (!config.sheet) return { trigger: size.restart };
		// Locate controls before the run. UiAutomator disconnects after each dump.
		const center = async (text: string) => nodeCenter(await uiTree(), text);
		const trigger = size.y(await center(config.ime ? 'pair' : 'container'));
		if (config.ime) return { trigger };
		await touchSwipe(size.node, { x: size.cx, y: trigger, tapSteps: 12 });
		await wait(900);
		await overlayWindow(true);
		const header = await center('jellyfin');
		const density = await shell('wm', 'density');
		await touchSwipe(size.node, { x: size.cx, y: size.scrim, tapSteps: 2 });
		await wait(900);
		await overlayWindow(false);
		return { trigger, drag: sheetDrag(header, density, size.y) };
	}

	async function overlayRun(size: SwipeCoordinates, targets: OverlayTargets) {
		await reset();
		const stats = await overlayCycles(targets, config.ime, size, {
			touch: (gesture) => touchSwipe(size.node, gesture),
			wait,
			overlayWindow,
			keyboard: (state) =>
				waitForKeyboard(
					state,
					(timeout) => run(['shell', 'dumpsys', 'input_method'], false, undefined, timeout),
					wait
				)
		});
		const totals = await frames();
		return { ...totals, ...stats };
	}

	async function instrument(
		method: 'verifyRoute' | 'scrollSyntheticList' | 'animateMotionRoute',
		corners = config.corners
	) {
		const slowmo = method === 'animateMotionRoute' ? ['-e', 'slowmo', 'true'] : [];
		const output = await shell(
			'am',
			'instrument',
			'-w',
			'-e',
			'class',
			`${gallery}.GalleryDeployedPerfTest#${method}`,
			...Object.entries(routeExtras(config)).flatMap(([key, value]) => ['-e', key, value]),
			'-e',
			'corners',
			corners,
			...slowmo,
			`${gallery}.test/androidx.test.runner.AndroidJUnitRunner`
		);
		if (!output.includes('OK (1 test)') || output.includes('FAILURES!!!')) throw new Error(output);
		return output;
	}

	const reset = () => shell('dumpsys', 'gfxinfo', gallery, 'reset');
	async function frames(snapshot?: string, framestats = false) {
		const dump = await shell('dumpsys', 'gfxinfo', gallery, ...(framestats ? ['framestats'] : []));
		if (snapshot && !dump.includes('Total frames rendered:')) {
			const run = snapshot.match(/---RUN_START---(.*?)---RUN_END---/s)?.[1];
			if (!run) throw new Error('Missing recording frame stats');
			return parseGfxInfo(run);
		}
		return parseGfxInfo(dump);
	}

	return {
		run,
		wait,
		cleanup,
		put,
		restore,
		snapshot,
		restoreBaseline,
		prepare,
		displaySize,
		touchSwipe,
		swipePairs,
		volumeSweeps,
		sweep,
		tabTaps,
		overlayRun,
		overlayTargets,
		overlayWindow,
		activeMode,
		refresh,
		stop,
		launch,
		instrument,
		reset,
		frames
	};
}

type Device = ReturnType<typeof device>;

export function recordings(scenario: string) {
	if (scenario === 'media-list') return [{ file: 'media-list-normal.mp4', slowmo: false }];
	if (scenario === 'slider')
		return [
			{ file: 'slider-normal.mp4', slowmo: false },
			{ file: 'slider-slowmo.mp4', slowmo: true }
		];
	if (navTabsStyle(scenario))
		return [
			{ file: `${scenario}-normal.mp4`, slowmo: false },
			{ file: `${scenario}-slowmo.mp4`, slowmo: true }
		];
	return [
		{ file: 'scroll-normal.mp4', slowmo: false },
		{ file: 'motion-slowmo.mp4', slowmo: true }
	];
}

async function record(
	device: Device,
	out: string,
	{ file, slowmo }: ReturnType<typeof recordings>[number],
	originalScale: string,
	size: SwipeCoordinates,
	scenario: string
) {
	const slider = scenario === 'slider';
	const navTabs = navTabsStyle(scenario) !== undefined;
	// At a tenth of the speed the pill takes 4 s to come to rest.
	const settle = slowmo ? 4500 : 400;
	const seconds = slowmo ? (navTabs ? 45 : 12) : 10;
	const remote = `/data/local/tmp/palta-${file}`;
	const path = join(out, file);
	let snapshot: string | undefined;
	try {
		if (slowmo) await device.put(animation, '10');
		if (slider || navTabs || !slowmo) {
			await device.stop();
			await device.launch(false);
			await device.wait(600);
		}
		const sweeps = slider ? await device.volumeSweeps(size) : null;
		const taps = navTabs ? await device.tabTaps(size, settle) : null;
		await device.reset();
		async function dragSlider([out, back]: [HorizontalDrag, HorizontalDrag]) {
			if (slowmo) {
				// Held until the thumb has widened, which takes 1.6 s, then left to glide to the tap.
				await device.touchSwipe(size.node, { x: out.toX, y: out.y, tapSteps: 220 });
				await device.wait(4000);
				await device.sweep(size.node, [back]);
				await device.wait(1500);
			} else {
				await device.sweep(size.node, [out, back, out, back]);
			}
		}
		async function gesture() {
			try {
				await device.wait(200);
				if (sweeps) {
					await dragSlider(sweeps);
					return;
				}
				if (taps) {
					await device.sweep(size.node, taps, settle);
					return;
				}
				if (slowmo) return await device.instrument('animateMotionRoute');
				await device.swipePairs(2, size);
			} finally {
				await device.cleanup('pkill', '-2', 'screenrecord');
			}
		}
		const [recorder, test] = await Promise.allSettled([
			device.run(['shell', 'screenrecord', '--time-limit', String(seconds), remote]),
			gesture()
		]);
		if (test.status === 'rejected') throw test.reason;
		if (recorder.status === 'rejected') throw recorder.reason;
		snapshot = test.value;
		await device.run(['pull', remote, path]);
	} finally {
		try {
			await device.cleanup('rm', '-f', remote);
		} finally {
			if (slowmo) await device.restore(animation, originalScale);
		}
	}
	const gfxinfoFrames = (await device.frames(snapshot)).totalFrames;
	const mp4Frames = countMp4VideoFrames(await readFile(path));
	console.log(`${file}: ${mp4Frames} video frames, ${gfxinfoFrames} gallery frames`);
	return { file, mp4Frames, gfxinfoFrames, passed: mp4Frames > 0 && gfxinfoFrames > 0 };
}

function matchesRate(mode: string | undefined, rate: number) {
	const rates = mode?.matchAll(/\b(?:vsyncRate|peakRefreshRate)\s*=\s*(\d+(?:\.\d+)?)\b/g);
	if (!rates) return false;
	const values = Array.from(rates, (match) => Number(match[1]));
	return values.length > 0 && values.every((value) => Math.abs(value - rate) <= 1);
}

export function transitionBudget(
	scenario: string,
	rate: number,
	jankPercent: number | null,
	overlay?: ReturnType<typeof aggregateOverlays>
) {
	const mountP95 = 41.7;
	const jankPerCycle = 1.25;
	const percent = rate === 120 ? 1 : 0.5;
	const perCycle = (scenario === 'overlays' || scenario === 'sheet-ime') && overlay !== undefined;
	return {
		limits: {
			...(overlay ? { mountP95 } : {}),
			...(perCycle ? { jankPerCycle } : { jankPercent: percent })
		},
		checks: {
			...(overlay
				? {
						mountFrames: overlay.mountFrames,
						mountP95: overlay.mountP95 !== null && overlay.mountP95 <= mountP95
					}
				: {}),
			...(perCycle
				? { jankPerCycle: overlay.jankPerCycle !== null && overlay.jankPerCycle <= jankPerCycle }
				: { jankPercent: jankPercent !== null && jankPercent <= percent })
		}
	};
}

const motionSeconds = 10;

export function enoughFrames(
	scenario: string,
	rate: number,
	runs: ReturnType<typeof parseGfxInfo>[]
) {
	const scrollSeconds = 2;
	const minFrames =
		scenario === 'shadow-motion'
			? Math.floor(0.9 * rate * motionSeconds)
			: Math.floor(0.5 * rate * scrollSeconds);
	const minAppFrames = scenario === 'scroll' || scenario === 'squircle-delta' ? 1 : 100;
	return (
		runs.length > 0 &&
		runs.every(
			(run) =>
				run.totalFrames >= minFrames &&
				run.appFrameMs.length >= minAppFrames &&
				Object.values(run.gpuHistogram).some((count) => count > 0)
		)
	);
}

async function measure(device: Device, config: Config, rate: number, corners = config.corners) {
	const mode = await device.refresh(rate);
	const runs = [];
	const motion = config.scenario === 'shadow-motion';
	const overlays = config.scenario === 'overlays' || config.sheet;
	const modes = [mode];
	let overlay: ReturnType<typeof aggregateOverlays> | undefined;
	if (overlays) {
		const size = await device.displaySize();
		await device.stop();
		await device.launch(false);
		await device.wait(1000);
		const targets = await device.overlayTargets(size);
		for (let i = 0; i < config.runs; i++) {
			runs.push(await device.overlayRun(size, targets));
			modes.push(await device.activeMode());
		}
		overlay = aggregateOverlays(runs);
	} else if (motion) {
		try {
			for (let i = 0; i < config.runs; i++) {
				await device.stop();
				await device.launch(false);
				await device.wait(1000);
				await device.reset();
				await device.wait(motionSeconds * 1000);
				runs.push(await device.frames(undefined, true));
				modes.push(await device.activeMode());
			}
		} finally {
			await device.cleanup('am', 'force-stop', gallery);
		}
	} else {
		const size = await device.displaySize();
		await device.stop();
		await device.launch(config.jank, undefined, corners);
		await device.wait(600);
		// Located before the runs, since the dump itself makes the gallery draw.
		const sweeps = config.scenario === 'slider' ? await device.volumeSweeps(size) : null;
		const taps = navTabsStyle(config.scenario) ? await device.tabTaps(size, 400) : null;
		async function gestures(pairs: number) {
			if (sweeps) await device.sweep(size.node, sweeps);
			else if (taps) await device.sweep(size.node, taps, 400);
			else await device.swipePairs(pairs, size);
		}
		await gestures(1);
		await device.wait(300);
		for (let i = 0; i < config.runs; i++) {
			await device.reset();
			await gestures(2);
			runs.push(await device.frames(undefined, true));
			modes.push(await device.activeMode());
		}
	}
	const stats = aggregateHistograms(runs);
	const { totalFrames, p95, p99, gpuP95, gpuP99, legacyP95, legacyP99, jankPercent } = stats;
	const limits = rate === 120 ? { p95: 5.8, p99: 8.3 } : { p95: 12, p99: 16 };
	const transition = transitionBudget(config.scenario, rate, jankPercent, overlay);
	const checks = {
		activeMode: modes.every((sample) => matchesRate(sample, rate)),
		frames: enoughFrames(config.scenario, rate, runs),
		p95: p95 !== null && p95 <= limits.p95,
		p99: p99 !== null && p99 <= limits.p99,
		gpuP95: gpuP95 !== null && gpuP95 <= limits.p95,
		gpuP99: gpuP99 !== null && gpuP99 <= limits.p99,
		...transition.checks
	};
	const format = (ms: number | null) => ms?.toFixed(2) ?? '-';
	console.log(
		`${rate} Hz: ${totalFrames} frames, app p95/p99 ${format(p95)}/${format(p99)} ms, ` +
			`GPU p95/p99 ${format(gpuP95)}/${format(gpuP99)} ms, jank ${format(jankPercent)}%, ` +
			`legacy p95/p99 ${format(legacyP95)}/${format(legacyP99)} ms`
	);
	if (overlay) {
		console.log(
			`mount p95 ${format(overlay.mountP95)} ms, jank/cycle ${format(overlay.jankPerCycle)}`
		);
	}
	return {
		rate,
		mode,
		modes,
		...stats,
		...overlay,
		limits: config.delta ? {} : { ...limits, ...transition.limits },
		checks: config.delta ? { activeMode: checks.activeMode, frames: checks.frames } : checks
	};
}

async function main() {
	const config = options();
	const { scenario, route, jank, runs, out } = config;
	await mkdir(out, { recursive: true });
	const controller = new AbortController();
	const cancel = () => controller.abort();
	process.on('SIGINT', cancel);
	process.on('SIGTERM', cancel);
	const phone = device(config, controller.signal);
	const { baseline, values } = await phone.snapshot();
	await save(join(out, 'device-baseline.json'), values);
	try {
		await phone.prepare();
		const refresh = [];
		const budgets = [];
		if (config.idleOnly) {
			const mode = await phone.refresh(120);
			budgets.push({ name: '120 Hz activeMode', passed: matchesRate(mode, 120) });
		}
		let squircleDelta;
		if (config.delta) {
			const squircle = await measure(phone, config, 120, 'squircle');
			const rounded = await measure(phone, config, 120, 'rounded');
			squircleDelta = aggregateCornerDelta(squircle, rounded);
			for (const [mode, result] of Object.entries({ squircle, rounded })) {
				for (const [name, passed] of Object.entries(result.checks)) {
					budgets.push({ name: `${mode} 120 Hz ${name}`, passed });
				}
			}
			const app = squircleDelta.appP95DeltaMs?.toFixed(2) ?? '-';
			const gpu = squircleDelta.gpuP95DeltaMs?.toFixed(2) ?? '-';
			console.log(`Squircle vs Rounded P95 delta: app ${app} ms, GPU ${gpu} ms`);
		}
		for (const rate of config.idleOnly || config.delta ? [] : config.rates) {
			const result = await measure(phone, config, rate);
			refresh.push(result);
			for (const [name, passed] of Object.entries(result.checks)) {
				budgets.push({ name: `${rate} Hz ${name}`, passed });
			}
		}
		let idle = null;
		if (!config.delta && scenario !== 'shadow-motion' && config.idle > 0) {
			await phone.stop();
			await phone.launch(false, config.open);
			await phone.wait(1000);
			if (config.open && (route === 'overlays' || route === 'sheet'))
				await phone.overlayWindow(true);
			await phone.reset();
			await phone.wait(config.idle * 1000);
			const { totalFrames } = await phone.frames();
			idle = { seconds: config.idle, totalFrames, open: config.open, toast: config.toast };
			console.log(`Idle: ${totalFrames} frames in ${config.idle} s`);
			budgets.push({ name: 'idle', passed: totalFrames === 0 });
		}
		const videos = [];
		if (config.record) {
			const size = await phone.displaySize();
			await phone.refresh(config.refresh === '60' ? 60 : 120);
			for (const recording of recordings(scenario)) {
				const video = await record(
					phone,
					out,
					recording,
					baseline.get(animation) ?? 'null',
					size,
					scenario
				);
				videos.push(video);
				budgets.push({ name: video.file, passed: video.passed });
			}
		}
		const failed = budgets.filter((budget) => !budget.passed);
		await save(join(out, 'perf-summary.json'), {
			scenario,
			...routeExtras(config),
			corners: config.delta ? undefined : config.corners,
			squircleDelta,
			jank,
			runs,
			baseline: values,
			refresh,
			idle,
			videos,
			budgets,
			passed: !failed.length
		});
		if (failed.length) {
			console.error(`Failed: ${failed.map((item) => item.name).join(', ')}`);
			process.exitCode = 1;
		}
	} finally {
		await phone.restoreBaseline(baseline);
	}
	controller.signal.throwIfAborted();
	if (!process.exitCode) console.log('All budgets passed');
}

if (import.meta.main) await main();
