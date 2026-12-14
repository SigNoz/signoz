import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import type { ContextTargetRefDTO } from '@signozhq/noz-client';

import type { AssistantContextPart, AssistantPartState } from '../types';
import {
	clearAssistantActiveView,
	clearAssistantLiveMode,
	setAssistantActiveView,
	setAssistantLiveMode,
} from '../store/useAssistantPageStore';
import {
	clearAssistantRoot,
	focusAssistantContext,
	registerAssistantContext,
	setAssistantRoot,
} from '../store/usePageContextStore';

interface UseAssistantContextInput {
	/** What the screen is about; `null` while it is unknown. */
	root?: ContextTargetRefDTO | null;
	/** Runs only on Send. */
	state?: () => AssistantPartState | null;
	/** One opened thing below `root`, outermost first; runs only on Send. */
	path?: () => AssistantContextPart['path'] | null;
	/** The user is working in the path this adds, such as an open panel. */
	focused?: boolean;
	/** The open tab's backend key; one owner per page sets it. Read live, for the chips. */
	tab?: string | null;
	/** The logs explorer is streaming live logs; read live, for the surface. */
	isLiveMode?: boolean;
}

/** Adds what this component shows to the page context while it is mounted. */
export function useAssistantContext(input: UseAssistantContextInput): void {
	const { focused = false, tab, isLiveMode, root } = input;
	const id = useId();
	const inputRef = useRef(input);
	const rootKey = root
		? JSON.stringify([root.kind, root.resourceId, root.resourceName ?? null])
		: null;

	useLayoutEffect(() => {
		inputRef.current = input;
	});

	useEffect(
		() =>
			registerAssistantContext(id, () => {
				const { root, state, path } = inputRef.current;
				const partState = state?.();
				const partPath = path?.();
				if (!root && !partState && !partPath) {
					return null;
				}
				return {
					...(root && { root }),
					...(partState && { state: partState }),
					...(partPath && { path: partPath }),
				};
			}),
		[id],
	);

	useEffect(() => (): void => clearAssistantRoot(id), [id]);

	// Read live, for the page pill; `rootKey` stands in for `root`, a new object each render.
	useEffect(() => {
		const liveRoot = inputRef.current.root;
		if (liveRoot) {
			setAssistantRoot(id, liveRoot);
		} else {
			clearAssistantRoot(id);
		}
	}, [id, rootKey]);

	useEffect(
		() => (focused ? focusAssistantContext(id) : undefined),
		[id, focused],
	);

	useEffect(() => {
		if (isLiveMode === undefined) {
			return undefined;
		}
		setAssistantLiveMode(id, isLiveMode);
		return (): void => clearAssistantLiveMode(id);
	}, [id, isLiveMode]);

	useEffect(() => {
		if (!tab) {
			return undefined;
		}
		setAssistantActiveView(id, tab);
		return (): void => clearAssistantActiveView(id);
	}, [id, tab]);
}
