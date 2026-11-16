/** English text for every built-in string palta components render. */
export const defaultMessages = {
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
	/** `{tab}` is the tab's name. */
	closeTab: 'Close {tab}',
	/** Name of a code block that has no language. */
	code: 'Code',
	/** Name of a code block. `{language}` is its language label. */
	codeIn: '{language} code',
	collapsed: 'Collapsed',
	copied: 'Copied',
	copy: 'Copy',
	copyFailed: 'Copy failed',
	/** {count} is the largest count shown, already formatted. */
	countOver: '{count}+',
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
	/** After the label of a field that may be left empty. */
	optional: 'Optional',
	panel: 'Panel',
	/** The name of a pasted image that comes without one, before its extension. */
	pastedImage: 'Pasted image',
	/** `{size}` is the number. */
	percent: '{size} percent',
	/** `{size}` is the number. */
	pixels: '{size} pixels',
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
	/** Label of a model's thinking that has no duration. */
	reasoning: 'Reasoning',
	/** `{name}` is the file name. */
	removeFile: 'Remove {name}',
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
	/** The name of the list of suggestions for the text typed after a trigger character, such as `@`. */
	suggestions: 'Suggestions',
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
	uploading: 'Uploading {name}'
} as const satisfies Record<string, string>;

export type Messages = { readonly [K in keyof typeof defaultMessages]: string };
