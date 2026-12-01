import { useEffect, useRef } from 'react';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { ExplorerViews } from 'pages/LogsExplorer/utils';

import { useSpanDrawerParams } from './useSpanDrawerParams';

/**
 * Closes the span drawer when the query or the explorer view changes. It runs at
 * page level because the list that hosts the drawer unmounts on another view.
 */
export function useCloseSpanDrawerOnQueryChange(view: ExplorerViews): void {
	const [{ traceId, spanId }, setSpanDrawerParams] = useSpanDrawerParams();
	const isOpen = !!traceId || !!spanId;
	const { stagedQuery } = useQueryBuilder();
	const queryId = stagedQuery?.id;
	const lastRef = useRef({ queryId, view });

	useEffect(() => {
		const last = lastRef.current;
		// The provider clears the staged query on a route change, so only one query id
		// replacing another is a new query.
		const isNewQuery = !!last.queryId && !!queryId && last.queryId !== queryId;
		if (isOpen && (isNewQuery || last.view !== view)) {
			void setSpanDrawerParams({ traceId: null, spanId: null });
		}
		lastRef.current = { queryId, view };
	}, [queryId, view, isOpen, setSpanDrawerParams]);
}
