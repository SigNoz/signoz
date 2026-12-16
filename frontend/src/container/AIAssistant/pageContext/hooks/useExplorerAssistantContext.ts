import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { QueryParams } from 'constants/query';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { DEFAULT_PER_PAGE_VALUE } from 'container/Controls/config';
import { useActiveSavedView } from 'container/SavedViews/hooks/useActiveSavedView';
import {
	TRACES_TABLE_DEFAULT_LIMIT,
	TRACES_TABLE_PAGE_SIZE_KEY,
	TRACES_TABLE_QUERY_PARAMS,
} from 'container/TracesExplorer/TracesTable/constants';
import { usePreferredPageSize } from 'components/TanStackTableView/usePreferredPageSize.store';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import type { Pagination } from 'hooks/queryPagination';
import useUrlQueryData from 'hooks/useUrlQueryData';
import { usePreferenceContext } from 'providers/preferences/context/PreferenceContextProvider';
import { isPreferenceSourcePage } from 'providers/preferences/utils';

import {
	EXPLORER_VIEWS,
	toExplorerDataView,
	toExplorerVisibleFields,
} from '../utils/explorerViews';
import { useAssistantContext } from './useAssistantContext';

interface UseExplorerAssistantContextOptions {
	/** Off while another view, such as live logs, replaces the explorer. */
	enabled?: boolean;
	/** Off while the panel splits the query into charts that each run apart. */
	sendQuery?: boolean;
}

/** Adds the explorer's view: the query that ran, the columns shown and the applied saved view. */
export function useExplorerAssistantContext(
	source: SavedviewtypesSourceDTO,
	{ enabled = true, sendQuery = true }: UseExplorerAssistantContextOptions = {},
): void {
	const { stagedQuery, panelType } = useQueryBuilder();
	const { view, hasUnsavedChanges } = useActiveSavedView(source);
	const preferences = usePreferenceContext();
	const columns = isPreferenceSourcePage(source)
		? (preferences[source].preferences?.columns ?? [])
		: [];
	const viewPanelType = panelType ?? PANEL_TYPES.LIST;
	const { queryData: activeLogId } = useUrlQueryData<string | null>(
		QueryParams.activeLogId,
		null,
	);
	const { queryData: pageSize } = useUrlQueryData<number>(
		QueryParams.pageSize,
		DEFAULT_PER_PAGE_VALUE,
	);
	const { queryData: pagination } = useUrlQueryData<Pagination | undefined>(
		QueryParams.pagination,
	);
	const [preferredTracesLimit] = usePreferredPageSize(
		TRACES_TABLE_PAGE_SIZE_KEY,
	);
	const { queryData: tracesPage } = useUrlQueryData<number>(
		TRACES_TABLE_QUERY_PARAMS.page,
		1,
	);
	const { queryData: tracesLimit } = useUrlQueryData<number>(
		TRACES_TABLE_QUERY_PARAMS.limit,
		preferredTracesLimit ?? TRACES_TABLE_DEFAULT_LIMIT,
	);

	useAssistantContext({
		state: () => {
			const explorerView = EXPLORER_VIEWS[source];
			if (!explorerView || !enabled) {
				return null;
			}
			const showsColumns = !!explorerView.columnPanels?.includes(viewPanelType);
			return {
				dataViews: [
					toExplorerDataView({
						view: explorerView,
						panelType: viewPanelType,
						stagedQuery: sendQuery ? stagedQuery : null,
						list: {
							activeLogId,
							pageSize,
							pagination,
							tracesTablePage: {
								offset: (tracesPage - 1) * tracesLimit,
								limit: tracesLimit,
							},
							columns,
						},
						visibleFields: showsColumns
							? toExplorerVisibleFields(explorerView, viewPanelType, columns)
							: undefined,
						savedView: view
							? {
									id: view.id,
									name: view.spec.displayName,
									dirty: hasUnsavedChanges,
								}
							: undefined,
					}),
				],
			};
		},
	});
}
