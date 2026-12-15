import { useCallback, useState } from 'react';
import {
	type ContextTargetRefDTO,
	KnownAssistantSurfaceDTO,
	type PageContextDTO,
} from '@signozhq/noz-client';

import {
	selectAssistantRoot,
	snapshotAssistantContext,
	usePageContextStore,
} from '../pageContext/store/usePageContextStore';
import { useAssistantPageStore } from '../pageContext/store/useAssistantPageStore';
import { useAssistantSurface } from '../pageContext/hooks/useAssistantSurface';
import type { PagePill } from '../components/ChatInput/types';

interface UsePageContextResult {
	/** The page the next message carries; null when there is none or it was dismissed. */
	page: PagePill | null;
	dismiss: () => void;
	/** The page to send, read now; null when there is none or it was dismissed. */
	snapshotPage: () => PageContextDTO | null;
}

// Time, filters and tabs aren't in it, so they never bring a dismissed page back.
function pageKey(
	surface: string,
	root: ContextTargetRefDTO | null | undefined,
): string {
	return JSON.stringify([surface, root?.kind ?? null, root?.resourceId ?? null]);
}

/** The page context for the composer: what it shows, and what Send carries. */
export function usePageContext(): UsePageContextResult {
	const routeSurface = useAssistantSurface();
	// Nothing on Home adds context, so its page would carry only the surface.
	const surface =
		routeSurface === KnownAssistantSurfaceDTO.homeoverview ? null : routeSurface;
	const activeViewPath = useAssistantPageStore((state) => state.activeViewPath);
	const root = usePageContextStore(selectAssistantRoot);
	const [dismissedKey, setDismissedKey] = useState<string | null>(null);

	const dismiss = useCallback((): void => {
		if (surface) {
			setDismissedKey(pageKey(surface, root));
		}
	}, [surface, root]);

	const snapshotPage = useCallback((): PageContextDTO | null => {
		const page = snapshotAssistantContext({ surface, activeViewPath });
		return page && pageKey(page.surface, page.root) !== dismissedKey
			? page
			: null;
	}, [surface, activeViewPath, dismissedKey]);

	const isShown = surface !== null && pageKey(surface, root) !== dismissedKey;
	return {
		page: isShown ? { surface, root } : null,
		dismiss,
		snapshotPage,
	};
}
