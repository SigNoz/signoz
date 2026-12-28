import { useCallback, useMemo } from 'react';
import { QueryParams } from 'constants/query';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { useGetPanelTypesQueryParam } from 'hooks/queryBuilder/useGetPanelTypesQueryParam';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import {
	ICurrentQueryData,
	useHandleExplorerTabChange,
} from 'hooks/useHandleExplorerTabChange';
import { defaultTo } from 'lodash-es';
import { useQueryState } from 'nuqs';
import { DataSource } from 'types/common/queryBuilder';
import {
	explorerViewToPanelType,
	panelTypeToExplorerView,
} from 'utils/explorerUtils';
import { parseAsJsonNoValidate } from 'utils/nuqsParsers';

import { ExplorerViews } from './utils';

interface UseLogsExplorerView {
	selectedView: ExplorerViews;
	handleChangeSelectedView: (
		view: ExplorerViews,
		querySearchParameters?: ICurrentQueryData,
	) => void;
}

// Patterns runs on the list panel type, so the view lives in its own param,
// JSON-encoded like `panelTypes` because the query builder redirect writes it.
export function useLogsExplorerView(): UseLogsExplorerView {
	const panelTypesFromUrl = useGetPanelTypesQueryParam(PANEL_TYPES.LIST);
	const [viewParam, setViewParam] = useQueryState(
		QueryParams.logsExplorerView,
		parseAsJsonNoValidate<string>().withOptions({ history: 'push' }),
	);

	const { handleSetConfig, panelType } = useQueryBuilder();
	const { handleExplorerTabChange } = useHandleExplorerTabChange();

	const selectedView = useMemo(
		() =>
			viewParam === ExplorerViews.PATTERNS
				? ExplorerViews.PATTERNS
				: panelTypeToExplorerView[panelTypesFromUrl],
		[viewParam, panelTypesFromUrl],
	);

	const handleChangeSelectedView = useCallback(
		(view: ExplorerViews, querySearchParameters?: ICurrentQueryData): void => {
			const nextPanelType = defaultTo(
				explorerViewToPanelType[view],
				PANEL_TYPES.LIST,
			);

			handleSetConfig(nextPanelType, DataSource.LOGS);

			const toPatterns = view === ExplorerViews.PATTERNS;
			if (toPatterns === (selectedView === ExplorerViews.PATTERNS)) {
				handleExplorerTabChange(nextPanelType, querySearchParameters);
				return;
			}

			const nextViewParam = toPatterns ? ExplorerViews.PATTERNS : null;
			// handleExplorerTabChange skips the redirect when the panel type is unchanged.
			if (nextPanelType === panelType && !querySearchParameters) {
				void setViewParam(nextViewParam);
				return;
			}

			handleExplorerTabChange(
				nextPanelType,
				querySearchParameters,
				undefined,
				undefined,
				{ [QueryParams.logsExplorerView]: nextViewParam },
			);
		},
		[
			handleSetConfig,
			handleExplorerTabChange,
			selectedView,
			panelType,
			setViewParam,
		],
	);

	return { selectedView, handleChangeSelectedView };
}
