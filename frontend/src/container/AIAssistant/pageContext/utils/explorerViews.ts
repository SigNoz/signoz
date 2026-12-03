import {
	DataShapeDTO,
	type DataViewDTO,
	type FieldRefDTO,
	type SavedViewRefDTO,
	KnownDataSignalDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import { mapPanelTypeToRequestType } from 'api/v5/queryRange/prepareQueryRangePayloadV5';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { getListViewQuery as getAIListViewQuery } from 'container/LLMObservability/Explorer/explorerUtils';
import { getListQuery } from 'container/LogsExplorerViews/explorerUtils';
import { getListViewQuery as getTracesListViewQuery } from 'container/TracesExplorer/explorerUtils';
import { mapCompositeQueryFromQuery } from 'lib/newQueryBuilder/queryBuilderMappers/mapCompositeQueryFromQuery';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

interface ExplorerView {
	key: string;
	signal?: string;
	/** Panels that show the user's columns. */
	columnPanels?: PANEL_TYPES[];
	/** The query a list or trace panel fetches its rows with. */
	rowsQuery?: (query: Query) => Query;
}

const ROWS_PANELS = [PANEL_TYPES.LIST, PANEL_TYPES.TRACE];

/** The logs list fetches its first query alone, without grouping. */
function toLogsRowsQuery(query: Query): Query {
	const listQuery = getListQuery(query);
	if (!listQuery) {
		return query;
	}
	return {
		...query,
		builder: {
			...query.builder,
			queryData: [{ ...listQuery, groupBy: [], having: { expression: '' } }],
		},
	};
}

interface ExplorerDataViewInput {
	view: ExplorerView;
	panelType: PANEL_TYPES;
	stagedQuery: Query | null;
	visibleFields?: FieldRefDTO[];
	savedView?: SavedViewRefDTO;
}

/** The view each explorer sends; the AI explorer is a traces explorer whose query type marks it AI. */
export const EXPLORER_VIEWS: Partial<
	Record<SavedviewtypesSourceDTO, ExplorerView>
> = {
	[SavedviewtypesSourceDTO.logs]: {
		key: KnownDataViewKeyDTO.log_explorer,
		signal: KnownDataSignalDTO.logs,
		columnPanels: [PANEL_TYPES.LIST],
		rowsQuery: toLogsRowsQuery,
	},
	[SavedviewtypesSourceDTO.traces]: {
		key: KnownDataViewKeyDTO.trace_explorer,
		signal: KnownDataSignalDTO.traces,
		columnPanels: [PANEL_TYPES.LIST],
		rowsQuery: getTracesListViewQuery,
	},
	[SavedviewtypesSourceDTO.ai_observability]: {
		key: KnownDataViewKeyDTO.trace_explorer,
		signal: KnownDataSignalDTO.traces,
		columnPanels: [PANEL_TYPES.LIST, PANEL_TYPES.TRACE],
		rowsQuery: getAIListViewQuery,
	},
	[SavedviewtypesSourceDTO.metrics]: {
		key: KnownDataViewKeyDTO.metric_chart,
		signal: KnownDataSignalDTO.metrics,
	},
};

const PANEL_SHAPES: Partial<Record<PANEL_TYPES, DataShapeDTO>> = {
	[PANEL_TYPES.LIST]: DataShapeDTO.list,
	[PANEL_TYPES.TRACE]: DataShapeDTO.list,
	[PANEL_TYPES.TABLE]: DataShapeDTO.table,
	[PANEL_TYPES.TIME_SERIES]: DataShapeDTO.timeseries,
	[PANEL_TYPES.BAR]: DataShapeDTO.timeseries,
	[PANEL_TYPES.VALUE]: DataShapeDTO.value,
};

/** The explorer's view as the user sees it; the query is the one that ran, as the panel fetches it. */
export function toExplorerDataView({
	view,
	panelType,
	stagedQuery,
	visibleFields,
	savedView,
}: ExplorerDataViewInput): DataViewDTO {
	const shownQuery =
		stagedQuery && view.rowsQuery && ROWS_PANELS.includes(panelType)
			? view.rowsQuery(stagedQuery)
			: stagedQuery;
	const queries = shownQuery
		? mapCompositeQueryFromQuery(shownQuery, panelType).queries
		: undefined;
	return {
		key: view.key,
		shape: PANEL_SHAPES[panelType] ?? DataShapeDTO.table,
		signal: view.signal,
		focused: true,
		query: queries?.length
			? {
					compositeQuery: { queries },
					requestType: mapPanelTypeToRequestType(panelType) || undefined,
				}
			: undefined,
		visibleFields,
		savedView,
	};
}
