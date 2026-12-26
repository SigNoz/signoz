const isUnbalanced = (text: string, quote: string): boolean =>
	text.split(quote).length % 2 === 0;

const unquote = (text: string): string => {
	const isQuoted = ['"', "'"].some(
		(quote) => text.length > 1 && text.startsWith(quote) && text.endsWith(quote),
	);
	return isQuoted ? text.slice(1, -1) : text;
};

/**
 * Values typed or pasted as a comma separated list, or `undefined` while the text
 * is still a search. Quotes keep a comma inside a value: `"a, b", c`.
 */
export const parseTypedValues = (text: string): string[] | undefined => {
	if (
		!text.includes(',') ||
		isUnbalanced(text, '"') ||
		isUnbalanced(text, "'")
	) {
		return undefined;
	}

	const parts = [''];
	let openQuote = '';

	Array.from(text).forEach((char) => {
		if (char === ',' && !openQuote) {
			parts.push('');
			return;
		}
		if (char === openQuote) {
			openQuote = '';
		} else if (!openQuote && (char === '"' || char === "'")) {
			openQuote = char;
		}
		parts[parts.length - 1] += char;
	});

	return parts
		.map((part) => part.trim())
		.filter(Boolean)
		.map(unquote);
};
