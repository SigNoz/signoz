import { useReducedMotion } from 'motion/react';
import { memo, useEffect, useRef, useState } from 'react';
import ReactMarkdown, { type Options } from 'react-markdown';

import { getNextLength } from './utils';

// Parsing is slow on long replies, so it runs only when the shown text changes.
const Markdown = memo(ReactMarkdown);

interface TypingTextProps extends Omit<Options, 'children'> {
	children: string;
	/** Off shows all the text at once. */
	animate: boolean;
	/** Shows the text present on mount at once and types only what arrives later. */
	isResumed?: boolean;
}

export default function TypingText({
	children: text,
	animate,
	isResumed = false,
	...markdownProps
}: TypingTextProps): JSX.Element {
	const shouldReduceMotion = useReducedMotion();
	const [shownLength, setShownLength] = useState(
		animate && !isResumed ? 0 : text.length,
	);
	const textRef = useRef(text);
	const isTyping = animate && shownLength < text.length;

	useEffect(() => {
		textRef.current = text;
		if (!animate || shouldReduceMotion) {
			setShownLength(text.length);
		}
	}, [animate, shouldReduceMotion, text]);

	useEffect(() => {
		if (!isTyping) {
			return undefined;
		}
		let lastFrameAt = performance.now();
		let frame = 0;
		const typeNext = (now: number): void => {
			const elapsedMs = now - lastFrameAt;
			lastFrameAt = now;
			setShownLength((length) =>
				getNextLength(textRef.current, length, elapsedMs),
			);
			frame = requestAnimationFrame(typeNext);
		};
		frame = requestAnimationFrame(typeNext);
		return (): void => cancelAnimationFrame(frame);
	}, [isTyping]);

	return (
		<Markdown {...markdownProps}>
			{animate ? text.slice(0, shownLength) : text}
		</Markdown>
	);
}
