import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { useCopyToClipboard } from 'react-use';
import { ESTIMATED_LOG_HEIGHT } from 'components/Logs/constants';
import type { VirtualListHandle } from 'components/VirtualList/types';
import VirtualList from 'components/VirtualList/VirtualList';
import { toast } from '@signozhq/ui/toast';
import { Typography } from '@signozhq/ui/typography';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import LogDetail from 'components/LogDetail';
import { VIEW_TYPES } from 'components/LogDetail/constants';
import ListLogView from 'components/Logs/ListLogView';
import LogLinesActionButtons from 'components/Logs/LogLinesActionButtons/LogLinesActionButtons';
import { getRowBackgroundColor } from 'components/Logs/LogStateIndicator/getRowBackgroundColor';
import { getLogIndicatorType } from 'components/Logs/LogStateIndicator/utils';
import RawLogView from 'components/Logs/RawLogView';
import { useLogsTableColumns } from 'components/Logs/TableView/useLogsTableColumns';
import OverlayScrollbar from 'components/OverlayScrollbar/OverlayScrollbar';
import type { TanStackTableHandle } from 'components/TanStackTableView';
import TanStackTable from 'components/TanStackTableView';
import { CARD_BODY_STYLE } from 'constants/card';
import { LOCALSTORAGE } from 'constants/localStorage';
import { OptionFormatTypes } from 'constants/optionsFormatTypes';
import { QueryParams } from 'constants/query';
import logsListStyles from 'container/LogsExplorerList/LogsExplorerList.module.scss';
import { convertKeysToColumnFields } from 'container/LogsExplorerList/utils';
import { useOptionsMenu } from 'container/OptionsMenu';
import { useCopyLogLink } from 'hooks/logs/useCopyLogLink';
import useLogDetailHandlers from 'hooks/logs/useLogDetailHandlers';
import useScrollToLog from 'hooks/logs/useScrollToLog';
import { useIsDarkMode } from 'hooks/useDarkMode';
import { useEventSource } from 'providers/EventSource';
// interfaces
import { ILog } from 'types/api/logs/log';
import { StringOperators } from 'types/common/queryBuilder';

import loadingPlaneUrl from '@/assets/Icons/loading-plane.gif';
import { getAbsoluteUrl } from 'utils/basePath';

import { LiveLogsListProps } from './types';

import './LiveLogsList.styles.scss';

function LiveLogsList({
	logs,
	isLoading,
	handleChangeSelectedView,
}: LiveLogsListProps): JSX.Element {
	const ref = useRef<TanStackTableHandle | VirtualListHandle | null>(null);
	const [, setCopy] = useCopyToClipboard();
	const isDarkMode = useIsDarkMode();

	const { isConnectionLoading } = useEventSource();

	const { activeLogId } = useCopyLogLink();

	const {
		activeLog,
		onAddToQuery,
		selectedTab,
		handleSetActiveLog,
		handleCloseLogDetail,
	} = useLogDetailHandlers();

	// get only data from the logs object
	const formattedLogs: ILog[] = useMemo(
		() => logs.map((log) => log?.data).flat(),
		[logs],
	);

	const { options, config } = useOptionsMenu({
		storageKey: LOCALSTORAGE.LOGS_LIST_OPTIONS,
		sourcePage: SavedviewtypesSourceDTO.logs,
		aggregateOperator: StringOperators.NOOP,
	});

	const activeLogIndex = useMemo(
		() => formattedLogs.findIndex(({ id }) => id === activeLogId),
		[formattedLogs, activeLogId],
	);

	const selectedFields = convertKeysToColumnFields(options.selectColumns);

	const logsColumns = useLogsTableColumns({
		fields: selectedFields,
		fontSize: options.fontSize,
	});

	const makeOnLogCopy = useCallback(
		(log: ILog) =>
			(event: MouseEvent<HTMLElement>): void => {
				event.preventDefault();
				event.stopPropagation();
				const urlQuery = new URLSearchParams(window.location.search);
				urlQuery.delete(QueryParams.activeLogId);
				urlQuery.delete(QueryParams.relativeTime);
				urlQuery.set(QueryParams.activeLogId, `"${log.id}"`);
				const link = getAbsoluteUrl(
					`${window.location.pathname}?${urlQuery.toString()}`,
				);
				setCopy(link);
				toast.success('Copied to clipboard', { position: 'top-right' });
			},
		[setCopy],
	);

	const handleScrollToLog = useScrollToLog({
		logs: formattedLogs,
		listRef: ref,
	});

	const getItemContent = useCallback(
		(_: number, log: ILog): JSX.Element => {
			if (options.format === 'raw') {
				return (
					<div key={log.id}>
						<RawLogView
							data={log}
							isActiveLog={activeLog?.id === log.id}
							linesPerRow={options.maxLines}
							selectedFields={selectedFields}
							fontSize={options.fontSize}
							handleChangeSelectedView={handleChangeSelectedView}
							onSetActiveLog={handleSetActiveLog}
							onClearActiveLog={handleCloseLogDetail}
						/>
					</div>
				);
			}

			return (
				<div key={log.id}>
					<ListLogView
						logData={log}
						isActiveLog={activeLog?.id === log.id}
						selectedFields={selectedFields}
						linesPerRow={options.maxLines}
						onAddToQuery={onAddToQuery}
						onSetActiveLog={handleSetActiveLog}
						onClearActiveLog={handleCloseLogDetail}
						fontSize={options.fontSize}
						handleChangeSelectedView={handleChangeSelectedView}
					/>
				</div>
			);
		},
		[
			options.format,
			options.maxLines,
			options.fontSize,
			activeLog?.id,
			selectedFields,
			onAddToQuery,
			handleSetActiveLog,
			handleCloseLogDetail,
			handleChangeSelectedView,
		],
	);

	useEffect(() => {
		if (!activeLogId || activeLogIndex < 0) {
			return;
		}

		ref?.current?.scrollToIndex({
			index: activeLogIndex,
			align: 'start',
			behavior: 'smooth',
		});
	}, [activeLogId, activeLogIndex]);

	const isLoadingList = isConnectionLoading && formattedLogs.length === 0;

	const renderLoading = useCallback(
		() => (
			<div className="live-logs-list-loading">
				<div className="loading-live-logs-content">
					<img className="loading-gif" src={loadingPlaneUrl} alt="wait-icon" />

					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						Fetching live logs...
					</Typography>
				</div>
			</div>
		),
		[],
	);

	return (
		<div className="live-logs-list" data-testid="live-logs-list">
			{(formattedLogs.length === 0 || isLoading || isLoadingList) &&
				renderLoading()}

			{formattedLogs.length !== 0 && (
				<div className={logsListStyles.infinityWrapper}>
					{options.format === OptionFormatTypes.TABLE ? (
						<TanStackTable<ILog>
							ref={ref as React.Ref<TanStackTableHandle>}
							columns={logsColumns}
							columnStorageKey={LOCALSTORAGE.LOGS_LIST_COLUMNS}
							respectColumnOrder={false}
							onColumnRemove={config?.addColumn?.onRemove}
							plainTextCellLineClamp={options.maxLines}
							cellTypographySize={options.fontSize}
							data={formattedLogs}
							isLoading={false}
							getRowTestId={(log): string => `logs-table-row-${log.id}`}
							isRowActive={(log): boolean => log.id === activeLog?.id}
							getRowClassName={(log): string =>
								log.id === activeLogId ? 'logs-linked-row' : ''
							}
							getRowStyle={(log): CSSProperties =>
								({
									'--row-active-bg': getRowBackgroundColor(
										isDarkMode,
										getLogIndicatorType(log),
									),
									'--row-hover-bg': getRowBackgroundColor(
										isDarkMode,
										getLogIndicatorType(log),
									),
								}) as CSSProperties
							}
							onRowClick={(log, _itemKey, { isActive }): void => {
								if (isActive) {
									handleCloseLogDetail();
								} else {
									handleSetActiveLog(log);
								}
							}}
							activeRowIndex={activeLogIndex}
							renderRowActions={(log): ReactNode => (
								<LogLinesActionButtons
									handleShowContext={(e): void => {
										e.preventDefault();
										e.stopPropagation();
										handleSetActiveLog(log, VIEW_TYPES.CONTEXT);
									}}
									onLogCopy={makeOnLogCopy(log)}
								/>
							)}
						/>
					) : (
						<div
							className="live-logs-list-card"
							style={{ ...CARD_BODY_STYLE, width: '100%' }}
						>
							<OverlayScrollbar isVirtual>
								<VirtualList
									ref={ref as React.Ref<VirtualListHandle>}
									initialLocation={{ index: Math.max(activeLogIndex, 0) }}
									data={formattedLogs}
									estimatedItemSize={
										options.format === 'raw'
											? ESTIMATED_LOG_HEIGHT.raw
											: ESTIMATED_LOG_HEIGHT.list
									}
									itemContent={getItemContent}
								/>
							</OverlayScrollbar>
						</div>
					)}
				</div>
			)}

			<LogDetail
				selectedTab={selectedTab}
				log={activeLog}
				onClose={handleCloseLogDetail}
				handleChangeSelectedView={handleChangeSelectedView}
				logs={formattedLogs}
				onNavigateLog={handleSetActiveLog}
				onScrollToLog={handleScrollToLog}
			/>
		</div>
	);
}
export default memo(LiveLogsList);
