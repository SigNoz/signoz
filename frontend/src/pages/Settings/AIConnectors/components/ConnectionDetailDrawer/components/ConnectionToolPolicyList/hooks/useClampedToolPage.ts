import { useEffect } from 'react';
import { parseAsInteger, useQueryState } from 'nuqs';

import {
	AI_CONNECTORS_PARAMS,
	TOOLS_PAGE_SIZE,
} from 'pages/Settings/AIConnectors/constants';

export function useClampedToolPage(page: number, toolCount: number): number {
	const [, setPage] = useQueryState(
		AI_CONNECTORS_PARAMS.TOOL_PAGE,
		parseAsInteger.withDefault(1),
	);
	const lastPage = Math.max(1, Math.ceil(toolCount / TOOLS_PAGE_SIZE));
	const currentPage = Math.min(Math.max(page, 1), lastPage);

	// The table reads the page from the URL, so an out-of-range page is rewritten there too.
	useEffect(() => {
		if (currentPage !== page) {
			void setPage(currentPage === 1 ? null : currentPage, {
				history: 'replace',
			});
		}
	}, [currentPage, page, setPage]);

	return currentPage;
}
