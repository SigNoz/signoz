import { useCallback, useState } from 'react';
import {
	type ContextTargetRefDTO,
	KnownAssistantSurfaceDTO,
	type ManualReferenceDTO,
	type MessageContextV2DTO,
} from '@signozhq/noz-client';

import {
	selectAssistantRoot,
	snapshotAssistantContext,
	usePageContextStore,
} from '../pageContext/store/usePageContextStore';
import { useAssistantPage } from '../pageContext/hooks/useAssistantPage';
import type { PagePill } from '../components/ChatInput/types';

interface UsePageContextReturn {
	/** The page the next message carries; null when there is none or it was dismissed. */
	page: PagePill | null;
	dismiss: () => void;
	/** What Send carries with `mentions`, the page read now; undefined when there is nothing to send. */
	buildContext: (
		mentions?: ManualReferenceDTO[],
	) => MessageContextV2DTO | undefined;
}

// Time, filters and tabs aren't in it, so they never bring a dismissed page back.
function pageKey(
	surface: string,
	root: ContextTargetRefDTO | null | undefined,
): string {
	return JSON.stringify([surface, root?.kind ?? null, root?.resourceId ?? null]);
}

/** The page context for the composer: what it shows, and what Send carries. */
export function usePageContext(): UsePageContextReturn {
	const assistantPage = useAssistantPage();
	// Nothing on Home adds context, so its page would carry only the surface.
	const surface =
		assistantPage.surface === KnownAssistantSurfaceDTO.homeoverview
			? null
			: assistantPage.surface;
	const { activeViewPath } = assistantPage;
	const root = usePageContextStore(selectAssistantRoot);
	const [dismissedKey, setDismissedKey] = useState<string | null>(null);

	const dismiss = useCallback((): void => {
		if (surface) {
			setDismissedKey(pageKey(surface, root));
		}
	}, [surface, root]);

	const buildContext = useCallback(
		(mentions?: ManualReferenceDTO[]): MessageContextV2DTO | undefined => {
			const snapshot = snapshotAssistantContext({ surface, activeViewPath });
			const page =
				snapshot && pageKey(snapshot.surface, snapshot.root) !== dismissedKey
					? snapshot
					: null;
			if (!page && !mentions?.length) {
				return undefined;
			}
			return {
				...(page ? { page } : {}),
				...(mentions?.length ? { mentions } : {}),
			};
		},
		[surface, activeViewPath, dismissedKey],
	);

	const isPageVisible =
		surface !== null && pageKey(surface, root) !== dismissedKey;
	return {
		page: isPageVisible ? { surface, root } : null,
		dismiss,
		buildContext,
	};
}
