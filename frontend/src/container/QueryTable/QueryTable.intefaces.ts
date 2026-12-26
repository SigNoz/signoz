import { ReactNode } from 'react';
import type {
	ResizeTableColumn,
	ResizeTableProps,
} from 'components/ResizeTable';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { DownloadOptions } from 'container/Download/Download.types';
import { RowData } from 'lib/query/createTableColumnsFromQuery';
import { ContextLinksData } from 'types/api/widgets/widget';
import { Query } from 'types/api/queryBuilder/queryBuilderData';
import { QueryRangeRequestV5 } from 'types/api/v5/queryRange';
import { QueryDataV3 } from 'types/api/widgets/getQuery';

export type QueryTableProps = Omit<
	ResizeTableProps<RowData>,
	'columns' | 'dataSource'
> & {
	queryTableData: QueryDataV3[];
	query: Query;
	renderActionCell?: (record: RowData) => ReactNode;
	modifyColumns?: (
		columns: ResizeTableColumn<RowData>[],
	) => ResizeTableColumn<RowData>[];
	renderColumnCell?: Record<string, (...args: any[]) => ReactNode>;
	downloadOption?: DownloadOptions;
	columns?: ResizeTableColumn<RowData>[];
	dataSource?: RowData[];
	searchTerm?: string;
	widgetId?: string;
	enableDrillDown?: boolean;
	contextLinks?: ContextLinksData;
	panelType?: PANEL_TYPES;
	queryRangeRequest?: QueryRangeRequestV5;
};
