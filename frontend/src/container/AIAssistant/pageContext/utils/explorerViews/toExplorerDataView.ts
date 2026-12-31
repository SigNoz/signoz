import type {
	DataViewDTO,
	FieldRefDTO,
	SavedViewRefDTO,
} from '@signozhq/noz-client';
import {
	mapPanelTypeToRequestType,
	prepareQueryRangePayloadV5,
} from 'api/v5/queryRange/prepareQueryRangePayloadV5';
import { PANEL_TYPES } from 'constants/queryBuilder';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import { toDataShape } from '../dataShapes';
import type { ExplorerView, ListParams } from './types';

const ROWS_PANELS = [PANEL_TYPES.LIST, PANEL_TYPES.TRACE];

interface ExplorerDataViewInput {
	view: ExplorerView;
	panelType: PANEL_TYPES;
	stagedQuery: Query | null;
	list?: ListParams;
	visibleFields?: FieldRefDTO[];
	savedView?: SavedViewRefDTO;
}

/** The explorer's view as the user sees it; the query is the one that ran, as the panel fetches it. */
export function toExplorerDataView({
	view,
	panelType,
	stagedQuery,
	list = {},
	visibleFields,
	savedView,
}: ExplorerDataViewInput): DataViewDTO {
	const rowsQuery =
		stagedQuery && view.rowsQuery && ROWS_PANELS.includes(panelType)
			? view.rowsQuery(stagedQuery, panelType, list)
			: null;
	const shownQuery = rowsQuery ?? stagedQuery;
	const queries = shownQuery
		? prepareQueryRangePayloadV5({
				query: shownQuery,
				graphType: panelType,
				selectedTime: 'GLOBAL_TIME',
				tableParams: rowsQuery
					? view.tableParams?.(rowsQuery, panelType, list)
					: undefined,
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
