import { Fragment, MouseEvent, ReactNode } from 'react';

/**
 * Matches `[label](https://url)`, and http(s) URLs and bare www. links up to the
 * next whitespace.
 */
const LINK_REGEX =
	/\[([^[\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(?:https?:\/\/|www\.)[^\s]+/gi;
/** Trailing punctuation that is almost never part of the intended URL. */
const TRAILING_PUNCTUATION = /[.,;:!?)\]}'"]+$/;

const stopPropagation = (
	event: MouseEvent<HTMLAnchorElement, globalThis.MouseEvent>,
): void => {
	// Prevent parent click listeners (e.g. title edit) from firing.
	event.stopPropagation();
};

/**
 * Splits `text` into plain-text and anchor segments, wrapping any detected
 * URL in an anchor that opens in a new tab. `[label](https://url)` shows its
 * label. Trailing punctuation is kept outside a bare URL's link so sentences
 * like "see https://signoz.io." stay clean.
 */
export function linkifyText(text: string): ReactNode {
	if (!text) {
		return text;
	}

	const segments: ReactNode[] = [];
	let lastIndex = 0;
	let key = 0;

	const matches = text.matchAll(LINK_REGEX);
	for (const match of matches) {
		const matchStart = match.index ?? 0;
		const [raw, label, labelledUrl] = match;

		const trailing = labelledUrl
			? ''
			: (raw.match(TRAILING_PUNCTUATION)?.[0] ?? '');
		const url = labelledUrl ?? raw.slice(0, raw.length - trailing.length);
		const href = url.startsWith('www.') ? `https://${url}` : url;

		if (matchStart > lastIndex) {
			segments.push(
				<Fragment key={key}>{text.slice(lastIndex, matchStart)}</Fragment>,
			);
			key += 1;
		}

		segments.push(
			<a
				key={key}
				href={href}
				rel="noopener noreferrer"
				target="_blank"
				onClick={stopPropagation}
			>
				{label ?? url}
			</a>,
		);
		key += 1;

		if (trailing) {
			segments.push(<Fragment key={key}>{trailing}</Fragment>);
			key += 1;
		}

		lastIndex = matchStart + raw.length;
	}

	if (lastIndex < text.length) {
		segments.push(<Fragment key={key}>{text.slice(lastIndex)}</Fragment>);
	}

	return segments;
}
