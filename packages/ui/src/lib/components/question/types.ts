export type QuestionKind = 'single' | 'multiple' | 'text';

export interface QuestionOption {
	label: string;
	/** What the answer carries. Defaults to `label`. */
	value?: string;
	description?: string;
	recommended?: boolean;
	disabled?: boolean;
	/** Shown under the option while it is checked. */
	preview?: string;
}

export interface QuestionItem {
	/** Unique within the form; the answers are keyed by it. */
	id: string;
	prompt: string;
	kind: QuestionKind;
	/** The choices of a `single` or `multiple` question, at least one. */
	options?: QuestionOption[];
	/** Adds an "Other" choice with a text field. */
	other?: boolean;
	/** Adds a notes field. */
	notes?: boolean;
	/** Lets the form send without an answer to this question. */
	optional?: boolean;
}

export interface ChoiceAnswer {
	/** Values of the checked options, in option order. */
	selected?: string[];
	other?: string;
	notes?: string;
}

export interface TextAnswer {
	text: string;
}

export type QuestionAnswers = Record<string, ChoiceAnswer | TextAnswer>;

export type QuestionStatus = 'pending' | 'answered' | 'expired' | 'canceled';
