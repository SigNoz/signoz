import { useEffect } from 'react';
import { subscribe } from 'lib/router/navigation';

const hideChatBubble = (): void => {
	window.Pylon?.('hideChatBubble');
};

/** The bottom strip carries Support, so the floating bubble goes entirely. */
export function useHideChatBubble(): void {
	useEffect(() => {
		hideChatBubble();
		return subscribe(hideChatBubble);
	}, []);
}
