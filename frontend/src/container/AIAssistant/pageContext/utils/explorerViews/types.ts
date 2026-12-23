import type {
	KnownDataSignalDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import type { TelemetryFieldKey } from 'api/v5/v5';
import type { PANEL_TYPES } from 'constants/queryBuilder';
import type { Pagination } from 'hooks/queryPagination';
import type { GetQueryResultsProps } from 'lib/dashboard/getQueryResults';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

export interface ExplorerView {
	key: KnownDataViewKeyDTO;
	signal: KnownDataSignalDTO;
	/** The only panel an explorer without a panel switch draws; its URL names none. */
	panelType?: PANEL_TYPES;
	/** Panels that show the user's columns. */
	columnPanels?: PANEL_TYPES[];
	/** Panels that pin the timestamp column first. */
	timestampPanels?: PANEL_TYPES[];
	/** The query a list or trace panel fetches its rows with. */
	rowsQuery?: (query: Query, panelType: PANEL_TYPES, list: ListParams) => Query;
	/** The page and columns that panel sends with its rows query. */
	tableParams?: (
		rowsQuery: Query,
		panelType: PANEL_TYPES,
		list: ListParams,
	) => GetQueryResultsProps['tableParams'];
}

/** URL and preference state the list and trace panels send with their query. */
export interface ListParams {
	activeLogId?: string | null;
	pageSize?: number;
	/** The AI explorer's page. */
	pagination?: Pagination;
	/** The traces explorer's Traces tab page. */
	tracesTablePage?: Pagination;
	columns?: TelemetryFieldKey[];
}
