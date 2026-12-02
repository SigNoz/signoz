import { useEffect, useId, useLayoutEffect, useRef } from 'react';

import type { AssistantContextGetter } from '../types';
import {
	focusAssistantContext,
	registerAssistantContext,
} from '../store/usePageContextStore';

interface UseAssistantStateOptions {
	/** The user is working in the path this component adds, such as an open panel. */
	focused?: boolean;
}

/** Adds this component's part to the page context while it is mounted; `getter` runs only on Send. */
export function useAssistantState(
	getter: AssistantContextGetter,
	{ focused = false }: UseAssistantStateOptions = {},
): void {
	const id = useId();
	const getterRef = useRef(getter);

	useLayoutEffect(() => {
		getterRef.current = getter;
	});

	useEffect(() => registerAssistantContext(id, () => getterRef.current()), [id]);

	useEffect(
		() => (focused ? focusAssistantContext(id) : undefined),
		[id, focused],
	);
}
