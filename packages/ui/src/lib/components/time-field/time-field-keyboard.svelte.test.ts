import { tick } from 'svelte';
import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { start } from '../shared.test.utils.js';
import TimeFieldHarness from './TimeFieldHarness.test.svelte';
import { focused, input, key, periods, segment, shown, type } from './time-field.test.utils.js';
import type { Part } from './clock.js';

/**
 * Pastes `text` into a segment from the clipboard, as the browser does, and returns whether the
 * paste was prevented. A synthetic paste event carries no data in Firefox.
 */
async function paste(part: Part, text: string) {
	const source = document.createElement('textarea');
	source.value = text;
	document.body.append(source);
	source.focus();
	source.select();
	await userEvent.copy();
	source.remove();

	segment(part).focus();
	let prevented: boolean | null = null;
	const record = (event: Event) => (prevented = event.defaultPrevented);
	document.addEventListener('paste', record);
	await userEvent.paste();
	document.removeEventListener('paste', record);
	await tick();
	return prevented;
}

test('on a 12-hour clock 0130a and 1:30a give 01:30 and 9:30p gives 21:30', async () => {
	const cases = [
		['0130a', '01:30', ['01', '30', 'AM']],
		['1:30a', '01:30', ['01', '30', 'AM']],
		['9:30p', '21:30', ['09', '30', 'PM']]
	] as const;
	for (const [text, value, want] of cases) {
		const onValueChange = vi.fn();
		const { unmount } = await render(TimeFieldHarness, { onValueChange });
		segment('hour').focus();
		await type(text);

		expect(shown(), text).toEqual(want);
		expect(onValueChange, text).toHaveBeenLastCalledWith(value);
		expect(focused(), text).toBe('dayPeriod');
		await unmount();
	}
});

test('on 24 hours 9:5 gives 09:05 with the minute waiting, and 2015 waits after the 2', async () => {
	const onValueChange = vi.fn();
	const { unmount } = await render(TimeFieldHarness, { hourCycle: 24, onValueChange });
	segment('hour').focus();
	await type('9:5');

	expect(shown()).toEqual(['09', '05']);
	expect(focused()).toBe('minute');
	expect(onValueChange).toHaveBeenLastCalledWith('09:05');
	await type('9');
	expect(shown()).toEqual(['09', '59']);
	expect(focused()).toBe('minute');
	await unmount();

	await render(TimeFieldHarness, { hourCycle: 24, onValueChange });
	segment('hour').focus();
	await type('2');
	expect(focused()).toBe('hour');
	await type('015');
	expect(shown()).toEqual(['20', '15']);
	expect(onValueChange).toHaveBeenLastCalledWith('20:15');
});

test('a digit that would pass the maximum starts the segment over with that digit', async () => {
	await render(TimeFieldHarness);
	segment('hour').focus();
	await type('13');

	expect(shown()).toEqual(['03', '(--)', '(AM)']);
});

test('on a 12-hour clock a first 0 waits and leaves the hour, a second 0 starts over', async () => {
	const onValueChange = vi.fn();
	const { unmount } = await render(TimeFieldHarness, { value: '09:30', onValueChange });
	segment('hour').focus();

	await type('0');
	expect([segment('hour').textContent, focused()]).toEqual(['09', 'hour']);
	await type('0');
	expect([segment('hour').textContent, focused()]).toEqual(['09', 'hour']);
	expect(onValueChange).not.toHaveBeenCalled();
	await type('1');
	expect([segment('hour').textContent, focused()]).toEqual(['01', 'hour']);
	expect(onValueChange).toHaveBeenLastCalledWith('01:30');

	await unmount();

	await render(TimeFieldHarness, { value: '09:30', onValueChange });
	segment('hour').focus();
	await type('07');
	expect([segment('hour').textContent, focused()]).toEqual(['07', 'minute']);
	expect(onValueChange).toHaveBeenLastCalledWith('07:30');
});

test('a period or a white space after a digit moves on, as a colon does', async () => {
	for (const literal of ['.', ' ', '\u3000']) {
		const { unmount } = await render(TimeFieldHarness, { hourCycle: 24 });
		segment('hour').focus();
		await type(`1${literal}3`);

		expect(shown(), JSON.stringify(literal)).toEqual(['01', '03']);
		expect(focused()).toBe('minute');
		await unmount();
	}
});

test('focus on a segment starts its typing over', async () => {
	await render(TimeFieldHarness, { hourCycle: 24 });
	segment('hour').focus();
	await type('1');
	segment('minute').focus();
	segment('hour').focus();
	await type('5');

	expect(shown()).toEqual(['05', '(--)']);
	expect(focused()).toBe('minute');
});

test('a step empties the typing of its segment: 1, Up, 3 on 24 hours gives 3', async () => {
	await render(TimeFieldHarness, { hourCycle: 24 });
	segment('hour').focus();
	await type('1');
	await key('ArrowUp');
	expect(segment('hour').textContent).toBe('02');
	await type('3');

	expect(segment('hour').textContent).toBe('03');
	expect(focused()).toBe('minute');
});

test('Up and Down step one segment and wrap inside it: the hour inside its day period, the minute without the hour', async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(TimeFieldHarness, { value: '23:00', onValueChange });
	segment('hour').focus();

	for (const [name, text, value] of [
		['ArrowUp', '12', '12:00'],
		['ArrowUp', '01', '13:00'],
		['ArrowDown', '12', '12:00'],
		['ArrowDown', '11', '23:00']
	]) {
		await key(name);
		expect(shown(), `hour ${name} to ${text}`).toEqual([text, '00', 'PM']);
		expect(onValueChange).toHaveBeenLastCalledWith(value);
	}

	await rerender({ value: '09:59' });
	segment('minute').focus();
	await key('ArrowUp');
	expect(shown()).toEqual(['09', '00', 'AM']);
	expect(onValueChange).toHaveBeenLastCalledWith('09:00');
	await key('ArrowDown');
	expect(onValueChange).toHaveBeenLastCalledWith('09:59');

	segment('dayPeriod').focus();
	await key('ArrowUp');
	expect(shown()).toEqual(['09', '59', 'PM']);
	expect(onValueChange).toHaveBeenLastCalledWith('21:59');
	await key('ArrowDown');
	expect(onValueChange).toHaveBeenLastCalledWith('09:59');
});

test('Page Up and Page Down step the hour by 2 and the minute to the next multiple of 15, wrapping', async () => {
	const onValueChange = vi.fn();
	const { rerender, unmount } = await render(TimeFieldHarness, {
		hourCycle: 24,
		value: '23:50',
		onValueChange
	});
	segment('hour').focus();
	await key('PageUp');
	expect(onValueChange).toHaveBeenLastCalledWith('01:50');
	await key('PageDown');
	expect(onValueChange).toHaveBeenLastCalledWith('23:50');

	segment('minute').focus();
	for (const [name, value] of [
		['PageUp', '23:00'],
		['PageUp', '23:15'],
		['PageUp', '23:30'],
		['PageDown', '23:15']
	]) {
		await key(name);
		expect(onValueChange, name).toHaveBeenLastCalledWith(value);
	}
	await rerender({ value: '23:07' });
	segment('minute').focus();
	await key('PageDown');
	expect(onValueChange).toHaveBeenLastCalledWith('23:00');
	await key('PageDown');
	expect(onValueChange).toHaveBeenLastCalledWith('23:45');
	await unmount();

	await render(TimeFieldHarness, { value: '23:00', onValueChange });
	segment('hour').focus();
	await key('PageUp');
	expect(shown()).toEqual(['01', '00', 'PM']);
	expect(onValueChange).toHaveBeenLastCalledWith('13:00');
	segment('dayPeriod').focus();
	await key('PageDown');
	expect(onValueChange).toHaveBeenLastCalledWith('01:00');
});

test('on a 12-hour clock Home and End set 12 and 11 inside the day period, 00 and 59, and the two periods', async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(TimeFieldHarness, { value: '15:30', onValueChange });
	const steps: [Part, string, string][] = [
		['hour', 'Home', '12:30'],
		['hour', 'End', '23:30'],
		['minute', 'Home', '23:00'],
		['minute', 'End', '23:59'],
		['dayPeriod', 'Home', '11:59'],
		['dayPeriod', 'End', '23:59']
	];
	for (const [part, name, value] of steps) {
		segment(part).focus();
		await key(name);
		expect(onValueChange, `${part} ${name}`).toHaveBeenLastCalledWith(value);
	}

	await rerender({ value: '03:30' });
	segment('hour').focus();
	await key('Home');
	expect(shown()).toEqual(['12', '30', 'AM']);
	expect(onValueChange).toHaveBeenLastCalledWith('00:30');
	await key('End');
	expect(onValueChange).toHaveBeenLastCalledWith('11:30');
});

test('a key on an empty segment fills it with its first value without stepping and leaves the others empty', async () => {
	const onValueChange = vi.fn();
	await render(TimeFieldHarness, { onValueChange });

	segment('hour').focus();
	await key('ArrowDown');
	expect(shown()).toEqual(['12', '(--)', '(AM)']);
	segment('minute').focus();
	await key('PageUp');
	expect(shown()).toEqual(['12', '00', '(AM)']);
	expect(onValueChange).not.toHaveBeenCalled();
	segment('dayPeriod').focus();
	await key('ArrowUp');
	expect(shown()).toEqual(['12', '00', 'AM']);
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('00:00');
});

test('Backspace and Delete remove the last digit shown unpadded, and Backspace on an empty segment goes back', async () => {
	const onValueChange = vi.fn();
	const { unmount } = await render(TimeFieldHarness, {
		hourCycle: 24,
		value: '09:30',
		onValueChange
	});
	segment('minute').focus();
	await key('Backspace');
	expect(shown()).toEqual(['09', '03']);
	expect(onValueChange).toHaveBeenLastCalledWith('09:03');
	await type('5');
	expect(onValueChange).toHaveBeenLastCalledWith('09:35');
	await key('Backspace');
	await key('Backspace');
	expect(shown()).toEqual(['09', '(--)']);
	expect(onValueChange).toHaveBeenLastCalledWith('');
	await key('Backspace');
	expect(focused()).toBe('hour');
	await key('Backspace');
	expect(shown()).toEqual(['(--)', '(--)']);
	await unmount();

	const echo = await render(TimeFieldHarness, { value: '09:30', onValueChange });
	segment('hour').focus();
	await key('Backspace');
	expect(shown()).toEqual(['(--)', '30', 'AM']);
	expect(onValueChange).toHaveBeenLastCalledWith('');
	await echo.unmount();

	await render(TimeFieldHarness, { value: '12:30', onValueChange });
	segment('hour').focus();
	await key('Backspace');
	expect(onValueChange).toHaveBeenLastCalledWith('13:30');
	segment('minute').focus();
	await key('Delete');
	expect(shown()).toEqual(['01', '03', 'PM']);
	segment('dayPeriod').focus();
	await key('Delete');
	expect(shown()).toEqual(['01', '03', '(AM)']);
	expect(onValueChange).toHaveBeenLastCalledWith('');
});

test('a soft keyboard deletion from beforeinput removes a digit as Backspace and Delete do', async () => {
	const onValueChange = vi.fn();
	await render(TimeFieldHarness, { hourCycle: 24, value: '09:30', onValueChange });
	segment('minute').focus();

	await input('deleteContentBackward');
	expect(shown()).toEqual(['09', '03']);
	expect(onValueChange).toHaveBeenLastCalledWith('09:03');
	await input('deleteContentForward');
	expect(shown()).toEqual(['09', '(--)']);
	expect(onValueChange).toHaveBeenLastCalledWith('');
});

test('the day period takes a letter: p and a in en, 오 then 후 in ko, and p in ko as the 12:00 name', async () => {
	const onValueChange = vi.fn();
	const en = await render(TimeFieldHarness, { value: '09:30', onValueChange });
	segment('dayPeriod').focus();
	await type('p');
	expect(onValueChange).toHaveBeenLastCalledWith('21:30');
	await type('A');
	expect(onValueChange).toHaveBeenLastCalledWith('09:30');
	await en.unmount();

	const ko = await render(TimeFieldHarness, { locale: 'ko' });
	segment('dayPeriod').focus();
	await type('오');
	expect(shown()).toEqual(['오전', '(--)', '(--)']);
	expect(focused()).toBe('dayPeriod');
	await type('후');
	expect(shown()).toEqual(['오후', '(--)', '(--)']);
	expect(focused()).toBe('hour');
	await ko.unmount();

	await render(TimeFieldHarness, { locale: 'ko' });
	segment('dayPeriod').focus();
	await type('p3');
	expect(shown()).toEqual(['오후', '03', '(--)']);
	expect(focused()).toBe('minute');
});

test('a whole time in one insertText on the hour, as dictation sends it, fills every segment', async () => {
	const onValueChange = vi.fn();
	await render(TimeFieldHarness, { onValueChange });
	segment('hour').focus();
	await input('insertText', '9:30 pm');

	expect(shown()).toEqual(['09', '30', 'PM']);
	expect(onValueChange).toHaveBeenLastCalledWith('21:30');
});

test('a letter that starts a day period name sets that name before a and p are read as AM and PM', async () => {
	// lt names both periods with a p: p matches both names, which sets the 00:00 name.
	const [midnight, noon] = periods('lt');
	const collator = new Intl.Collator('lt', { sensitivity: 'base' });
	for (const name of [midnight, noon]) expect(collator.compare(name.slice(0, 1), 'p')).toBe(0);

	await render(TimeFieldHarness, { locale: 'lt', hourCycle: 12 });
	segment('dayPeriod').focus();
	await type('p');

	expect(segment('dayPeriod').textContent).toBe(midnight);
	expect(segment('dayPeriod').hasAttribute('data-placeholder')).toBe(false);
});

test('the locale digits and the fullwidth digits type, and the segments show the locale digits', async () => {
	const onValueChange = vi.fn();
	const digits = new Intl.NumberFormat('ar-EG');
	const [nine, three, zero] = [9, 3, 0].map((digit) => digits.format(digit));
	const { unmount } = await render(TimeFieldHarness, { locale: 'ar-EG', onValueChange });
	const [, pm] = periods('ar-EG');

	segment('hour').focus();
	await type(nine);
	expect(focused()).toBe('minute');
	await type('30');
	await type(pm);
	expect(shown()).toEqual([`${zero}${nine}`, `${three}${zero}`, pm]);
	expect(onValueChange).toHaveBeenLastCalledWith('21:30');
	segment('minute').focus();
	await type(`${three}${three}`);
	expect(onValueChange).toHaveBeenLastCalledWith('21:33');
	await unmount();

	await render(TimeFieldHarness, { hourCycle: 24, onValueChange });
	segment('hour').focus();
	await type('０９３０');
	expect(shown()).toEqual(['09', '30']);
	expect(onValueChange).toHaveBeenLastCalledWith('09:30');
});

test('a partial time keeps the value empty and stays shown when focus leaves', async () => {
	const onValueChange = vi.fn();
	await render(TimeFieldHarness, { onValueChange });
	segment('hour').focus();
	await type('930');

	expect(shown()).toEqual(['09', '30', '(AM)']);
	await start().click();
	expect(shown()).toEqual(['09', '30', '(AM)']);
	expect(onValueChange).not.toHaveBeenCalled();

	segment('dayPeriod').focus();
	await type('a');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('09:30');
});

test('a paste of a whole time sets every segment, with a day period, the locale digits or fullwidth digits', async () => {
	const onValueChange = vi.fn();
	const twelve = await render(TimeFieldHarness, { onValueChange });
	const cases = [
		['14:05', '14:05', ['02', '05', 'PM']],
		[' 9.30 ', '09:30', ['09', '30', 'AM']],
		['2:15 pm', '14:15', ['02', '15', 'PM']],
		['pm3:15', '15:15', ['03', '15', 'PM']],
		['12:00\u00A0A', '00:00', ['12', '00', 'AM']],
		['AM 12:30', '00:30', ['12', '30', 'AM']],
		['１４:０５', '14:05', ['02', '05', 'PM']]
	] as const;
	for (const [text, value, want] of cases) {
		await paste('minute', text);
		expect(shown(), text).toEqual(want);
		expect(onValueChange, text).toHaveBeenLastCalledWith(value);
	}
	await twelve.unmount();

	const hours24 = await render(TimeFieldHarness, { hourCycle: 24, onValueChange });
	await paste('hour', '2:15 PM');
	expect(shown()).toEqual(['14', '15']);
	await hours24.unmount();

	const digits = new Intl.NumberFormat('ar-EG');
	const [, pm] = periods('ar-EG');
	await render(TimeFieldHarness, { locale: 'ar-EG', onValueChange });
	await paste('hour', `${digits.format(9)}:${digits.format(3)}${digits.format(0)} ${pm}`);
	expect(onValueChange).toHaveBeenLastCalledWith('21:30');
});

test('a paste that is no whole time is prevented and changes nothing', async () => {
	const onValueChange = vi.fn();
	await render(TimeFieldHarness, { value: '09:30', onValueChange });
	for (const text of ['soon', '25:00', '13:00 pm', '0:30 am', '9', '9:3', '09:30:00', '9:30 xm']) {
		expect(await paste('hour', text), JSON.stringify(text)).toBe(true);
		expect(shown(), JSON.stringify(text)).toEqual(['09', '30', 'AM']);
	}
	expect(onValueChange).not.toHaveBeenCalled();
});

test('on the minute a composition is typed at compositionend, which writes the text back', async () => {
	const onValueChange = vi.fn();
	await render(TimeFieldHarness, { hourCycle: 24, value: '09:30', onValueChange });
	const minute = segment('minute');
	minute.focus();

	minute.dispatchEvent(new CompositionEvent('compositionstart', { data: '', bubbles: true }));
	for (const data of ['４', '４５']) {
		minute.textContent = `30${data}`;
		minute.dispatchEvent(
			new InputEvent('input', { inputType: 'insertCompositionText', data, bubbles: true })
		);
		await tick();
	}
	expect(minute.getAttribute('aria-valuenow')).toBe('30');
	expect(onValueChange).not.toHaveBeenCalled();
	minute.dispatchEvent(new CompositionEvent('compositionend', { data: '４５', bubbles: true }));
	await tick();
	expect(minute.textContent).toBe('45');
	expect(onValueChange).toHaveBeenLastCalledWith('09:45');
	const calls = onValueChange.mock.calls.length;

	minute.dispatchEvent(new CompositionEvent('compositionstart', { data: '', bubbles: true }));
	minute.textContent = '45あ';
	minute.dispatchEvent(
		new InputEvent('input', { inputType: 'insertCompositionText', data: 'あ', bubbles: true })
	);
	minute.dispatchEvent(new CompositionEvent('compositionend', { data: 'あ', bubbles: true }));
	await tick();
	expect(minute.textContent).toBe('45');
	expect(onValueChange).toHaveBeenCalledTimes(calls);
});

test('on the day period a composition input is matched at once and its text written back', async () => {
	const onValueChange = vi.fn();
	await render(TimeFieldHarness, { value: '09:30', onValueChange });
	const period = segment('dayPeriod');
	period.focus();

	period.dispatchEvent(new CompositionEvent('compositionstart', { data: '', bubbles: true }));
	period.textContent = 'AMp';
	period.dispatchEvent(
		new InputEvent('input', { inputType: 'insertCompositionText', data: 'p', bubbles: true })
	);
	await tick();
	expect(period.textContent).toBe('PM');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('21:30');
});

test('a beforeinput with no edit of its own is prevented and changes nothing', async () => {
	const onValueChange = vi.fn();
	await render(TimeFieldHarness, { value: '09:30', onValueChange });
	segment('hour').focus();
	for (const inputType of [
		'insertParagraph',
		'insertLineBreak',
		'historyUndo',
		'historyRedo',
		'insertFromDrop',
		'insertFromPaste',
		'deleteByCut',
		'insertCompositionText'
	]) {
		const event = await input(inputType, inputType === 'insertCompositionText' ? '5' : null);
		expect(event.defaultPrevented, inputType).toBe(true);
		expect(shown(), inputType).toEqual(['09', '30', 'AM']);
		expect(focused(), inputType).toBe('hour');
	}
	expect(onValueChange).not.toHaveBeenCalled();
});
