import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import type { ContextTargetRefDTO } from '@signozhq/noz-client';

import type { AssistantContextPart, AssistantPartState } from '../types';
import { setAssistantScreen } from '../store/useAssistantPageStore';
import {
	focusAssistantContext,
	registerAssistantContext,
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
	/** The logs explorer is streaming live logs; read live, for the surface. */
	liveMode?: boolean;
}

/** Adds what this component shows to the page context while it is mounted. */
export function useAssistantContext(input: UseAssistantContextInput): void {
	const { focused = false, liveMode } = input;
	const id = useId();
	const inputRef = useRef(input);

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

	useEffect(
		() => (focused ? focusAssistantContext(id) : undefined),
		[id, focused],
	);

	useEffect(() => {
		if (liveMode === undefined) {
			return undefined;
		}
		setAssistantScreen({ liveMode });
		return (): void => setAssistantScreen({ liveMode: undefined });
	}, [liveMode]);
}
