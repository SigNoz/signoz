import { TYPING_CATCH_UP_MS } from './constants';

/** Reveals whole words, faster the further typing is behind, so it never falls far back. */
export function getNextLength(
	text: string,
	shownLength: number,
	elapsedMs: number,
): number {
	const waiting = text.length - shownLength;
	const step = Math.ceil((waiting * elapsedMs) / TYPING_CATCH_UP_MS);
	const target = shownLength + Math.max(step, 1);
	if (target >= text.length) {
		return text.length;
	}
	const wordEnd = text.slice(target).search(/\s/);
	return wordEnd === -1 ? text.length : target + wordEnd + 1;
}
