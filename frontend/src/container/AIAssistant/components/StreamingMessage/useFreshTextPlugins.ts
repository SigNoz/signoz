import { useLayoutEffect, useRef } from 'react';
import type { ReactMarkdownProps } from 'react-markdown/lib/complex-types';
import type { PluggableList, Root } from 'react-markdown/lib/react-markdown';

import styles from './StreamingMessage.module.scss';

type HastElement = ReactMarkdownProps['node'];
type HastContent = HastElement['children'][number];

interface ShownText {
	textId: string;
	length: number;
	/** Where each chunk shown while visible starts in the Markdown source. */
	chunkStarts: number[];
}

function freshSpan(value: string, fresh: boolean): HastElement {
	const className = fresh
		? [styles.streamingChunk, styles.isFreshText]
		: [styles.streamingChunk];
	return {
		type: 'element',
		tagName: 'span',
		properties: { className },
		children: [{ type: 'text', value }],
	};
}

// A node whose value differs from its source (escapes, entities, trimmed
// lines) can't be cut by source offsets, so it shows without a fade.
function splitText(
	node: Extract<HastContent, { type: 'text' }>,
	chunkStarts: number[],
	shownLength: number,
): HastContent[] {
	const start = node.position?.start.offset;
	const end = node.position?.end.offset;
	if (start === undefined || end === undefined) {
		return [node];
	}
	if (end - start !== node.value.length || end <= chunkStarts[0]) {
		return [node];
	}
	const pieces: HastContent[] = [];
	if (start < chunkStarts[0]) {
		pieces.push({
			type: 'text',
			value: node.value.slice(0, chunkStarts[0] - start),
		});
	}
	chunkStarts.forEach((chunkStart, i) => {
		const from = Math.max(chunkStart, start);
		const to = Math.min(chunkStarts[i + 1] ?? end, end);
		if (from < to) {
			pieces.push(
				freshSpan(node.value.slice(from - start, to - start), from >= shownLength),
			);
		}
	});
	return pieces;
}

function wrapChunks(
	element: HastElement,
	chunkStarts: number[],
	shownLength: number,
): void {
	const end = element.position?.end.offset;
	// Code blocks read their text as one string.
	if (
		element.tagName === 'code' ||
		(end !== undefined && end <= chunkStarts[0])
	) {
		return;
	}
	element.children = element.children.flatMap((child) => {
		if (child.type === 'element') {
			wrapChunks(child, chunkStarts, shownLength);
		}
		return child.type === 'text'
			? splitText(child, chunkStarts, shownLength)
			: [child];
	});
}

/** Animate only appends to a visible reply. The first render may be a reopened thread. */
export function useFreshTextPlugins(
	textId: string,
	content: string,
	live: boolean,
): PluggableList {
	const shownRef = useRef<ShownText | null>(null);
	const shown = shownRef.current;
	const sameGroup = shown?.textId === textId && content.length >= shown.length;
	let shownLength = content.length;
	if (shown) {
		shownLength = sameGroup ? shown.length : 0;
	}
	let chunkStarts: number[] = [];
	if (live && document.visibilityState === 'visible') {
		chunkStarts = sameGroup ? shown.chunkStarts : [];
		if (content.length > shownLength) {
			// Fold old spans back into plain text in batches, keeping DOM and
			// Markdown processing bounded even for a long uninterrupted answer.
			chunkStarts =
				chunkStarts.length >= 32 ? [shownLength] : [...chunkStarts, shownLength];
		}
	}

	useLayoutEffect(() => {
		shownRef.current = { textId, length: content.length, chunkStarts };
	});

	if (chunkStarts.length === 0) {
		return [];
	}
	return [
		(): ((tree: Root) => void) =>
			(tree): void => {
				tree.children.forEach((child) => {
					if (child.type === 'element') {
						wrapChunks(child, chunkStarts, shownLength);
					}
				});
			},
	];
}
