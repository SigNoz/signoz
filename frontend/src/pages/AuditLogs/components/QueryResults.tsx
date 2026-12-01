import React, { CSSProperties, useCallback, useMemo, useRef } from 'react';
import { Card } from 'antd';
import { Typography } from '@signozhq/ui/typography';
import ErrorInPlace from 'components/ErrorInPlace/ErrorInPlace';
import { LogsLoading } from 'container/LogsLoading/LogsLoading';
import { useIsDarkMode } from 'hooks/useDarkMode';
import APIError from 'types/api/error';
import TanStackTable, {
	RowClickContext,
	TanStackTableHandle,
} from 'components/TanStackTableView';

import { AuditLog } from '../AuditLogs.types';
import {
	getAuditFieldValue,
	getListMarginTop,
	getRowHoverColor,
} from '../AuditLogs.utils';

import styles from './QueryResults.module.scss';
import { useAuditLogColumns } from '../hooks/useAuditLogColumns';
import { useAuditLogDetail } from '../hooks/useAuditLogDetail';
import { DetailsDrawer } from './DetailsDrawer';
import { LoadingFooter } from './LoadingFooter';
import useScrollToLog from '@/hooks/logs/useScrollToLog';
import { useCopyLogLink } from '@/hooks/logs/useCopyLogLink';
import { useAddToQuery } from '@/hooks/logs/useAddToQuery';
import { CARD_BODY_STYLE } from 'constants/card';
import { useAuditLogsOptionsStore } from '../hooks/useAuditLogsOptionsStore';
import OverlayScrollbar from '@/components/OverlayScrollbar/OverlayScrollbar';
import { Virtuoso, VirtuosoHandle } from 'react-virtuoso';
import RawLogView from '@/components/Logs/RawLogView';
import ListLogView from '@/components/Logs/ListLogView';

interface QueryResultsProps {
	logs: AuditLog[];
	isLoading: boolean;
	isFetching: boolean;
	isError: boolean;
	error: APIError | null;
	onEndReached: () => void;
}

export function QueryResults({
	logs,
	isLoading,
	isFetching,
	isError,
	error,
	onEndReached,
}: QueryResultsProps): JSX.Element {
	const { columns, fontSize, rawFields } = useAuditLogColumns();
	const isDarkMode = useIsDarkMode();
	const format = useAuditLogsOptionsStore((state) => state.format);
	const maxLines = useAuditLogsOptionsStore((state) => state.maxLines);

	const ref = useRef<TanStackTableHandle | VirtuosoHandle>(null);

	const { activeLog, handleSetActiveLog, handleCloseLogDetail } =
		useAuditLogDetail();

	const { activeLogId: deeplinkActiveLogId } = useCopyLogLink();

	const onAddToQuery = useAddToQuery();

	const deeplinkActiveLogIndex = useMemo(
		() => logs.findIndex(({ id }) => id === deeplinkActiveLogId),
		[logs, deeplinkActiveLogId],
	);
	const showLoading = isLoading || (isFetching && logs.length === 0);
	const showError = !showLoading && isError && !!error;
	const showEmpty = !showLoading && !showError && logs.length === 0;
	const showTable = !showLoading && !showError && logs.length > 0;

	const handleScrollToLog = useScrollToLog({ logs, virtuosoRef: ref });

	const getItemContent = useCallback(
		(_: number, log: AuditLog) => {
			if (format === 'raw') {
				return (
					<div key={log.id}>
						<RawLogView<AuditLog>
							data={log}
							isActiveLog={activeLog?.id === log.id}
							linesPerRow={maxLines}
							selectedFields={rawFields}
							getFieldValue={getAuditFieldValue}
							showActions
							fontSize={fontSize}
							onSetActiveLog={handleSetActiveLog}
							onClearActiveLog={handleCloseLogDetail}
						/>
					</div>
				);
			}
			if (format === 'list') {
				return (
					<div key={log.id}>
						<ListLogView<AuditLog>
							logData={log}
							isActiveLog={activeLog?.id === log.id}
							activeLog={activeLog}
							linesPerRow={maxLines}
							selectedFields={rawFields}
							getFieldValue={getAuditFieldValue}
							showActions
							fontSize={fontSize}
							onAddToQuery={onAddToQuery}
							onSetActiveLog={handleSetActiveLog}
							onClearActiveLog={handleCloseLogDetail}
						/>
					</div>
				);
			}
			return null;
		},
		[
			format,
			maxLines,
			fontSize,
			rawFields,
			activeLog,
			handleSetActiveLog,
			handleCloseLogDetail,
			onAddToQuery,
		],
	);

	const cardStyle = useMemo(
		() => ({ width: '100%', marginTop: getListMarginTop(fontSize) }),
		[fontSize],
	);

	const getRowKey = useCallback((log: AuditLog): string => log.id, []);

	const getRowTestId = useCallback(
		(log: AuditLog): string => `audit-logs-table-row-${log.id}`,
		[],
	);

	const getRowStyle = useCallback(
		(log: AuditLog): CSSProperties =>
			({
				'--row-active-bg': getRowHoverColor(isDarkMode, log),
				'--row-hover-bg': getRowHoverColor(isDarkMode, log),
			}) as CSSProperties,
		[isDarkMode],
	);

	const isRowActive = useCallback(
		(log: AuditLog): boolean => log.id === activeLog?.id,
		[activeLog],
	);

	const getRowClassName = useCallback(
		(log: AuditLog): string =>
			log.id === deeplinkActiveLogId ? styles.linkedRow : '',
		[deeplinkActiveLogId],
	);

	const onRowClick = useCallback(
		(log: AuditLog, _itemKey: string, { isActive }: RowClickContext): void => {
			if (isActive) {
				handleCloseLogDetail();
				return;
			}
			handleSetActiveLog(log);
		},
		[handleCloseLogDetail, handleSetActiveLog],
	);

	return (
		<div className={styles.container}>
			{showLoading && <LogsLoading />}

			{showError && <ErrorInPlace error={error} data-testid="audit-logs-error" />}

			{showEmpty && (
				<div className={styles.empty} data-testid="audit-logs-empty">
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="p"
						align="center"
						textOverflow="wrap"
					>
						No audit logs found for this query.
					</Typography>
				</div>
			)}

			{showTable && (
				<div
					className={styles.results}
					data-testid="audit-logs-results"
					data-log-detail-ignore="true"
				>
					{format === 'table' ? (
						<TanStackTable<AuditLog>
							ref={ref as React.Ref<TanStackTableHandle>}
							testId="audit-logs-table"
							columns={columns}
							data={logs}
							isLoading={isFetching}
							getRowKey={getRowKey}
							getRowTestId={getRowTestId}
							getRowStyle={getRowStyle}
							onEndReached={onEndReached}
							isRowActive={isRowActive}
							activeRowIndex={deeplinkActiveLogIndex}
							getRowClassName={getRowClassName}
							cellTypographySize={fontSize}
							plainTextCellLineClamp={maxLines}
							onRowClick={onRowClick}
						/>
					) : (
						<Card style={cardStyle} bodyStyle={CARD_BODY_STYLE}>
							<OverlayScrollbar isVirtuoso>
								<Virtuoso
									data-testid="logs-list-virtuoso-scroller"
									key={deeplinkActiveLogIndex || 'logs-virtuoso'}
									ref={ref as React.Ref<VirtuosoHandle>}
									initialTopMostItemIndex={
										deeplinkActiveLogIndex !== -1 ? deeplinkActiveLogIndex : 0
									}
									data={logs}
									endReached={onEndReached}
									totalCount={logs.length}
									itemContent={getItemContent}
									components={isFetching ? { Footer: LoadingFooter } : {}}
								/>
							</OverlayScrollbar>
						</Card>
					)}
				</div>
			)}
			<DetailsDrawer
				logs={logs}
				activeLog={activeLog}
				handleCloseLogDetail={handleCloseLogDetail}
				handleSetActiveLog={handleSetActiveLog}
				onScrollToLog={handleScrollToLog}
			/>
		</div>
	);
}
