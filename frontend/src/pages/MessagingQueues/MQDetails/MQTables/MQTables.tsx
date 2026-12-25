import { useEffect, useMemo, useRef, useState } from 'react';
import { Skeleton } from '@signozhq/ui/skeleton';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';
import logEvent from 'api/common/logEvent';
import { convertToApiError } from 'api/ErrorResponseHandlerForGeneratedAPIs';
import type { RenderErrorResponseDTO } from 'api/generated/services/sigNoz.schemas';
import type { ErrorType } from 'api/generatedAPIInstance';
import TanStackTable, {
	type TableColumnDef,
	type TanStackTableHandle,
} from 'components/TanStackTableView';
import { SOMETHING_WENT_WRONG } from 'constants/api';
import { QueryParams } from 'constants/query';
import { navigate } from 'lib/router/navigation';
import { useAppLocation } from 'lib/router/useAppLocation';
import { useNotifications } from 'hooks/useNotifications';
import useUrlQuery from 'hooks/useUrlQuery';
import { isEmpty } from 'lodash-es';
import {
	ConsumerLagDetailTitle,
	convertToTitleCase,
	MessagingQueueServiceDetailType,
	MessagingQueuesViewType,
	MessagingQueuesViewTypeOptions,
	ProducerLatencyOptions,
	RowData,
	SelectedTimelineQuery,
	setConfigDetail,
} from 'pages/MessagingQueues/MessagingQueuesUtils';
import { isModifierKeyPressed } from 'utils/app';
import { openInNewTab } from 'utils/navigation';

import { formatKafkaValueCell, getKafkaTableColumns } from './kafkaTableQuery';
import { KafkaTableSpec } from './types';
import { useKafkaTableRows } from './useKafkaTableRows';

import './MQTables.styles.scss';

const PAGE_SIZE = 10;

function renderGroupCell(name: string, text: string): JSX.Element {
	if (name !== 'service_name') {
		return (
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="inherit"
				as="span"
				textOverflow="wrap"
			>
				{text}
			</Typography>
		);
	}

	return (
		<Button
			variant="link"
			color="primary"
			size="md"
			onClick={(e): void => {
				e.preventDefault();
				e.stopPropagation();
				const path = `/services/${encodeURIComponent(text)}`;
				if (isModifierKeyPressed(e)) {
					openInNewTab(path);
				} else {
					navigate(path);
				}
			}}
		>
			{text}
		</Button>
	);
}

function getColumns(spec: KafkaTableSpec): TableColumnDef<RowData>[] {
	const groupColumns = new Set<string>(spec.groupBy);
	const names = getKafkaTableColumns(spec);
	return names.map((name) => ({
		id: name,
		header: convertToTitleCase(name),
		accessorFn: (row): string | number => row[name],
		cell: ({ row }): JSX.Element | string =>
			groupColumns.has(name)
				? renderGroupCell(name, String(row[name] ?? ''))
				: formatKafkaValueCell(row[name]),
		enableMove: false,
		enableRemove: false,
		width: { default: `${100 / names.length}%` },
	}));
}

// eslint-disable-next-line sonarjs/cognitive-complexity
function MessagingQueuesTable({
	currentTab,
	selectedView,
	spec,
	startMs,
	endMs,
	validConfigPresent = false,
	type = 'Detail',
	option = ProducerLatencyOptions.Producers,
}: {
	currentTab?: MessagingQueueServiceDetailType;
	selectedView: MessagingQueuesViewTypeOptions;
	spec: KafkaTableSpec;
	startMs: number;
	endMs: number;
	validConfigPresent?: boolean;
	type?: 'Detail' | 'Overview';
	option?: ProducerLatencyOptions;
}): JSX.Element {
	const { notifications } = useNotifications();
	const urlQuery = useUrlQuery();
	const timelineQuery = decodeURIComponent(
		urlQuery.get(QueryParams.selectedTimelineQuery) || '',
	);

	const timelineQueryData: SelectedTimelineQuery = useMemo(
		() => (timelineQuery ? JSON.parse(timelineQuery) : {}),
		[timelineQuery],
	);

	const configDetails = decodeURIComponent(
		urlQuery.get(QueryParams.configDetail) || '',
	);

	const configDetailQueryData: {
		[key: string]: string;
	} = useMemo(
		() => (configDetails ? JSON.parse(configDetails) : {}),
		[configDetails],
	);

	const handleConsumerDetailsOnError = (
		error: ErrorType<RenderErrorResponseDTO>,
	): void => {
		notifications.error({
			message: convertToApiError(error)?.getErrorMessage() || SOMETHING_WENT_WRONG,
		});
	};

	const { data, isFetching, error, isError } = useKafkaTableRows({
		spec,
		startMs,
		endMs,
		enabled: validConfigPresent,
		onError: handleConsumerDetailsOnError,
	});

	const tableData = useMemo(() => data ?? [], [data]);
	const columns = useMemo(() => getColumns(spec), [spec]);

	const tableRef = useRef<TanStackTableHandle>(null);
	const [page, setPage] = useState(1);
	const pageData = tableData.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

	useEffect(() => {
		if (page > 1 && (page - 1) * PAGE_SIZE >= tableData.length) {
			tableRef.current?.goToPage(1);
		}
	}, [page, tableData.length]);

	const [selectedRowKey, setSelectedRowKey] = useState<string>();
	const [, setSelectedRows] = useState<any>();
	const location = useAppLocation();

	const selectedRowKeyGenerator = (record: RowData): string =>
		`${record.key}_${selectedView}_${spec.kind}`;

	useEffect(() => {
		if (isEmpty(configDetailQueryData)) {
			setSelectedRowKey(undefined);
			setSelectedRows({});
		}
	}, [configDetailQueryData]);

	const onRowClick = (record: RowData): void => {
		if (selectedRowKeyGenerator(record) === selectedRowKey) {
			setSelectedRowKey(undefined);
			setSelectedRows({});
			setConfigDetail(urlQuery, location, {});
		} else {
			setSelectedRowKey(selectedRowKeyGenerator(record));
			setSelectedRows(record);

			if (!isEmpty(record)) {
				setConfigDetail(urlQuery, location, record);
			}
		}
	};

	const subtitle =
		selectedView === MessagingQueuesViewType.consumerLag.value
			? `${timelineQueryData?.group || ''} ${timelineQueryData?.topic || ''} ${
					timelineQueryData?.partition || ''
				}`
			: `${configDetailQueryData?.service_name || ''} ${
					configDetailQueryData?.topic || ''
				} ${configDetailQueryData?.partition || ''}`;

	const prevTableDataRef = useRef<string>(undefined);

	useEffect(() => {
		if (tableData.length > 0 && type === 'Overview') {
			const currentTableData = JSON.stringify(tableData);

			if (currentTableData !== prevTableDataRef.current) {
				logEvent(`MQ Kafka: ${MessagingQueuesViewType[selectedView].label}`, {
					dataRender: tableData.length,
				});
				prevTableDataRef.current = currentTableData;
			}
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [option, JSON.stringify(tableData), selectedView]);

	useEffect(() => {
		if (tableData.length > 0 && type === 'Detail') {
			const currentTableData = JSON.stringify(tableData);

			if (currentTableData !== prevTableDataRef.current) {
				logEvent(
					`MQ Kafka: ${MessagingQueuesViewType[selectedView].label} - details`,
					{
						dataRender: tableData.length,
						activeTab: currentTab,
						topic: configDetailQueryData?.topic,
						partition: configDetailQueryData?.partition,
						serviceName: configDetailQueryData?.service_name,
					},
				);
				prevTableDataRef.current = currentTableData;
			}
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [currentTab, JSON.stringify(tableData), selectedView]);

	return (
		<div className="mq-tables-container">
			{!validConfigPresent ? (
				<div className="no-data-style">
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						{selectedView === MessagingQueuesViewType.consumerLag.value
							? 'Click on a co-ordinate above to see the details'
							: 'Click on a row above to see the details'}
					</Typography>
					<Skeleton />
				</div>
			) : isError ? (
				<div className="no-data-style">
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						{convertToApiError(error)?.getErrorMessage() || SOMETHING_WENT_WRONG}
					</Typography>
				</div>
			) : (
				<>
					{currentTab && (
						<div className="mq-table-title">
							{ConsumerLagDetailTitle[currentTab]}
							<div className="mq-table-subtitle">{subtitle}</div>
						</div>
					)}
					<TanStackTable<RowData>
						ref={tableRef}
						testId={`mq-table-${type.toLowerCase()}`}
						className="mq-table"
						columns={columns}
						data={pageData}
						isLoading={isFetching}
						getRowKey={selectedRowKeyGenerator}
						isRowActive={(record): boolean =>
							selectedRowKeyGenerator(record) === selectedRowKey
						}
						onRowClick={type !== 'Detail' ? onRowClick : undefined}
						pagination={{
							total: tableData.length,
							defaultLimit: PAGE_SIZE,
							showPageSize: false,
							showTotalCount: tableData.length > PAGE_SIZE,
							onPageChange: setPage,
						}}
						paginationClassname={
							type === 'Detail' ? 'mq-table-pagination-left' : undefined
						}
						emptyContent={
							<Typography
								variant="paragraph"
								size="base"
								weight="regular"
								color="inherit"
								as="span"
								textOverflow="wrap"
							>
								No data
							</Typography>
						}
						disableVirtualScroll
					/>
				</>
			)}
		</div>
	);
}

export default MessagingQueuesTable;
