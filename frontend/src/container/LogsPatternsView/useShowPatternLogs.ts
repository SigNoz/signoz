import { useCallback } from 'react';
import { getFilter } from 'api/v5/queryRange/prepareQueryRangePayloadV5';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { ChangeViewFunctionType } from 'hooks/useHandleExplorerTabChange';
import { ExplorerViews } from 'pages/LogsExplorer/utils';

import { addPatternToExpression, PatternFilterMode } from './utils';

export function useShowPatternLogs(
	handleChangeSelectedView: ChangeViewFunctionType,
	filterMode: PatternFilterMode,
): (template: string) => void {
	const { stagedQuery, updateQueriesData } = useQueryBuilder();

	return useCallback(
		(template: string): void => {
			if (!stagedQuery || !template) {
				return;
			}

			const query = updateQueriesData(stagedQuery, 'queryData', (item, index) =>
				index === 0
					? {
							...item,
							filter: {
								expression: addPatternToExpression(
									getFilter(item).expression,
									template,
									filterMode,
								),
							},
						}
					: item,
			);

			handleChangeSelectedView(ExplorerViews.LIST, { query });
		},
		[stagedQuery, updateQueriesData, handleChangeSelectedView, filterMode],
	);
}
