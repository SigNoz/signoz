import {
	RefObject,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';

// Safari before 16.4 only has the prefixed API.
type WebkitDocument = Document & {
	webkitFullscreenElement?: Element | null;
	webkitExitFullscreen?: () => Promise<void> | void;
};
type WebkitElement = HTMLElement & {
	webkitRequestFullscreen?: () => Promise<void> | void;
};

export interface FullScreenHandle {
	node: RefObject<HTMLDivElement | null>;
	active: boolean;
	enter: () => Promise<void>;
}

const getFullScreenElement = (): Element | null | undefined =>
	document.fullscreenElement ??
	(document as WebkitDocument).webkitFullscreenElement;

async function exitFullScreen(): Promise<void> {
	const doc = document as WebkitDocument;
	if (doc.exitFullscreen) {
		await doc.exitFullscreen();
	} else {
		await doc.webkitExitFullscreen?.();
	}
}

async function requestFullScreen(element: WebkitElement): Promise<void> {
	if (element.requestFullscreen) {
		await element.requestFullscreen();
	} else {
		await element.webkitRequestFullscreen?.();
	}
}

export function useFullScreen(): FullScreenHandle {
	const node = useRef<HTMLDivElement>(null);
	const [active, setActive] = useState(false);

	useEffect(() => {
		const handleChange = (): void => {
			setActive(!!node.current && getFullScreenElement() === node.current);
		};
		document.addEventListener('fullscreenchange', handleChange);
		document.addEventListener('webkitfullscreenchange', handleChange);
		return (): void => {
			document.removeEventListener('fullscreenchange', handleChange);
			document.removeEventListener('webkitfullscreenchange', handleChange);
		};
	}, []);

	const enter = useCallback(async (): Promise<void> => {
		// No await before a first request: it needs the click's user activation.
		if (getFullScreenElement()) {
			await exitFullScreen();
		}
		if (node.current) {
			await requestFullScreen(node.current);
		}
	}, []);

	return useMemo(() => ({ node, active, enter }), [active, enter]);
}
