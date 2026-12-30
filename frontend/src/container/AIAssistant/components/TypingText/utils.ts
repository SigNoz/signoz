/** Reveals whole words, at a pace that would clear the waiting text in 300 ms, so typing never falls far back. */
export function getNextLength(
	text: string,
	shownLength: number,
	elapsedMs: number,
): number {
	const waiting = text.length - shownLength;
	const step = Math.ceil((waiting * elapsedMs) / 300);
	const target = shownLength + Math.max(step, 1);
	if (target >= text.length) {
		return text.length;
	}
	const wordEnd = text.slice(target).search(/\s/);
	return wordEnd === -1 ? text.length : target + wordEnd + 1;
}
