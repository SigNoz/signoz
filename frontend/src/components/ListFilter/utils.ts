import { literal } from './dsl/dslGrammar';

// Free text: the server matches it against name and email, ignoring case.
export function creatorSearchQuery(text: string): string {
	return literal(text);
}
