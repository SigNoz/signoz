import { useEffect, useRef, useState } from 'react';
import ReactMarkdown, { type Options } from 'react-markdown';

import { getNextLength } from './utils';

interface TypingTextProps extends Omit<Options, 'children'> {
	children: string;
	/** Off shows all the text at once. */
	animate: boolean;
}

export default function TypingText({
	children: text,
	animate,
	...markdownProps
}: TypingTextProps): JSX.Element {
	const [shownLength, setShownLength] = useState(animate ? 0 : text.length);
	const textRef = useRef(text);
	const isTyping = animate && shownLength < text.length;

	useEffect(() => {
		textRef.current = text;
		if (
			!animate ||
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		) {
			setShownLength(text.length);
		}
	}, [animate, text]);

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
		<ReactMarkdown {...markdownProps}>
			{animate ? text.slice(0, shownLength) : text}
		</ReactMarkdown>
	);
}
