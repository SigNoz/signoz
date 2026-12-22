import { literal } from './dsl/dslGrammar';

// Free text: the server matches it against name and email, ignoring case.
// `literal` escapes only quotes; a trailing `\` would escape the closing one.
export function creatorSearchQuery(text: string): string {
	return literal(text.replace(/\\/g, '\\\\'));
}
