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
	cx: number;
	bottom: number;
	top: number;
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

function parseAppFrames(output: string) {
	const appFrameMs: number[] = [];
	for (const [, section] of output.matchAll(/---PROFILEDATA---(.*?)---PROFILEDATA---/gs)) {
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
		if ([flagsIndex, inputIndex, queuedIndex, syncIndex, swapIndex, dequeueIndex].includes(-1))
			continue;
		for (const line of lines.slice(header + 1)) {
			const row = line.trim().split(',');
			const flags = frameValue(row[flagsIndex]);
			if (flags === null || (flags & 1n) !== 0n) continue;
			const inputStart = frameValue(row[inputIndex]);
			const syncQueued = frameValue(row[queuedIndex]);
			if (inputStart === null || syncQueued === null) continue;
			if (inputStart <= 0n || syncQueued < inputStart) continue;
			const syncStart = frameValue(row[syncIndex]);
			const swapBuffers = frameValue(row[swapIndex]);
			if (syncStart === null || swapBuffers === null) continue;
			if (syncStart < syncQueued || swapBuffers < syncStart) continue;
			const dequeue = frameValue(row[dequeueIndex]) ?? 0n;
			const ui = syncQueued - inputStart;
			const rt = swapBuffers - syncStart - dequeue;
			appFrameMs.push(Number(ui + (rt > 0n ? rt : 0n)) / 1e6);
		}
	}
	return appFrameMs;
}

export function parseGfxInfo(output: string) {
	const total = output.match(/^\s*Total frames rendered:\s*(\d+)/m);
	const jank = output.match(/^\s*Janky frames:\s*(\d+)/m);
	if (!total || (!jank && Number(total[1]) > 0)) throw new Error('Missing gfxinfo frame counts');
	return {
		totalFrames: Number(total[1]),
		jankyFrames: Number(jank?.[1] ?? 0),
		appFrameMs: parseAppFrames(output),
		gpuHistogram: parseHistogram(output.match(/^[ \t]*GPU HISTOGRAM:.*$/gm) ?? []),
		histogram: parseHistogram(output.match(/^[ \t]*HISTOGRAM:.*$/gm) ?? [])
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

function options() {
	const apkDir = join(import.meta.dirname, '../gallery/build/outputs/apk');
	const { values } = parseArgs({
		options: {
			serial: { type: 'string' },
			out: { type: 'string' },
			apk: { type: 'string', default: join(apkDir, 'release/gallery-release.apk') },
			'test-apk': {
				type: 'string',
				default: join(apkDir, 'androidTest/debug/gallery-debug-androidTest.apk')
			},
			scenario: { type: 'string', default: 'scroll' },
			route: { type: 'string', default: 'synthetic' },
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
	const { serial, out, refresh, route, scenario } = values;
	if (scenario !== 'scroll' && scenario !== 'shadow-motion')
		throw new Error('Expected --scenario scroll or shadow-motion');
	const motion = scenario === 'shadow-motion';
	if (motion && (refresh === '60' || values.record || values.jank))
		throw new Error('Shadow motion requires 120 Hz without --record or --jank');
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
	if (!values.idle || !Number.isFinite(idle) || idle < 0 || idle * 1000 > 2147483647) {
		throw new Error('Invalid idle interval');
	}
	return {
		...values,
		serial,
		out,
		runs,
		idle,
		route: motion ? 'primitives-motion' : route,
		rates: motion ? [120] : refresh === 'both' ? [120, 60] : [Number(refresh)]
	};
}

async function save(path: string, data: unknown) {
	const temp = `${path}.${process.pid}`;
	await writeFile(temp, JSON.stringify(data, null, 2) + '\n', { flush: true });
	await rename(temp, path);
}

function device(config: ReturnType<typeof options>, signal: AbortSignal) {
	async function run(args: string[], cleanup = false) {
		if (!cleanup) signal.throwIfAborted();
		const child = Bun.spawn([config.adb, '-s', config.serial, ...args], {
			stdout: 'pipe',
			stderr: 'pipe',
			timeout: cleanup ? 5000 : 120000,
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
		const scroll = !config.jank && config.scenario === 'scroll';
		await instrument(scroll ? 'scrollSyntheticList' : 'verifyRoute');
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
		return { cx: Math.round(w / 2), bottom: Math.round(h * 0.75), top: Math.round(h * 0.22) };
	}

	function swipePairs(count: number, { cx, bottom, top }: SwipeCoordinates) {
		const swipe = (from: number, to: number) =>
			`input swipe ${cx} ${from} ${cx} ${to} 100 && sleep 0.7`;
		const pair = `${swipe(bottom, top)} && ${swipe(top, bottom)}`;
		return shell(Array.from({ length: count }, () => pair).join(' && '));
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
	async function launch(jank: boolean) {
		const output = await shell(
			'am',
			'start',
			'-W',
			'-n',
			`${gallery}/.MainActivity`,
			'--es',
			'route',
			config.route,
			'--es',
			'appearance',
			config.appearance,
			'--ez',
			'jank',
			String(jank)
		);
		if (!/^Status: ok$/m.test(output)) throw new Error(output);
	}

	async function instrument(method: 'verifyRoute' | 'scrollSyntheticList' | 'animateMotionRoute') {
		const args =
			method === 'animateMotionRoute' ? ['-e', 'slowmo', 'true'] : ['-e', 'route', config.route];
		const output = await shell(
			'am',
			'instrument',
			'-w',
			'-e',
			'class',
			`${gallery}.GalleryDeployedPerfTest#${method}`,
			'-e',
			'appearance',
			config.appearance,
			...args,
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
		swipePairs,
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

async function record(
	device: Device,
	out: string,
	slowmo: boolean,
	originalScale: string,
	size: SwipeCoordinates
) {
	const file = slowmo ? 'motion-slowmo.mp4' : 'scroll-normal.mp4';
	const remote = `/data/local/tmp/palta-${file}`;
	const path = join(out, file);
	let snapshot: string | undefined;
	try {
		if (slowmo) {
			await device.put(animation, '10');
		} else {
			await device.stop();
			await device.launch(false);
			await device.wait(600);
		}
		await device.reset();
		async function gesture() {
			try {
				await device.wait(200);
				if (slowmo) return await device.instrument('animateMotionRoute');
				await device.swipePairs(2, size);
			} finally {
				await device.cleanup('pkill', '-2', 'screenrecord');
			}
		}
		const [recorder, test] = await Promise.allSettled([
			device.run(['shell', 'screenrecord', '--time-limit', slowmo ? '12' : '10', remote]),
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

async function measure(device: Device, config: ReturnType<typeof options>, rate: number) {
	const mode = await device.refresh(rate);
	const runs = [];
	const motion = config.scenario === 'shadow-motion';
	const motionSeconds = 10;
	const scrollSeconds = 3.2;
	const minFrames = motion
		? Math.floor(0.9 * rate * motionSeconds)
		: Math.floor(0.5 * rate * scrollSeconds);
	const minAppFrames = motion ? 100 : 1;
	const modes = [mode];
	if (motion) {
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
		await device.launch(config.jank);
		await device.wait(600);
		await device.swipePairs(1, size);
		await device.wait(300);
		for (let i = 0; i < config.runs; i++) {
			await device.reset();
			await device.swipePairs(2, size);
			runs.push(await device.frames(undefined, true));
			modes.push(await device.activeMode());
		}
	}
	const stats = aggregateHistograms(runs);
	const { totalFrames, p95, p99, gpuP95, gpuP99, legacyP95, legacyP99, jankPercent } = stats;
	const limits =
		rate === 120 ? { p95: 5.8, p99: 8.3, jankPercent: 1 } : { p95: 12, p99: 16, jankPercent: 0.5 };
	const checks = {
		activeMode: modes.every((sample) => matchesRate(sample, rate)),
		frames:
			totalFrames > 0 &&
			runs.every(
				(run) =>
					run.totalFrames >= minFrames &&
					run.appFrameMs.length >= minAppFrames &&
					Object.values(run.gpuHistogram).some((count) => count > 0)
			),
		p95: p95 !== null && p95 <= limits.p95,
		p99: p99 !== null && p99 <= limits.p99,
		gpuP95: gpuP95 !== null && gpuP95 <= limits.p95,
		gpuP99: gpuP99 !== null && gpuP99 <= limits.p99,
		jankPercent: jankPercent !== null && jankPercent <= limits.jankPercent
	};
	const format = (ms: number | null) => ms?.toFixed(2) ?? '-';
	console.log(
		`${rate} Hz: ${totalFrames} frames, app p95/p99 ${format(p95)}/${format(p99)} ms, ` +
			`GPU p95/p99 ${format(gpuP95)}/${format(gpuP99)} ms, jank ${format(jankPercent)}%, ` +
			`legacy p95/p99 ${format(legacyP95)}/${format(legacyP99)} ms`
	);
	return { rate, mode, modes, ...stats, limits, checks };
}

async function main() {
	const config = options();
	const { serial, scenario, route, jank, runs, out } = config;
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
		for (const rate of config.rates) {
			const result = await measure(phone, config, rate);
			refresh.push(result);
			for (const [name, passed] of Object.entries(result.checks)) {
				budgets.push({ name: `${rate} Hz ${name}`, passed });
			}
		}
		let idle = null;
		if (scenario === 'scroll' && config.idle > 0) {
			await phone.stop();
			await phone.launch(false);
			await phone.wait(1000);
			await phone.reset();
			await phone.wait(config.idle * 1000);
			const { totalFrames } = await phone.frames();
			idle = { seconds: config.idle, totalFrames };
			console.log(`Idle: ${totalFrames} frames in ${config.idle} s`);
			budgets.push({ name: 'idle', passed: totalFrames === 0 });
		}
		const videos = [];
		if (config.record) {
			const size = await phone.displaySize();
			await phone.refresh(config.refresh === '60' ? 60 : 120);
			for (const slowmo of [false, true]) {
				const video = await record(phone, out, slowmo, baseline.get(animation) ?? 'null', size);
				videos.push(video);
				budgets.push({ name: video.file, passed: video.passed });
			}
		}
		const failed = budgets.filter((budget) => !budget.passed);
		await save(join(out, 'perf-summary.json'), {
			serial,
			scenario,
			route,
			appearance: config.appearance,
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
