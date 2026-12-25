import { useEffect } from 'react';

export function useDocumentTitle(title: string): void {
	useEffect(() => {
		// Deferred a frame so it wins over pages that set `document.title` in the same commit.
		const frame = requestAnimationFrame(() => {
			document.title = title;
		});
		return (): void => cancelAnimationFrame(frame);
	}, [title]);
}
