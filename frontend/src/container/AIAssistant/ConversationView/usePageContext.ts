import { useCallback, useEffect, useState } from 'react';
import type {
	ContextTargetRefDTO,
	KnownAssistantSurfaceDTO,
	PageContextDTO,
} from '@signozhq/noz-client';
import { useAppLocation } from 'lib/router/useAppLocation';

import {
	peekAssistantRoot,
	snapshotAssistantContext,
	usePageContextStore,
} from '../pageContext/store/usePageContextStore';
import { useAssistantPageStore } from '../pageContext/store/useAssistantPageStore';
import { useAssistantSurface } from '../pageContext/hooks/useAssistantSurface';

export interface PagePill {
	surface: KnownAssistantSurfaceDTO;
	root: ContextTargetRefDTO | null;
}

interface UsePageContextResult {
	/** The page the next message carries; null when there is none or it was dismissed. */
	page: PagePill | null;
	dismiss: () => void;
	/** Re-reads the root, whose name can load after the page mounts. */
	refresh: () => void;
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

function sameRoot(
	a: ContextTargetRefDTO | null,
	b: ContextTargetRefDTO | null,
): boolean {
	return (
		a?.kind === b?.kind &&
		a?.resourceId === b?.resourceId &&
		a?.resourceName === b?.resourceName
	);
}

/** The page context for the composer: what it shows, and what Send carries. */
export function usePageContext(): UsePageContextResult {
	const surface = useAssistantSurface();
	const activeViewPath = useAssistantPageStore((state) => state.activeViewPath);
	const { pathname, search } = useAppLocation();
	const [root, setRoot] = useState<ContextTargetRefDTO | null>(null);
	const [dismissedKey, setDismissedKey] = useState<string | null>(null);
	const getters = usePageContextStore((state) => state.getters);

	const refresh = useCallback((): void => {
		const next = peekAssistantRoot();
		setRoot((prev) => (sameRoot(prev, next) ? prev : next));
	}, []);

	// An effect, so the route's owners have committed their latest getters.
	useEffect(() => {
		refresh();
	}, [refresh, pathname, search, getters]);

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
		refresh,
		snapshotPage,
	};
}
