/** Go template text inserted at the cursor; never parsed back once inserted. */
export interface TemplateSnippet {
	id: string;
	label: string;
	text: string;
	/** Selected after insertion, so the author can type over it. */
	select?: string;
}
