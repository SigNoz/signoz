import {
	type DataViewDTO,
	type FieldRefDTO,
	type SavedViewRefDTO,
	KnownDataSignalDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import {
	mapPanelTypeToRequestType,
	prepareQueryRangePayloadV5,
} from 'api/v5/queryRange/prepareQueryRangePayloadV5';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import type { TelemetryFieldKey } from 'api/v5/v5';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { TRACE_VIEW_DEFAULT_ORDER_BY } from 'container/LLMObservability/Explorer/constants';
import { getListViewQuery as getAIListViewQuery } from 'container/LLMObservability/Explorer/explorerUtils';
import {
	getListQuery,
	getQueryByPanelType,
} from 'container/LogsExplorerViews/explorerUtils';
import { getListViewQuery as getTracesListViewQuery } from 'container/TracesExplorer/explorerUtils';
import { TIMESTAMP_FIELD } from 'container/TracesExplorer/ListView/configs';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import { getListOrderBy } from 'utils/explorerUtils';

import { toDataShape } from './dataShapes';

export interface ExplorerView {
	key: KnownDataViewKeyDTO;
	signal: KnownDataSignalDTO;
	/** Panels that show the user's columns. */
	columnPanels?: PANEL_TYPES[];
	/** Panels that pin the timestamp column first. */
	timestampPanels?: PANEL_TYPES[];
	/** The query a list or trace panel fetches its rows with. */
	rowsQuery?: (query: Query, panelType: PANEL_TYPES, list: ListParams) => Query;
}

/** URL state the logs list adds to its first page. */
export interface ListParams {
	activeLogId?: string | null;
	pageSize?: number;
}

const ROWS_PANELS = [PANEL_TYPES.LIST, PANEL_TYPES.TRACE];

/** The logs list's first page; a copied log link keeps only that log and older ones. */
function toLogsRowsQuery(
	query: Query,
	_panelType: PANEL_TYPES,
	{ activeLogId, pageSize }: ListParams,
): Query {
	const listQuery = getListQuery(query);
	if (!listQuery) {
		return query;
	}
	return (
		getQueryByPanelType(query, PANEL_TYPES.LIST, {
			filters: listQuery.filters,
			filter: listQuery.filter,
			activeLogId,
			pageSize,
			orderBy: getListOrderBy(query),
		}) ?? query
	);
}

/** Only the traces List tab applies the user's sort; the Traces tab sends none. */
function toTracesRowsQuery(query: Query, panelType: PANEL_TYPES): Query {
	return panelType === PANEL_TYPES.LIST
		? getTracesListViewQuery(query, getListOrderBy(query))
		: getTracesListViewQuery(query);
}

/** The AI trace view falls back to its own default sort. */
function toAIRowsQuery(query: Query, panelType: PANEL_TYPES): Query {
	const fallback =
		panelType === PANEL_TYPES.TRACE ? TRACE_VIEW_DEFAULT_ORDER_BY : undefined;
	return getAIListViewQuery(query, getListOrderBy(query, fallback));
}

interface ExplorerDataViewInput {
	view: ExplorerView;
	panelType: PANEL_TYPES;
	stagedQuery: Query | null;
	list?: ListParams;
	visibleFields?: FieldRefDTO[];
	savedView?: SavedViewRefDTO;
}

/** The view each explorer sends; the AI explorer is a traces explorer whose query type marks it AI. */
export const EXPLORER_VIEWS: Record<
	SavedviewtypesSourceDTO,
	ExplorerView | null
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
		timestampPanels: [PANEL_TYPES.LIST],
		rowsQuery: toTracesRowsQuery,
	},
	[SavedviewtypesSourceDTO.ai_observability]: {
		key: KnownDataViewKeyDTO.trace_explorer,
		signal: KnownDataSignalDTO.traces,
		columnPanels: [PANEL_TYPES.LIST, PANEL_TYPES.TRACE],
		timestampPanels: [PANEL_TYPES.LIST],
		rowsQuery: toAIRowsQuery,
	},
	[SavedviewtypesSourceDTO.metrics]: {
		key: KnownDataViewKeyDTO.metric_chart,
		signal: KnownDataSignalDTO.metrics,
	},
	[SavedviewtypesSourceDTO.meter]: null,
	[SavedviewtypesSourceDTO.audit]: null,
};

/** The explorer's view as the user sees it; the query is the one that ran, as the panel fetches it. */
export function toExplorerDataView({
	view,
	panelType,
	stagedQuery,
	list = {},
	visibleFields,
	savedView,
}: ExplorerDataViewInput): DataViewDTO {
	const shownQuery =
		stagedQuery && view.rowsQuery && ROWS_PANELS.includes(panelType)
			? view.rowsQuery(stagedQuery, panelType, list)
			: stagedQuery;
	const queries = shownQuery
		? prepareQueryRangePayloadV5({
				query: shownQuery,
				graphType: panelType,
				selectedTime: 'GLOBAL_TIME',
			}).queryPayload.compositeQuery.queries
		: undefined;
	return {
		key: view.key,
		shape: toDataShape(panelType),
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

export function toVisibleFields(columns: TelemetryFieldKey[]): FieldRefDTO[] {
	return columns.map(({ name, fieldContext }) =>
		fieldContext ? { name, fieldContext } : { name },
	);
}

/** The columns an explorer panel shows, with the timestamp first where the panel pins it. */
export function toExplorerVisibleFields(
	view: ExplorerView,
	panelType: PANEL_TYPES,
	columns: TelemetryFieldKey[],
): FieldRefDTO[] {
	return toVisibleFields(
		view.timestampPanels?.includes(panelType)
			? [
					TIMESTAMP_FIELD,
					...columns.filter(({ name }) => name !== TIMESTAMP_FIELD.name),
				]
			: columns,
	);
}
