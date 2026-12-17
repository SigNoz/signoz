import { clause } from './dsl/filterQuery';

export function creatorSearchQuery(text: string): string {
	return `${clause('name', 'CONTAINS', text)} OR ${clause('email', 'CONTAINS', text)}`;
}
