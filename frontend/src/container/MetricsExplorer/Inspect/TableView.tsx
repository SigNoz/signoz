import { useCallback, useMemo, useState } from 'react';
import { Pagination } from '@signozhq/ui/pagination';
import { Spinner } from '@signozhq/ui/spinner';
import { Typography } from '@signozhq/ui/typography';
import TanStackTable, {
	type TableColumnDef,
} from 'components/TanStackTableView';
import Flex from 'periscope/components/Flex/Flex';

import { InspectMetricsSeries, TableViewProps } from './types';
import { formatTimestampToFullDateTime } from './utils';

const PAGE_SIZE = 10;

interface TableViewRow {
	key: string;
	labels: Record<string, JSX.Element>;
	values: JSX.Element;
}

const STATIC_COLUMN: Pick<
	TableColumnDef<TableViewRow>,
	'enableMove' | 'enableResize' | 'enableRemove' | 'canBeHidden'
> = {
	enableMove: false,
	enableResize: false,
	enableRemove: false,
	canBeHidden: false,
};

const getRowKey = (row: TableViewRow): string => row.key;

function TableView({
	inspectMetricsTimeSeries,
	setShowExpandedView,
	setExpandedViewOptions,
	isInspectMetricsRefetching,
	metricInspectionAppliedOptions,
}: TableViewProps): JSX.Element {
	const [page, setPage] = useState(1);
	const isSpaceAggregatedWithoutLabel = useMemo(
		() =>
			!!metricInspectionAppliedOptions.spaceAggregationOption &&
			metricInspectionAppliedOptions.spaceAggregationLabels.length === 0,
		[metricInspectionAppliedOptions],
	);
	const labelKeys = useMemo(() => {
		if (isSpaceAggregatedWithoutLabel) {
			return [];
		}
		if (inspectMetricsTimeSeries.length > 0) {
			return Object.keys(inspectMetricsTimeSeries[0].labels);
		}
		return [];
	}, [inspectMetricsTimeSeries, isSpaceAggregatedWithoutLabel]);

	const getDynamicColumnStyle = (strokeColor?: string): React.CSSProperties => {
		const style: React.CSSProperties = {
			maxWidth: '200px',
			whiteSpace: 'nowrap',
			overflow: 'hidden',
			textOverflow: 'ellipsis',
		};
		if (strokeColor) {
			style.color = strokeColor;
		}
		return style;
	};

	const columns = useMemo<TableColumnDef<TableViewRow>[]>(
		() => [
			...labelKeys.map((label) => ({
				...STATIC_COLUMN,
				id: `label-${label}`,
				header: label,
				cell: ({ row }: { row: TableViewRow }): JSX.Element => row.labels[label],
			})),
			{
				...STATIC_COLUMN,
				id: 'values',
				header: 'Values',
				pin: 'right',
				cell: ({ row }): JSX.Element => row.values,
			},
		],
		[labelKeys],
	);
	const openExpandedView = useCallback(
		(series: InspectMetricsSeries, value: string, timestamp: number): void => {
			setShowExpandedView(true);
			setExpandedViewOptions({
				x: timestamp,
				y: Number(value),
				value: Number(value),
				timestamp,
				timeSeries: series,
			});
		},
		[setShowExpandedView, setExpandedViewOptions],
	);

	const dataSource = useMemo<TableViewRow[]>(
		() =>
			inspectMetricsTimeSeries.map((series, index) => {
				const labelData = labelKeys.reduce(
					(acc, label) => {
						acc[label] = (
							<div style={getDynamicColumnStyle(series.strokeColor)}>
								{series.labels[label]}
							</div>
						);
						return acc;
					},
					{} as Record<string, JSX.Element>,
				);

				return {
					key: String(index),
					labels: labelData,
					values: (
						<div className="table-view-values-header">
							<Flex gap={8}>
								{series.values.map((value) => {
									const formattedValue = `(${formatTimestampToFullDateTime(
										value.timestamp,
										true,
									)}, ${value.value})`;
									return (
										<div
											key={formattedValue}
											className="table-view-value"
											onClick={(): void =>
												openExpandedView(series, value.value, value.timestamp)
											}
										>
											<Typography
												variant="paragraph"
												size="base"
												weight="regular"
												color="inherit"
												as="span"
												textOverflow="visible"
											>
												{formattedValue}
											</Typography>
										</div>
									);
								})}
							</Flex>
						</div>
					),
				};
			}),
		[inspectMetricsTimeSeries, labelKeys, openExpandedView],
	);

	const lastPage = Math.max(1, Math.ceil(dataSource.length / PAGE_SIZE));
	const currentPage = Math.min(page, lastPage);
	const pageRows = dataSource.slice(
		(currentPage - 1) * PAGE_SIZE,
		currentPage * PAGE_SIZE,
	);

	return (
		<div
			className="inspect-metrics-table-view"
			aria-busy={isInspectMetricsRefetching}
		>
			<TanStackTable<TableViewRow>
				className="inspect-metrics-table"
				columns={columns}
				data={pageRows}
				getRowKey={getRowKey}
				disableVirtualScroll
			/>
			{isInspectMetricsRefetching && (
				<div
					className="inspect-metrics-table-loading"
					role="status"
					aria-label="Loading"
				>
					<Spinner />
				</div>
			)}
			{dataSource.length > PAGE_SIZE && (
				<Pagination
					current={currentPage}
					pageSize={PAGE_SIZE}
					total={dataSource.length}
					onPageChange={setPage}
				/>
			)}
		</div>
	);
}

export default TableView;
