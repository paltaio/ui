import { describe, expect, test } from 'bun:test';
import {
	aggregateHistograms,
	aggregateOverlays,
	countMp4VideoFrames,
	parseFrameStats,
	parseGfxInfo
} from './perf.ts';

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
