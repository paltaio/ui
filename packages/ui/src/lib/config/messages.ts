/** English text for every built-in string palta components render. */
export const defaultMessages = {
	/** Label of the button that applies a custom range of a date range picker. */
	apply: 'Apply',
	/** Name of the "+N" chip of an avatar group. `{count}` is N, already formatted. */
	avatarMore: '{count} more',
	breadcrumb: 'Breadcrumb',
	/** `{count}` is the number of items in the menu, always 2 or more. */
	breadcrumbMore: 'Show {count} more',
	/** The tone of a callout, which screen readers read before its title, or its body without one. */
	calloutDanger: 'Error',
	calloutInfo: 'Info',
	calloutSuccess: 'Success',
	calloutWarning: 'Warning',
	cancel: 'Cancel',
	/** Name of the panel of a date picker. */
	chooseDate: 'Choose a date',
	/** Name of the panel of a date range picker. */
	chooseRange: 'Choose a range',
	/** Name of the close button of a dialog. */
	close: 'Close',
	/** `{tab}` is the tab's name. */
	closeTab: 'Close {tab}',
	/** Name of a code block that has no language. */
	code: 'Code',
	/** Name of a code block. `{language}` is its language label. */
	codeIn: '{language} code',
	collapsed: 'Collapsed',
	/**
	 * Name of the command palette's button that goes back a page, or closes it on its first page, and
	 * the footer's word for Escape while a page is open.
	 */
	commandBack: 'Back',
	/**
	 * Name of the command palette's button that empties the search field, and the footer's word for
	 * Escape while there is a query.
	 */
	commandClear: 'Clear',
	/** A row that shows the rest of its group. `{count}` is how many more, already formatted. */
	commandMore: 'Show {count} more',
	/** Shown when nothing matches. `{query}` is the text typed. */
	commandNoResults: 'No results for "{query}"',
	/** What Enter does on a command palette row that opens a page. */
	commandOpen: 'Open',
	/** Name of the trail of pages of the command palette. */
	commandPages: 'Pages',
	/** Name of the command palette dialog. */
	commandPalette: 'Command palette',
	/** Announced once typing pauses. `{count}` is the number of results, already formatted. */
	commandResults: '{count} results',
	/**
	 * Announced once typing pauses, for a count in the locale's `one` plural category, such as 1, or
	 * 21 in Russian. `{count}` is the number of results, already formatted.
	 */
	commandResultsOne: '{count} result',
	/** What Enter does on a command palette row that runs a command. */
	commandRun: 'Run',
	copied: 'Copied',
	copy: 'Copy',
	copyFailed: 'Copy failed',
	/** {count} is the largest count shown, already formatted. */
	countOver: '{count}+',
	/** Name of a selected day of a calendar. `{date}` is the full date. */
	daySelected: '{date}, selected',
	dismiss: 'Dismiss',
	dropFiles: 'Drop files to attach',
	/** How to edit text that a double click turns into a field. */
	editOnDoubleClick: 'Double-click, or press Enter or F2, to edit',
	jumpToLatest: 'Jump to latest',
	/**
	 * Key names in the key caps of a shortcut. Apple platforms show symbols for the modifiers and
	 * for Enter, Backspace, Delete and Tab.
	 */
	keyAlt: 'Alt',
	keyBackspace: 'Backspace',
	keyControl: 'Ctrl',
	keyDelete: 'Delete',
	keyEnd: 'End',
	keyEnter: 'Enter',
	keyEscape: 'Esc',
	keyHome: 'Home',
	keyInsert: 'Insert',
	keyMeta: 'Meta',
	keyPageDown: 'Page Down',
	keyPageUp: 'Page Up',
	keyShift: 'Shift',
	keySpace: 'Space',
	keyTab: 'Tab',
	/** `{label}` is the label's text. */
	labelActions: 'Actions for {label}',
	/** `{label}` is the label's name: its description and text. */
	labelFailed: '{label}, upload failed',
	/** `{label}` is the label's name: its description and text. */
	labelSelected: '{label} selected',
	/** `{label}` is the label's name: its description and text. */
	labelSelectedActions: '{label} selected. Shift+F10 for actions',
	/** `{label}` is the label's name: its description and text. */
	labelUploading: '{label}, uploading',
	loading: 'Loading',
	nextMonth: 'Next month',
	/** Name of the region that holds the toasts. */
	notifications: 'Notifications',
	/** After the label of a field that may be left empty. */
	optional: 'Optional',
	/** Text of the button that goes back to the first page of a list. */
	pagerFirst: 'First page',
	/** Text of the button that loads the next page of a list below the rows shown. */
	pagerMore: 'Show more',
	/** Text of the button that shows the next page of a list in place of the rows. */
	pagerNext: 'Next page',
	panel: 'Panel',
	/** The name of a pasted image that comes without one, before its extension. */
	pastedImage: 'Pasted image',
	/** `{size}` is the number. */
	percent: '{size} percent',
	/** The default placeholder of the trigger of a date picker. */
	pickDate: 'Pick a date',
	/** The default placeholder of the trigger of a date range picker. */
	pickRange: 'Pick a range',
	/** `{size}` is the number. */
	pixels: '{size} pixels',
	/** Name of the group of presets of a date picker or a date range picker. */
	presets: 'Presets',
	previousMonth: 'Previous month',
	question: 'Question',
	questionAnswered: 'Answered',
	questionCanceled: 'Canceled',
	questionExpired: 'Expired',
	/** `{source}` is the name of the agent that asks. */
	questionFrom: 'Question from {source}',
	questionNoAnswer: 'No answer',
	questionNotes: 'Notes',
	/** `{text}` is what the reader wrote in the notes of a settled question. */
	questionNotesAnswer: 'Notes: {text}',
	questionOther: 'Other',
	/** Name of the text field of the Other choice. */
	questionOtherAnswer: 'Other answer',
	/** `{text}` is the Other answer of a settled question. */
	questionOtherValue: 'Other: {text}',
	questionPending: 'Waiting for an answer',
	questionPick: 'Pick an option',
	/** What the shortcut for option `{n}` of a question does, for a list of shortcuts. */
	questionPickOption: 'Pick option {n}',
	questionPickOrType: 'Pick an option or type an answer',
	questionPickSome: 'Pick at least one option',
	questionRecommended: 'Recommended',
	questionSend: 'Send answer',
	questionSendAll: 'Send answers',
	questionType: 'Type an answer',
	/** Error of a multiple choice question whose Other is checked with an empty field. */
	questionTypeOrUncheckOther: 'Type your answer, or uncheck Other',
	/** Error of a single choice question whose Other is checked with an empty field. */
	questionTypeOther: 'Type your answer, or pick another option',
	/**
	 * Label of the button in a date range picker's presets group that shows the calendar and the time
	 * fields.
	 */
	rangeCustom: 'Custom',
	/** Error of the To field of a range whose end comes before or at its start. */
	rangeEndBeforeStart: 'Ends before it starts',
	/** Label of the field of the start time of a range. */
	rangeFrom: 'From',
	/** A range open to now. `{start}` is its start, already formatted. */
	rangeFromNow: '{start} - now',
	/** Description of a range calendar while its start is picked and its end is not. */
	rangePickEnd: 'Pick the other end of the range',
	/**
	 * Description of a range calendar while it has no start, or a full range: the next press starts
	 * a new range.
	 */
	rangePickStart: 'Pick one end of the range',
	/** Error of the From field of a range with no end day whose start is after now. */
	rangeStartAfterNow: 'Starts after now',
	/** Label of the field of the end time of a range. */
	rangeTo: 'To',
	/** A range with no start. `{end}` is the last minute or UTC hour it holds, already formatted. */
	rangeUntil: 'Until {end}',
	/** Label of a model's thinking that has no duration. */
	reasoning: 'Reasoning',
	/** `{name}` is the file name. */
	removeFile: 'Remove {name}',
	/** Name of a chip's remove button. `{tag}` is the chip's text. */
	removeTag: 'Remove {tag}',
	/** `{item}` is the item's label, `{position}` its position from 1, `{count}` the item count. */
	reorderCanceled: 'Move canceled. {item} is back at position {position} of {count}.',
	/** `{item}` is the item's label, `{position}` its position from 1, `{count}` the item count. */
	reorderDropped: '{item} dropped at position {position} of {count}.',
	reorderInstructions:
		'Press Space or Enter to pick up. Move with the arrow keys, Home, and End. Press Space or Enter to drop, or Escape to cancel.',
	/** `{item}` is the item's label. */
	reorderItem: 'Reorder {item}',
	/** `{item}` is the item's label, `{position}` its position from 1, `{count}` the item count. */
	reorderMoved: '{item} moved to position {position} of {count}.',
	/** `{item}` is the item's label, `{position}` its position from 1, `{count}` the item count. */
	reorderPickedUp: '{item} picked up at position {position} of {count}.',
	resizePanel: 'Resize panel',
	/** `{name}` is the file name. */
	retryUpload: 'Retry upload of {name}',
	send: 'Send',
	/** `{count}` is the line count, always 2 or more. */
	showAllLines: 'Show all {count} lines',
	showFewerLines: 'Show fewer lines',
	/** `{shown}` is the number of lines that show, `{count}` the line count. */
	showingLines: 'Showing {shown} of {count} lines',
	sidebar: 'Sidebar',
	/** The text of `Sidebar.SkipLink`, which moves focus past the sidebar to the page. */
	skipToContent: 'Skip to content',
	/** The name of the list of suggestions for the text typed after a trigger character, such as `@`. */
	suggestions: 'Suggestions',
	/** Read after a tab's name while it shows a dot. */
	tabDot: 'New',
	/** Announced after a removal. `{tag}` is the chip's text. */
	tagRemoved: 'Removed {tag}',
	/** Announced after an add. `{tags}` is the text of each added chip, joined as a list. */
	tagsAdded: 'Added {tags}',
	/** Label of a model's thinking while it streams. */
	thinking: 'Thinking',
	/** `{duration}` is how long the thinking took, such as "12 seconds". */
	thoughtFor: 'Thought for {duration}',
	/** The name of the day period segment of a time field. */
	timeDayPeriod: 'AM/PM',
	/** The value text of an empty segment of a time field. */
	timeEmpty: 'Empty',
	timeHour: 'Hour',
	timeMinute: 'Minute',
	/** Error of the From or To field of a date range picker that does not hold a full time. */
	timeMissing: 'Enter a time',
	/**
	 * Error of the From or To field of a date range picker whose time a clock change skips on its
	 * day.
	 */
	timeNotOnDay: 'This time does not exist on this day',
	/** The time zone of the times of a date range picker. `{zone}` is its IANA name. */
	timesIn: 'Times in {zone}',
	/** The kind of a toast, which screen readers read before its title. */
	toastSuccess: 'Success',
	/** The kind of a toast, which screen readers read before its title. */
	toastWarning: 'Warning',
	toggleSidebar: 'Toggle sidebar',
	toolCanceled: 'Canceled',
	toolDenied: 'Denied',
	toolDeny: 'Deny',
	toolDone: 'Done',
	/** Label of a tool call's output when the call failed. */
	toolError: 'Error',
	toolFailed: 'Failed',
	toolInput: 'Input',
	toolOutput: 'Output',
	toolPending: 'Pending',
	/** Label of the reason for denying a tool call, on its field and under the denied call. */
	toolReason: 'Reason',
	/** Placeholder of the field that takes the reason for denying a tool call. */
	toolReasonPlaceholder: 'What should it do instead?',
	toolRunning: 'Running',
	toolWaiting: 'Waiting for approval',
	unread: 'Unread',
	/** {count} is the number of unread items, always 1 or more. */
	unreadCount: '{count} unread',
	uploadFailed: 'Upload failed',
	/** `{name}` is the file name. */
	uploading: 'Uploading {name}',
	/** Label of the choice between the two instants of a time a clock change repeats. */
	utcOffset: 'UTC offset'
} as const satisfies Record<string, string>;

export type Messages = { readonly [K in keyof typeof defaultMessages]: string };
