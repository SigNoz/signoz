import React, { CSSProperties, useCallback, useMemo, useRef } from 'react';
import cx from 'classnames';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { TelemetryFieldKey } from 'api/v5/v5';
import { convertKeysToColumnFields } from 'container/LogsExplorerList/utils';
import { buildCompositeKey } from 'container/OptionsMenu/utils';
import { usePreferenceContext } from 'providers/preferences/context/PreferenceContextProvider';
import { LOCALSTORAGE } from 'constants/localStorage';
import { Typography } from '@signozhq/ui/typography';
import ErrorInPlace from 'components/ErrorInPlace/ErrorInPlace';
import { LogsLoading } from 'container/LogsLoading/LogsLoading';
import { FontSize } from 'container/OptionsMenu/types';
import { useIsDarkMode } from 'hooks/useDarkMode';
import APIError from 'types/api/error';
import { ILog } from 'types/api/logs/log';
import TanStackTable, {
	RowClickContext,
	TableColumnDef,
	TanStackTableHandle,
} from 'components/TanStackTableView';

import { AuditLog } from '../types';
import { asAuditLog, asLogRow, getRowHoverColor } from '../utils';

import styles from './QueryResults.module.scss';
import { useAuditLogColumns } from '../hooks/useAuditLogColumns';
import { useAuditLogDetail } from '../hooks/useAuditLogDetail';
import { DetailsDrawer } from './DetailsDrawer';
import { LogsLoadingFooter } from '@/components/Logs/LogsLoadingFooter/LogsLoadingFooter';
import useScrollToLog from '@/hooks/logs/useScrollToLog';
import { useCopyLogLink } from '@/hooks/logs/useCopyLogLink';
import { useAuditLogsFormatting } from '../hooks/useAuditLogsFormatting';
import { useAuditLogsSelectedColumns } from '../hooks/useAuditLogsSelectedColumns';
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
	const columns = useAuditLogColumns();
	const isDarkMode = useIsDarkMode();
	const { format, maxLines, fontSize } = useAuditLogsFormatting();
	const selectedColumns = useAuditLogsSelectedColumns();
	const { updateColumns } =
		usePreferenceContext()[SavedviewtypesSourceDTO.audit];

	const handleColumnOrderChange = useCallback(
		(orderedColumns: TableColumnDef<AuditLog>[]): void => {
			const fieldsById = new Map(
				selectedColumns.map((field) => [
					buildCompositeKey(field.name, field.fieldContext, field.fieldDataType),
					field,
				]),
			);
			updateColumns(
				orderedColumns
					.map((column) => fieldsById.get(column.id))
					.filter((field): field is TelemetryFieldKey => field !== undefined),
			);
		},
		[selectedColumns, updateColumns],
	);

	const handleColumnRemove = useCallback(
		(columnId: string): void => {
			updateColumns(
				selectedColumns.filter(
					(field) =>
						buildCompositeKey(field.name, field.fieldContext, field.fieldDataType) !==
						columnId,
				),
			);
		},
		[selectedColumns, updateColumns],
	);
	const rawFields = useMemo(
		() => convertKeysToColumnFields(selectedColumns),
		[selectedColumns],
	);

	const tableRef = useRef<TanStackTableHandle>(null);
	const listRef = useRef<VirtuosoHandle>(null);

	const { activeLog, handleSetActiveLog, handleCloseLogDetail, onAddToQuery } =
		useAuditLogDetail();

	const { activeLogId: deeplinkActiveLogId } = useCopyLogLink();

	const deeplinkActiveLogIndex = useMemo(
		() => logs.findIndex(({ id }) => id === deeplinkActiveLogId),
		[logs, deeplinkActiveLogId],
	);
	const showLoading = isLoading || (isFetching && logs.length === 0);
	const showError = !showLoading && isError && !!error;
	const showEmpty = !showLoading && !showError && logs.length === 0;
	const showTable = !showLoading && !showError && logs.length > 0;

	const handleScrollToLog = useScrollToLog({
		logs,
		virtuosoRef: format === 'table' ? tableRef : listRef,
	});

	const onSetActiveLog = useCallback(
		(row: ILog): void => handleSetActiveLog(asAuditLog(row)),
		[handleSetActiveLog],
	);

	const getItemContent = useCallback(
		(_: number, log: AuditLog) => {
			if (format === 'raw') {
				return (
					<div key={log.id}>
						<RawLogView
							data={asLogRow(log)}
							isActiveLog={activeLog?.id === log.id}
							linesPerRow={maxLines}
							selectedFields={rawFields}
							fontSize={fontSize}
							onSetActiveLog={onSetActiveLog}
							onClearActiveLog={handleCloseLogDetail}
						/>
					</div>
				);
			}
			if (format === 'list') {
				return (
					<div key={log.id}>
						<ListLogView
							logData={asLogRow(log)}
							isActiveLog={activeLog?.id === log.id}
							activeLog={activeLog ? asLogRow(activeLog) : null}
							linesPerRow={maxLines}
							selectedFields={rawFields}
							fontSize={fontSize}
							onAddToQuery={onAddToQuery}
							onSetActiveLog={onSetActiveLog}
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
			onSetActiveLog,
			handleCloseLogDetail,
			onAddToQuery,
		],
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
							ref={tableRef}
							testId="audit-logs-table"
							columnStorageKey={LOCALSTORAGE.AUDIT_LOGS_LIST_COLUMNS}
							respectColumnOrder={false}
							columns={columns}
							data={logs}
							isLoading={isFetching}
							getRowKey={getRowKey}
							getRowTestId={getRowTestId}
							getRowStyle={getRowStyle}
							onEndReached={onEndReached}
							onColumnOrderChange={handleColumnOrderChange}
							onColumnRemove={handleColumnRemove}
							isRowActive={isRowActive}
							activeRowIndex={deeplinkActiveLogIndex}
							getRowClassName={getRowClassName}
							cellTypographySize={fontSize}
							plainTextCellLineClamp={maxLines}
							onRowClick={onRowClick}
						/>
					) : (
						<div
							className={cx(styles.list, {
								[styles.small]: fontSize === FontSize.SMALL,
								[styles.medium]: fontSize === FontSize.MEDIUM,
								[styles.large]: fontSize === FontSize.LARGE,
							})}
						>
							<OverlayScrollbar isVirtuoso>
								<Virtuoso
									data-testid="logs-list-virtuoso-scroller"
									key={deeplinkActiveLogIndex || 'logs-virtuoso'}
									ref={listRef}
									initialTopMostItemIndex={
										deeplinkActiveLogIndex !== -1 ? deeplinkActiveLogIndex : 0
									}
									data={logs}
									endReached={onEndReached}
									totalCount={logs.length}
									itemContent={getItemContent}
									components={isFetching ? { Footer: LogsLoadingFooter } : {}}
								/>
							</OverlayScrollbar>
						</div>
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
