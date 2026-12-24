import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	type MouseEvent as ReactMouseEvent,
} from 'react';
import { Table } from 'antd';
import { OPERATORS } from 'constants/queryBuilder';
import type { DashboardtypesTablePanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import { useResizeObserver } from 'hooks/useDimensions';
import { prepareScalarTables } from 'pages/DashboardPage/DashboardContainer/queryV5/prepareScalarTables';
import { getScalarResults } from 'pages/DashboardPage/DashboardContainer/queryV5/v5ResponseData';

import PanelStyles from '../../panel.module.scss';
import { PanelRendererProps } from '../../types/rendererProps';
import { resolveDecimalPrecision } from '../../utils/chartAppearance/resolvers';
import { resolveInteractionContext } from '../../interactions/resolveContext';
import { getBuilderQueries } from '../../utils/getBuilderQueries';
import { getPanelTimeRange } from '../../utils/getPanelTimeRange';
import { useResizableColumns } from '../../hooks/useResizableColumns';
import NoData from '../../components/NoData/NoData';

import { computeTableLayout, filterTableRows } from '../../utils/recordTable';

import {
	buildTableColumns,
	mapTableThresholds,
	type TableRowData,
} from './tableColumns';

import styles from './TablePanel.module.scss';

/** A group cell's value as a filter takes it; undefined for an empty cell, which `Number` would read as 0. */
function toFilterValue(value: unknown): string | number | undefined {
	if (typeof value === 'string' || typeof value === 'number') {
		return value;
	}
	return typeof value === 'boolean' ? String(value) : undefined;
}

function TablePanelRenderer({
	panelId,
	panel,
	data,
	isFetching,
	refetch,
	searchTerm = '',
	interactions,
}: PanelRendererProps<'signoz/TablePanel'>): JSX.Element {
	// Measure the panel so each page roughly fills it (min 10 rows) with a pinned header.
	const containerRef = useRef<HTMLDivElement>(null);
	const { height } = useResizeObserver(containerRef);
	const { pageSize, scrollY } = useMemo(
		() => computeTableLayout(height),
		[height],
	);

	// `panel` is narrowed to this kind by PanelRendererProps, so no cast needed.
	const spec = useMemo<DashboardtypesTablePanelSpecDTO>(
		() => panel.spec.plugin.spec,
		[panel.spec.plugin.spec],
	);

	const builderQueries = useMemo(
		() => getBuilderQueries(panel.spec.queries || []),
		[panel.spec.queries],
	);

	// V5 joins every query into a single scalar result, so the first non-empty
	// table is the whole panel.
	const table = useMemo(
		() =>
			prepareScalarTables({
				results: getScalarResults(data?.response),
				legendMap: data.legendMap ?? {},
				requestPayload: data.requestPayload,
			}).find((candidate) => candidate.columns.length > 0),
		[data.response, data.legendMap, data.requestPayload],
	);

	const decimalPrecision = useMemo(
		() => resolveDecimalPrecision(spec.formatting?.decimalPrecision),
		[spec.formatting?.decimalPrecision],
	);

	const thresholdsByColumn = useMemo(
		() => mapTableThresholds(spec.thresholds),
		[spec.thresholds],
	);

	const handleCellClick = useCallback(
		({
			columnId,
			record,
			event,
		}: {
			columnId: string;
			record: TableRowData;
			event: ReactMouseEvent<HTMLElement>;
		}): void => {
			if (!table) {
				return;
			}
			// The clicked value column, else the row's first, names the query; the row's
			// group cells filter it. A group cell narrows to that one cell instead.
			const clicked = table.columns.find(
				(column) => (column.id || column.name) === columnId,
			);
			const valueColumn = clicked?.isValueColumn
				? clicked
				: table.columns.find((column) => column.isValueColumn);
			if (!valueColumn) {
				return;
			}
			const groupValue =
				clicked && !clicked.isValueColumn
					? toFilterValue(record[columnId])
					: undefined;
			const context = resolveInteractionContext({
				panelId,
				queryName: valueColumn.queryName,
				builderQueries,
				filters: table.columns.flatMap((column) => {
					const value = toFilterValue(record[column.id || column.name]);
					return column.isValueColumn || value === undefined
						? []
						: [
								{
									filterKey: column.name,
									filterValue: value,
									operator: OPERATORS['='],
								},
							];
				}),
				timeRange: getPanelTimeRange(data.requestPayload),
				cell:
					clicked && groupValue !== undefined
						? { kind: 'group', key: clicked.name, value: groupValue }
						: undefined,
			});
			if (context) {
				interactions?.openMenu(context, { x: event.clientX, y: event.clientY });
			}
		},
		[interactions, panelId, table, builderQueries, data.requestPayload],
	);

	const columns = useMemo(
		() =>
			table
				? buildTableColumns({
						table,
						columnUnits: spec.formatting?.columnUnits ?? {},
						decimalPrecision,
						thresholdsByColumn,
						onCellClick: interactions ? handleCellClick : undefined,
					})
				: [],
		[
			table,
			spec.formatting?.columnUnits,
			decimalPrecision,
			thresholdsByColumn,
			interactions,
			handleCellClick,
		],
	);

	// User-resizable columns, persisted per panel to localStorage.
	const { columns: resizableColumns, components } = useResizableColumns({
		panelId,
		columns: columns ?? [],
	});

	const dataSource = useMemo<TableRowData[]>(
		() =>
			table ? table.rows.map((row, index) => ({ key: index, ...row.data })) : [],
		[table],
	);

	// Header search filters rows client-side (V1 parity); empty term returns the full set, so non-searching tables pay nothing.
	const filteredDataSource = useMemo(
		() => filterTableRows(dataSource, searchTerm),
		[dataSource, searchTerm],
	);

	// Snap back to page 1 on a new search term so the filtered set never lands on a now-empty page.
	const [page, setPage] = useState(1);
	useEffect(() => setPage(1), [searchTerm]);

	// The measured size is only a default; without this the controlled `pageSize`
	// snaps a size-changer pick straight back to the fitted value.
	const [selectedPageSize, setSelectedPageSize] = useState<number>();
	const effectivePageSize = selectedPageSize ?? pageSize;

	const handlePaginationChange = useCallback(
		(nextPage: number, nextPageSize: number): void => {
			setPage(nextPage);
			if (nextPageSize !== effectivePageSize) {
				setSelectedPageSize(nextPageSize);
			}
		},
		[effectivePageSize],
	);

	return (
		<div
			ref={containerRef}
			data-testid="table-panel-renderer"
			className={PanelStyles.panelContainer}
		>
			{!table || dataSource.length === 0 ? (
				<NoData isFetching={isFetching} onRetry={refetch} panel={panel} />
			) : (
				<div className={styles.container}>
					<Table
						size="small"
						columns={resizableColumns}
						components={components}
						dataSource={filteredDataSource}
						pagination={{
							current: page,
							pageSize: effectivePageSize,
							hideOnSinglePage: true,
							size: 'small',
							onChange: handlePaginationChange,
						}}
						scroll={{ x: 'max-content', y: scrollY }}
					/>
				</div>
			)}
		</div>
	);
}

export default TablePanelRenderer;
