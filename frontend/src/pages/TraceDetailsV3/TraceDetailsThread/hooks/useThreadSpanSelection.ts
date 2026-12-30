import { useCallback, useMemo, useState } from 'react';
import { useDetailsPanel } from 'components/DetailsPanel';
import { DetailsPanelState } from 'components/DetailsPanel/types';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import useUrlQuery from 'hooks/useUrlQuery';
import { getUnstableCurrentSearchParams } from 'utils/getUnstableCurrentSearchParams';

import { ThreadSpan } from '../types';

const SPAN_ID_PARAM = 'spanId';

interface ThreadSpanSelection {
	// The spanId the thread was opened with; it shapes the first page fetched.
	interestedSpanId?: string;
	clearInterestedSpan: () => void;
	selectedSpanId?: string;
	selectSpan: (span: ThreadSpan) => void;
	panelState: DetailsPanelState;
}

export function useThreadSpanSelection(): ThreadSpanSelection {
	const urlQuery = useUrlQuery();
	const { safeNavigate } = useSafeNavigate();
	const selectedSpanId = urlQuery.get(SPAN_ID_PARAM) || undefined;
	const [interestedSpanId, setInterestedSpanId] = useState(selectedSpanId);

	const setSpanIdParam = useCallback(
		(spanId?: string): void => {
			const params = getUnstableCurrentSearchParams();
			if (spanId) {
				params.set(SPAN_ID_PARAM, spanId);
			} else {
				params.delete(SPAN_ID_PARAM);
			}
			safeNavigate(
				{ search: params.toString(), hash: window.location.hash },
				{ replace: true },
			);
		},
		[safeNavigate],
	);

	const handleClose = useCallback(
		(): void => setSpanIdParam(undefined),
		[setSpanIdParam],
	);

	const panelState = useDetailsPanel({
		entityId: selectedSpanId,
		onClose: handleClose,
	});

	const { open: openPanel } = panelState;
	const selectSpan = useCallback(
		(span: ThreadSpan): void => {
			setSpanIdParam(span.span_id);
			openPanel();
		},
		[setSpanIdParam, openPanel],
	);

	const clearInterestedSpan = useCallback((): void => {
		setInterestedSpanId(undefined);
		setSpanIdParam(undefined);
	}, [setSpanIdParam]);

	return useMemo(
		() => ({
			interestedSpanId,
			clearInterestedSpan,
			selectedSpanId,
			selectSpan,
			panelState,
		}),
		[
			interestedSpanId,
			clearInterestedSpan,
			selectedSpanId,
			selectSpan,
			panelState,
		],
	);
}
