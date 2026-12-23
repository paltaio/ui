import { describe, expect, test } from 'bun:test';
import {
	aggregateCornerDelta,
	aggregateHistograms,
	aggregateOverlays,
	countMp4VideoFrames,
	enoughFrames,
	nodeCenter,
	options,
	overlayCycles,
	sheetDrag,
	sliderSweeps,
	sliderTrack,
	swipeCoordinates,
	touchPackets,
	parseFrameStats,
	parseGfxInfo,
	recordings,
	routeExtras,
	transitionBudget,
	waitForKeyboard
} from './perf.ts';

const config = (...args: string[]) => options(['--serial', 'test', '--out', 'results', ...args]);

describe('gfxinfo', () => {
	test('uses process histograms and frame times from both windows', async () => {
		const fixture = new URL('./fixtures/dialog-framestats.txt', import.meta.url);
		const dump = await Bun.file(fixture).text();
		const run = parseGfxInfo(dump);
		expect(run.totalFrames).toBe(272);
		expect(run.jankyFrames).toBe(0);
		expect(run.appFrameMs).toHaveLength(240);
		expect(Object.values(run.gpuHistogram).reduce((sum, count) => sum + count, 0)).toBe(272);
		expect(Object.values(run.histogram).reduce((sum, count) => sum + count, 0)).toBe(272);

		const stats = aggregateHistograms([run]);
		expect(stats.gpuP95).toBeCloseTo(3.904, 10);
		expect(stats.gpuP99).toBeCloseTo(4.32, 10);
		expect(stats.legacyP95).toBeCloseTo(6.558333333333333, 10);
		expect(stats.legacyP99).toBeCloseTo(7.14, 10);
		expect(stats.p95).toBeCloseTo(2.39779505, 10);
		expect(stats.p99).toBeCloseTo(2.83317575, 10);
	});

	test('reads a summary without profile data', () => {
		const summary = 'Total frames rendered: 4\nJanky frames: 1 (25.00%)\nHISTOGRAM: 5ms=3 18ms=1';
		expect(parseGfxInfo(summary)).toEqual({
			totalFrames: 4,
			jankyFrames: 1,
			appFrameMs: [],
			gpuHistogram: {},
			histogram: { 5: 3, 18: 1 }
		});
	});

	test('rejects a missing process total even when a window reports one', () => {
		const dump = 'Janky frames: 0\nProfile data in ms:\nWindow: Dialog\nTotal frames rendered: 1';
		expect(() => parseGfxInfo(dump)).toThrow('Missing gfxinfo frame counts');
	});

	test('rejects a missing process jank count even when a window reports one', () => {
		const dump = 'Total frames rendered: 1\nProfile data in ms:\nWindow: Dialog\nJanky frames: 0';
		expect(() => parseGfxInfo(dump)).toThrow('Missing gfxinfo frame counts');
	});
});

describe('overlay frames', () => {
	function profile(...rows: string[]) {
		return [
			'---PROFILEDATA---',
			'Flags,FrameCompleted,FrameDeadline,IntendedVsync',
			...rows,
			'---PROFILEDATA---'
		].join('\n');
	}

	test('measures only dialog mounts with ordered timestamps', () => {
		const activity = profile('1,40000000,30000000,10000000');
		const dialog = profile(
			'3,9007199294740993,0,9007199254740992',
			'2,9000000,8000000,7000000',
			'1,9000000,8000000,0',
			'1,9000000,8000000,9000001',
			'1,9000000,8000000,9000000',
			'1,9000000,8000000'
		);
		expect(parseFrameStats(activity + dialog).mountFrameMs).toEqual([40.000001, 0]);
	});

	test('counts flagged missed deadlines across both windows', () => {
		const activity = profile('1,11,10,0', '1,11,11,1', '3,9,0,1');
		const dialog = profile('3,12,10,1', '0,11,10,1', '1,9,10,1', '1,invalid,1,1');
		expect(parseFrameStats(activity + dialog).flaggedLateFrames).toBe(2);
	});

	test('counts repeated window history only once across cycles', () => {
		const seen = new Set<string>();
		const activity = profile('1,3000000,2000000,1000000');
		const mount = '1,6000000,5000000,3000000';
		parseFrameStats(activity + profile(mount), seen);
		const next = parseFrameStats(activity + profile(mount, '1,9000000,8000000,7000000'), seen);
		expect(next.mountFrameMs).toEqual([2]);
		expect(next.flaggedLateFrames).toBe(1);
	});

	test('pools mount latency and subtracts late frames before dividing by cycles', () => {
		const runs = [
			{ cycles: 2, jankyFrames: 5, flaggedLateFrames: 1, mountFrameMs: [40] },
			{ cycles: 1, jankyFrames: 1, flaggedLateFrames: 2, mountFrameMs: [10, 20] }
		];
		const stats = aggregateOverlays(runs);
		expect(stats.mountFrames).toBe(false);
		expect(stats.mountP95).toBeCloseTo(38);
		expect(stats.jankPerCycle).toBe(1);
		expect(aggregateOverlays(runs.slice(1)).jankPerCycle).toBe(0);
		expect(aggregateOverlays([]).jankPerCycle).toBeNull();
	});
});

describe('screenrecord MP4', () => {
	const recording = Bun.file(new URL('./fixtures/screenrecord-moov.mp4', import.meta.url));

	test('counts frames in the video track', async () => {
		expect(countMp4VideoFrames(await recording.bytes())).toBe(119);
	});

	test('rejects a truncated video sample table', async () => {
		const data = Buffer.from(await recording.arrayBuffer());
		const sizeOffset = data.indexOf('stsz') - 4;
		data.writeUInt32BE(data.readUInt32BE(sizeOffset) - 4, sizeOffset);
		expect(() => countMp4VideoFrames(data)).toThrow('Truncated video sample table');
	});

	test('rejects a recording without a video track', async () => {
		const data = Buffer.from(await recording.arrayBuffer());
		data.write('soun', data.indexOf('vide'));
		expect(() => countMp4VideoFrames(data)).toThrow('Missing MP4 video track');
	});

	test('rejects a box that extends past the end of the file', async () => {
		const data = Buffer.from(await recording.arrayBuffer());
		data.writeUInt32BE(data.length + 1, 0);
		expect(() => countMp4VideoFrames(data)).toThrow('Invalid MP4 box length');
	});
});

describe('sheet and toast measurements', () => {
	test('runs both sheet scenarios on the sheet route at 120 Hz', () => {
		for (const scenario of ['sheet', 'sheet-ime']) {
			expect(config('--scenario', scenario)).toMatchObject({
				route: 'sheet',
				ime: scenario === 'sheet-ime',
				open: 'container',
				idleOnly: false,
				rates: [120]
			});
			expect(() => config('--scenario', scenario, '--refresh', '60')).toThrow('120 Hz');
		}
	});

	test('selects a static specimen or tone and rejects conflicting launch extras', () => {
		expect(config('--route', 'sheet', '--open', 'network', '--idle', '7')).toMatchObject({
			route: 'sheet',
			open: 'network',
			idleOnly: true,
			idle: 7
		});
		expect(config('--toast', 'success')).toMatchObject({
			route: 'toast',
			toast: 'success',
			idleOnly: true,
			rates: [120]
		});
		expect(() => config('--route', 'sheet', '--open', 'unknown')).toThrow('specimen');
		expect(() => config('--toast', 'unknown')).toThrow('--toast');
		expect(() => config('--toast', 'info', '--open', 'container')).toThrow('--toast');
		expect(() => config('--toast', 'info', '--idle', '0')).toThrow('--idle');
	});

	test('maps the gallery header and 100 dp of travel into touchscreen coordinates', () => {
		const tree =
			'<node package="other" text="jellyfin" bounds="[0,0][60,80]"/>' +
			'<node text="jellyfin" package="io.palta.ui.gallery" bounds="[80,900][250,980]"/>';
		const header = nodeCenter(tree, 'jellyfin');
		expect(sheetDrag(header, 'Physical density: 400\nOverride density: 440', (y) => y * 2)).toEqual(
			[1880, 2430]
		);
		expect(() => nodeCenter(tree, 'pair')).toThrow('bounds');
		expect(() => sheetDrag(header, '', (y) => y)).toThrow('density');
	});

	test('scales the back edge and scrim on independent touchscreen axes', () => {
		const size = swipeCoordinates(
			1001,
			2001,
			[
				'add device 1: /dev/input/event8',
				'ABS_MT_POSITION_X : min 20, max 3020',
				'ABS_MT_POSITION_Y : min 15, max 4015',
				'INPUT_PROP_DIRECT'
			].join('\n')
		);
		expect(size.x(1000)).toBe(3020);
		expect(size.y(2000)).toBe(4015);
		expect(size.backEdge).toEqual([50, 860]);
		expect([size.cx, size.cy, size.scrim]).toEqual([1523, 2017, 335]);
	});

	test('moves only the horizontal axis for back and returns a vertical drag to its start', () => {
		const packets = Array.from(touchPackets({ x: 10, y: 1200, toX: 310 }, 1));
		const down = packets.shift();
		expect(down?.readInt32LE(2 * 24 + 20)).toBe(10);
		expect(down?.readInt32LE(3 * 24 + 20)).toBe(1200);
		expect(packets).toHaveLength(10);
		for (const [i, packet] of packets.entries()) {
			expect(packet.readUInt16LE(18)).toBe(53);
			expect(packet.readInt32LE(20)).toBe(10 + (i + 1) * 30);
		}
		const drag = Array.from(touchPackets({ x: 540, y: 900, toY: 1175, returnToStart: true }, 2));
		expect(drag[48]?.readUInt16LE(18)).toBe(54);
		expect(drag[48]?.readInt32LE(20)).toBe(1175);
		expect(drag[96]?.readInt32LE(20)).toBe(900);
		const tap = Array.from(touchPackets({ x: 540, y: 192, tapSteps: 2 }, 3));
		expect(tap.slice(1).map((packet) => packet.readInt32LE(20))).toEqual([192, 192]);
	});

	test('closes sheets by touch and dialogs over ten cycles', async () => {
		const size = { cx: 540, cy: 1200, backEdge: [10, 302] satisfies [number, number], scrim: 192 };
		for (const scenario of ['overlays', 'sheet', 'sheet-ime']) {
			const actions: unknown[] = [];
			const targets =
				scenario === 'sheet'
					? { trigger: 40, drag: [70, 345] satisfies [number, number] }
					: { trigger: 20 };
			const stats = await overlayCycles(targets, scenario === 'sheet-ime', size, {
				async touch(gesture) {
					actions.push(gesture);
				},
				async keyboard(state) {
					actions.push('keyboard ' + state);
				},
				async wait() {
					actions.push('wait');
				},
				async overlayWindow(open, closing) {
					actions.push([open, closing]);
					return '';
				}
			});
			const cycle: unknown[] = [{ x: 540, y: targets.trigger, tapSteps: 12 }, 'wait'];
			if (scenario === 'overlays') {
				cycle.push([true, true], 'wait');
			} else {
				cycle.push([true, false]);
				if (scenario === 'sheet-ime') {
					cycle.push('keyboard open', { x: 10, y: 1200, toX: 302 }, 'wait', 'keyboard closed');
				} else {
					cycle.push({ x: 540, y: 70, toY: 345, returnToStart: true }, 'wait');
				}
				cycle.push({ x: 540, y: 192, tapSteps: 2 }, 'wait', [true, false], 'wait');
			}
			cycle.push([false, undefined]);
			expect(stats.cycles).toBe(10);
			expect(actions).toEqual(Array(10).fill(cycle).flat());
		}
	});
});

describe('transition budgets', () => {
	test('gates short dialog transitions per cycle and sheet drags by jank percentage', () => {
		const measured = aggregateOverlays([
			{ cycles: 4, jankyFrames: 5, flaggedLateFrames: 0, mountFrameMs: [41.7, 41.7, 41.7, 41.7] }
		]);
		const slow = { ...measured, mountP95: 41.8, mountFrames: false, jankPerCycle: 1.26 };
		expect(transitionBudget('sheet', 120, 1.01, measured).checks).toEqual({
			mountFrames: true,
			mountP95: true,
			jankPercent: false
		});
		expect(transitionBudget('sheet', 120, 1, slow).checks).toEqual({
			mountFrames: false,
			mountP95: false,
			jankPercent: true
		});
		for (const scenario of ['overlays', 'sheet-ime']) {
			expect(transitionBudget(scenario, 120, 1.01, measured).checks).toEqual({
				mountFrames: true,
				mountP95: true,
				jankPerCycle: true
			});
			expect(transitionBudget(scenario, 120, 1, slow).checks).toEqual({
				mountFrames: false,
				mountP95: false,
				jankPerCycle: false
			});
		}
	});

	test('requires an explicit hidden keyboard before dismissing the sheet', async () => {
		let time = 0;
		const now = () => time;
		const wait = async (ms: number) => {
			time += ms;
		};
		const reports = ['mInputShown=true', '', 'mInputShown=false'];
		await waitForKeyboard('closed', async () => reports.shift() ?? '', wait, now);
		expect(time).toBe(200);
		await expect(
			waitForKeyboard('closed', async () => 'mInputShown=true', wait, now)
		).rejects.toThrow('Pair keyboard did not close');
	});

	test('waits for a delayed keyboard and stops at the deadline if it stays hidden', async () => {
		let time = 0;
		const now = () => time;
		const wait = async (ms: number) => {
			time += ms;
		};
		const probes: number[] = [];
		await waitForKeyboard(
			'open',
			async (remaining) => {
				probes.push(remaining);
				return time >= 200 ? 'mInputShown=true' : 'mInputShown=false';
			},
			wait,
			now
		);
		expect(probes).toEqual([2500, 2400, 2300]);
		time = 0;
		await expect(
			waitForKeyboard(
				'open',
				async (timeout) => {
					probes.push(timeout);
					time += 20;
					return 'mInputShown=trueish';
				},
				wait,
				now
			)
		).rejects.toThrow('Pair keyboard did not open');
		expect(Math.min(...probes)).toBe(1000);
		expect(time).toBe(2500);
		time = 0;
		const offline = async () => {
			throw new Error('disconnected');
		};
		await expect(waitForKeyboard('open', offline, wait, now)).rejects.toThrow('disconnected');
		await expect(
			waitForKeyboard(
				'open',
				async (remaining) => {
					time += remaining;
					throw new Error('read timed out');
				},
				wait,
				now
			)
		).rejects.toThrow('Pair keyboard did not open');
	});
});

describe('media route', () => {
	test('passes the bar style and tab to the route only when they are set', () => {
		const media = config('--route', 'media', '--nav-style', 'docked', '--tab', 'schedules');
		expect(media).toMatchObject({ scenario: 'scroll', rates: [120, 60] });
		expect(routeExtras(media)).toStrictEqual({
			route: 'media',
			appearance: 'carbon',
			navStyle: 'docked',
			tab: 'schedules'
		});
		expect(routeExtras(config('--appearance', 'paper'))).toStrictEqual({
			route: 'synthetic',
			appearance: 'paper'
		});
	});

	test('rejects an unknown bar style or tab', () => {
		expect(() => config('--nav-style', 'side')).toThrow('--nav-style docked or floating');
		expect(() => config('--tab', 'boxes')).toThrow('--tab tvs, content or schedules');
	});

	test('media-list scrolls the content tab at 120 Hz under a floating bar', () => {
		const media = (...args: string[]) => config('--scenario', 'media-list', ...args);
		expect(media()).toMatchObject({ idleOnly: false, rates: [120] });
		expect(routeExtras(media())).toStrictEqual({
			route: 'media',
			appearance: 'carbon',
			navStyle: 'floating',
			tab: 'content'
		});
		expect(media('--nav-style', 'docked').navStyle).toBe('docked');
		expect(media('--record').record).toBe(true);
		expect(() => media('--refresh', '60')).toThrow('120 Hz');
		expect(() => media('--jank')).toThrow('--jank');
	});

	test('media-list needs 100 app frames in every run and scroll needs one', () => {
		const run = (appFrames: number) => ({
			totalFrames: 240,
			jankyFrames: 0,
			appFrameMs: Array<number>(appFrames).fill(2),
			gpuHistogram: { 2: 240 },
			histogram: { 5: 240 }
		});
		expect(enoughFrames('media-list', 120, [run(100), run(100)])).toBe(true);
		expect(enoughFrames('media-list', 120, [run(200), run(99)])).toBe(false);
		expect(enoughFrames('scroll', 120, [run(1)])).toBe(true);
	});

	test('records media-list at normal speed only and scroll with its slow-motion route', () => {
		expect(recordings('media-list')).toEqual([{ file: 'media-list-normal.mp4', slowmo: false }]);
		expect(recordings('scroll')).toEqual([
			{ file: 'scroll-normal.mp4', slowmo: false },
			{ file: 'motion-slowmo.mp4', slowmo: true }
		]);
	});
});

describe('slider', () => {
	test('drags on the controls route at 120 Hz and can record', () => {
		const slider = (...args: string[]) => config('--scenario', 'slider', ...args);
		expect(slider()).toMatchObject({ route: 'controls', idleOnly: false, rates: [120] });
		expect(slider('--record').record).toBe(true);
		expect(() => slider('--open', 'container')).toThrow('--open');
	});

	test('records at normal speed and in slow motion', () => {
		expect(recordings('slider')).toEqual([
			{ file: 'slider-normal.mp4', slowmo: false },
			{ file: 'slider-slowmo.mp4', slowmo: true }
		]);
	});

	test('finds the track by the description of the gallery slider', () => {
		const tree =
			'<node package="io.palta.ui.gallery" text="Volume" content-desc="" bounds="[44,500][300,550]"/>' +
			'<node package="other" text="" content-desc="Volume" bounds="[0,0][1080,80]"/>' +
			'<node package="io.palta.ui.gallery" text="" content-desc="Volume limit" bounds="[44,1500][1036,1720]"/>' +
			'<node content-desc="Volume" package="io.palta.ui.gallery" text="" bounds="[44,600][1036,820]"/>';
		// The track's middle is 56 dp down the 80 dp row.
		expect(sliderTrack(tree, 'Volume')).toEqual({ y: 754, left: 44, right: 1036 });
		expect(() => sliderTrack(tree, 'Brightness')).toThrow('Brightness');
	});

	test('sweeps out and back along the track with at least 600 ms of contact each', () => {
		const sweeps = sliderSweeps(
			{ y: 754, left: 40, right: 1040 },
			{ x: (pixel) => pixel * 10, y: (pixel) => pixel * 2 }
		);
		expect(sweeps).toMatchObject([
			{ x: 2400, y: 1508, toX: 8900 },
			{ x: 8900, y: 1508, toX: 1900 }
		]);
		for (const sweep of sweeps) {
			// The first packet is the touch down, and one move follows every 8 ms.
			const moves = Array.from(touchPackets(sweep, 1)).slice(1);
			expect(moves.length * 8).toBeGreaterThanOrEqual(600);
		}
	});
});

describe('nav tabs', () => {
	const scenarios = [
		['nav-tabs-docked', 'docked'],
		['nav-tabs-floating', 'floating']
	] as const;

	test('opens the media route on the TVs tab in the bar style it names, at 120 Hz', () => {
		for (const [scenario, navStyle] of scenarios) {
			const tabs = (...args: string[]) => config('--scenario', scenario, ...args);
			expect(tabs()).toMatchObject({ idleOnly: false, rates: [120] });
			expect(routeExtras(tabs())).toStrictEqual({
				route: 'media',
				appearance: 'carbon',
				navStyle,
				tab: 'tvs'
			});
			expect(tabs('--record').record).toBe(true);
		}
	});

	test('records each bar style at normal speed and in slow motion', () => {
		for (const [scenario] of scenarios) {
			expect(recordings(scenario)).toEqual([
				{ file: `${scenario}-normal.mp4`, slowmo: false },
				{ file: `${scenario}-slowmo.mp4`, slowmo: true }
			]);
		}
	});
});

describe('corner benchmark', () => {
	test('accepts only the two plane fills', () => {
		expect(config().corners).toBe('squircle');
		expect(config('--corners', 'rounded').corners).toBe('rounded');
		expect(config('--corners', 'squircle').corners).toBe('squircle');
		expect(() => config('--corners', 'square')).toThrow('--corners');
	});

	test('squircle-delta fixes the route, rate and run count and rejects other options', () => {
		const delta = (...args: string[]) => config('--scenario', 'squircle-delta', ...args);
		expect(delta()).toMatchObject({ route: 'squircle-ab', rates: [120], runs: 10 });
		expect(() => delta('--refresh', '60')).toThrow('120 Hz');
		expect(() => delta('--record')).toThrow('without --record');
		expect(() => delta('--jank')).toThrow('or --jank');
		expect(() => delta('--runs', '9')).toThrow('10 runs per mode');
		expect(() => delta('--route', 'synthetic')).toThrow('both modes on squircle-ab');
		expect(() => delta('--corners', 'rounded')).toThrow('without --open or --corners');
		expect(() => delta('--open', 'pair')).toThrow('without --open');
		expect(() => delta('--toast', 'info')).toThrow('--toast');
	});

	test('subtracts rounded P95 from squircle P95 and preserves missing samples', () => {
		const squircle = { p95: 8, gpuP95: 3 };
		const rounded = { p95: 6, gpuP95: 4 };
		expect(aggregateCornerDelta(squircle, rounded)).toEqual({
			squircle,
			rounded,
			appP95DeltaMs: 2,
			gpuP95DeltaMs: -1
		});
		expect(aggregateCornerDelta({ p95: null, gpuP95: 3 }, { p95: 6, gpuP95: null })).toMatchObject({
			appP95DeltaMs: null,
			gpuP95DeltaMs: null
		});
	});
});
