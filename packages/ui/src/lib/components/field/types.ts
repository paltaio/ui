/** What the `child` snippet of `Field` spreads onto its control. */
export interface FieldChildProps {
	id: string;
	'aria-labelledby': string;
	'aria-describedby': string | undefined;
	'aria-invalid': 'true' | undefined;
	required: true | undefined;
}
