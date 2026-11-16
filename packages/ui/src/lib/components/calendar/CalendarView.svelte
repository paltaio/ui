<!--
@component
The root and the months of a `Calendar` or a `RangeCalendar`, drawn from their state.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { monthGrid } from '../../dates/days.js';
	import { dayName, dayNumber, monthTitle, weekdayNames } from '../../dates/names.js';
	import { iconChevron } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import type { CalendarState, DayState } from './calendar-state.svelte.js';
	import './calendar.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
		calendar: CalendarState;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		calendar,
		class: className,
		ref = $bindable(null),
		onclick,
		onkeydown,
		onpointerover,
		onpointerleave,
		...rest
	}: Props = $props();

	const uid = $props.id();
	const config = getConfig();
	const hintId = `${uid}-hint`;
	const named = $derived(rest['aria-label'] !== undefined || rest['aria-labelledby'] !== undefined);
	const weekdays = $derived(weekdayNames(calendar.locale, calendar.weekStart));
	const hint = $derived(
		calendar.selection && calendar.selection.end === null
			? config.messages.rangePickEnd
			: config.messages.rangePickStart
	);

	function label(day: string, selected: boolean) {
		const name = dayName(calendar.locale, day);
		return selected ? config.messages.daySelected.replace('{date}', name) : name;
	}

	/**
	 * Each visible month with its title and its six weeks of cells. A day of the month has its state;
	 * a day of another month only its number; a cell before 0001-01-01 or after 9999-12-31 neither.
	 */
	const months = $derived(
		calendar.visible.map((month, index) => {
			const days = monthGrid(month, calendar.weekStart).map((day, cell) => {
				if (day === null) return { key: `none-${cell}`, day, state: null, number: '', label: '' };
				const state = day.startsWith(month) ? calendar.state(day) : null;
				return {
					key: day,
					day,
					state,
					number: dayNumber(calendar.locale, day),
					label: state ? label(day, state.selected) : ''
				};
			});
			return {
				month,
				titleId: `${uid}-title-${index}`,
				title: monthTitle(calendar.locale, month),
				first: index === 0,
				last: index === calendar.visible.length - 1,
				weeks: Array.from({ length: 6 }, (_, week) => days.slice(week * 7, week * 7 + 7))
			};
		})
	);

	/** The state attributes of a day's cell, shared by the live grid and the leaving copy. */
	function cellData(state: DayState) {
		const flag = (on: boolean) => (on ? '' : undefined);
		return {
			'data-today': flag(state.today),
			'data-disabled': flag(state.disabled),
			'data-selected': flag(state.endpoint),
			'data-range-start': flag(state.rangeStart),
			'data-range-end': flag(state.rangeEnd),
			'data-in-range': flag(state.inRange),
			'data-preview': flag(state.preview),
			'data-preview-start': flag(state.previewStart),
			'data-preview-end': flag(state.previewEnd)
		};
	}

	/**
	 * The months the view showed before it last moved, drawn over the new ones while they fade out,
	 * and `null` once their animation ends. A change of `months` replaces the view without them.
	 */
	let leaving: typeof months | null = $state.raw(null);
	let shown = untrack(() => months);
	$effect.pre(() => {
		const next = months;
		untrack(() => {
			if (calendar.turn !== null && next[0]?.month !== shown[0]?.month) leaving = shown;
			shown = next;
		});
	});

	function left(event: AnimationEvent) {
		if (event.target === event.currentTarget && event.animationName === 'palta-calendar-leave') {
			leaving = null;
		}
	}

	/**
	 * Marks the focus day with `autofocus` for the popover or dialog around the calendar, which
	 * focuses it on open; a disabled focus day, as with `min` after `max`, takes no focus.
	 */
	function mark(day: string) {
		return (node: HTMLElement) => {
			node.toggleAttribute('autofocus', calendar.autofocus && day === calendar.focusDay);
		};
	}
</script>

<div
	bind:this={ref}
	{...rest}
	{@attach calendar.attach}
	onclick={(event) => {
		onclick?.(event);
		calendar.click(event);
	}}
	onkeydown={(event) => {
		onkeydown?.(event);
		calendar.keydown(event);
	}}
	onpointerover={(event) => {
		onpointerover?.(event);
		calendar.pointerover(event);
	}}
	onpointerleave={(event) => {
		onpointerleave?.(event);
		calendar.pointerleave();
	}}
	role={named ? 'group' : undefined}
	class={['palta-calendar', className]}
	data-slot={calendar.range ? 'range-calendar' : 'calendar'}
	data-months={calendar.months}
	data-turn={calendar.turn ?? undefined}
>
	{#each months as month, index (index)}
		<div class="palta-calendar-month" data-slot="calendar-month">
			<div class="palta-calendar-header" data-slot="calendar-header">
				{#if month.first}
					<Button
						variant="ghost"
						size="sm"
						icon={iconChevron}
						class="palta-calendar-previous"
						aria-label={config.messages.previousMonth}
						aria-disabled={calendar.previousDisabled ? 'true' : undefined}
						tabindex={calendar.previousDisabled ? -1 : undefined}
						data-disabled={calendar.previousDisabled ? '' : undefined}
						onclick={() => calendar.page(-1)}
					/>
				{/if}
				{#if leaving?.[index]}
					{#key leaving}
						<span class="palta-calendar-title-text palta-calendar-leaving" aria-hidden="true">
							{leaving[index].title}
						</span>
					{/key}
				{/if}
				<div
					id={month.titleId}
					class="palta-calendar-title"
					data-slot="calendar-title"
					aria-live="polite"
				>
					{#key month.month}
						<span class="palta-calendar-title-text">{month.title}</span>
					{/key}
				</div>
				{#if month.last}
					<Button
						variant="ghost"
						size="sm"
						icon={iconChevron}
						class="palta-calendar-next"
						aria-label={config.messages.nextMonth}
						aria-disabled={calendar.nextDisabled ? 'true' : undefined}
						tabindex={calendar.nextDisabled ? -1 : undefined}
						data-disabled={calendar.nextDisabled ? '' : undefined}
						onclick={() => calendar.page(1)}
					/>
				{/if}
			</div>
			{#if leaving?.[index]}
				{#key leaving}
					<table
						class="palta-calendar-grid palta-calendar-leaving"
						aria-hidden="true"
						inert
						onanimationend={left}
					>
						<tbody>
							{#each leaving[index].weeks as week, row (row)}
								<tr>
									{#each week as { key, state, number } (key)}
										<td
											class="palta-calendar-cell"
											{...state ? cellData(state) : { 'data-outside': '' }}
										>
											{#if state}
												<button
													type="button"
													class="palta-calendar-day"
													tabindex="-1"
													disabled={state.disabled}
												>
													{number}
												</button>
											{:else}
												<span class="palta-calendar-outside"
													>{calendar.months === 1 ? number : ''}</span
												>
											{/if}
										</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				{/key}
			{/if}
			<table
				role="grid"
				aria-labelledby={month.titleId}
				aria-multiselectable={calendar.range ? 'true' : undefined}
				aria-describedby={calendar.range ? hintId : undefined}
				class="palta-calendar-grid"
				data-slot="calendar-grid"
			>
				<thead aria-hidden="true">
					<tr>
						{#each weekdays as weekday, column (column)}
							<th class="palta-calendar-weekday" scope="col">{weekday}</th>
						{/each}
					</tr>
				</thead>
				{#key month.month}
					<tbody>
						{#each month.weeks as week, row (row)}
							<tr>
								{#each week as { key, day, state, number, label: name } (key)}
									{#if day !== null && state !== null}
										<td
											role="gridcell"
											class="palta-calendar-cell"
											data-slot="calendar-cell"
											aria-selected={state.selected ? 'true' : undefined}
											{...cellData(state)}
										>
											<button
												{@attach mark(day)}
												type="button"
												class="palta-calendar-day"
												data-slot="calendar-day"
												data-day={day}
												tabindex={state.stop ? 0 : -1}
												disabled={state.disabled}
												aria-label={name}
												aria-current={state.today ? 'date' : undefined}
											>
												{number}
											</button>
										</td>
									{:else}
										<td
											role="gridcell"
											class="palta-calendar-cell"
											data-slot="calendar-cell"
											data-outside=""
										>
											<span class="palta-calendar-outside" aria-hidden="true">
												{calendar.months === 1 ? number : ''}
											</span>
										</td>
									{/if}
								{/each}
							</tr>
						{/each}
					</tbody>
				{/key}
			</table>
		</div>
	{/each}
	{#if calendar.range}
		<span id={hintId} class="palta-calendar-hint">{hint}</span>
	{/if}
</div>
