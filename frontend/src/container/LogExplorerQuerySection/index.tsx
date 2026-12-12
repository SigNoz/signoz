import { memo, useMemo } from 'react';
import { TelemetrytypesFieldContextDTO } from 'api/generated/services/sigNoz.schemas';
import { QueryBuilderV2 } from 'components/QueryBuilderV2/QueryBuilderV2';
import { initialQueriesMap, PANEL_TYPES } from 'constants/queryBuilder';
import { useGetPanelTypesQueryParam } from 'hooks/queryBuilder/useGetPanelTypesQueryParam';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { useShareBuilderUrl } from 'hooks/queryBuilder/useShareBuilderUrl';
import { ExplorerViews } from 'pages/LogsExplorer/utils';
import { DataSource } from 'types/common/queryBuilder';

function LogExplorerQuerySection({
	selectedView,
}: {
	selectedView: ExplorerViews;
}): JSX.Element {
	const { updateAllQueriesOperators } = useQueryBuilder();

	const panelTypes = useGetPanelTypesQueryParam(PANEL_TYPES.LIST);
	const defaultValue = useMemo(
		() =>
			updateAllQueriesOperators(
				initialQueriesMap.logs,
				PANEL_TYPES.LIST,
				DataSource.LOGS,
			),
		[updateAllQueriesOperators],
	);

	useShareBuilderUrl({ defaultValue });

	return (
		<QueryBuilderV2
			isRawQuery={panelTypes === PANEL_TYPES.LIST}
			config={{ initialDataSource: DataSource.LOGS, queryVariant: 'static' }}
			panelType={panelTypes}
			showOnlyWhereClause={
				selectedView === ExplorerViews.LIST ||
				selectedView === ExplorerViews.PATTERNS
			}
			filterKeyContext={
				selectedView === ExplorerViews.PATTERNS
					? TelemetrytypesFieldContextDTO.resource
					: undefined
			}
		/>
	);
}

export default memo(LogExplorerQuerySection);
