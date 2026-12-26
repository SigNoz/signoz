import {
	Dispatch,
	MutableRefObject,
	SetStateAction,
	useCallback,
	useEffect,
} from 'react';
import { Typography } from '@signozhq/ui/typography';
import ErrorInPlace from 'components/ErrorInPlace/ErrorInPlace';
import TanStackTable from 'components/TanStackTableView';
import EmptyLogsSearch from 'container/EmptyLogsSearch/EmptyLogsSearch';
import { LogsLoading } from 'container/LogsLoading/LogsLoading';
import NoLogs from 'container/NoLogs/NoLogs';
import ROUTES from 'constants/routes';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import { ChangeViewFunctionType } from 'hooks/useHandleExplorerTabChange';
import { Warning } from 'types/api';
import { DataSource } from 'types/common/queryBuilder';

import { useLogsPatterns } from './useLogsPatterns';
import { usePatternColumns } from './usePatternColumns';
import { useShowPatternLogs } from './useShowPatternLogs';
import { getPatternRowKey } from './utils';

import styles from './LogsPatternsView.module.scss';

interface LogsPatternsViewProps {
	queryKeyRef: MutableRefObject<unknown>;
	handleChangeSelectedView: ChangeViewFunctionType;
	setIsLoadingQueries: Dispatch<SetStateAction<boolean>>;
	setWarning: Dispatch<SetStateAction<Warning | undefined>>;
}

function LogsPatternsView({
	queryKeyRef,
	handleChangeSelectedView,
	setIsLoadingQueries,
	setWarning,
}: LogsPatternsViewProps): JSX.Element {
	const {
		rows,
		sampleRate,
		isFilterApplied,
		isLoading,
		isFetching,
		error,
		warning,
		queryKey,
	} = useLogsPatterns();
	const showPatternLogs = useShowPatternLogs(handleChangeSelectedView);
	const { safeNavigate } = useSafeNavigate();
	const dropPatternLogs = useCallback(
		(): void => safeNavigate(ROUTES.LOGS_PIPELINES),
		[safeNavigate],
	);
	const columns = usePatternColumns(showPatternLogs, dropPatternLogs);

	useEffect(() => {
		setWarning(warning);
	}, [warning, setWarning]);

	useEffect(() => {
		queryKeyRef.current = queryKey;
	}, [queryKey, queryKeyRef]);

	useEffect(() => {
		setIsLoadingQueries(isLoading || isFetching);
	}, [isLoading, isFetching, setIsLoadingQueries]);

	useEffect(() => (): void => setIsLoadingQueries(false), [setIsLoadingQueries]);

	if (isLoading || (isFetching && rows.length === 0)) {
		return <LogsLoading />;
	}

	if (error) {
		return <ErrorInPlace error={error} data-testid="logs-patterns-error" />;
	}

	if (rows.length === 0) {
		return (
			<div className={styles.patternsView} data-testid="logs-patterns-empty">
				{isFilterApplied ? (
					<EmptyLogsSearch dataSource={DataSource.LOGS} panelType="LIST" />
				) : (
					<NoLogs dataSource={DataSource.LOGS} />
				)}
			</div>
		);
	}

	return (
		<div className={styles.patternsView} data-testid="logs-patterns-view">
			{sampleRate > 1 && (
				<div className={styles.header}>
					<Typography
						variant="paragraph"
						size="small"
						weight="regular"
						color="secondary"
						as="span"
						textOverflow="wrap"
						testId="logs-patterns-sample-note"
					>
						Counts are estimated from a 1-in-{sampleRate.toLocaleString('en-US')}{' '}
						sample of the matching logs.
					</Typography>
				</div>
			)}
			<div className={styles.table}>
				<TanStackTable
					data={rows}
					columns={columns}
					getRowKey={getPatternRowKey}
					disableVirtualScroll
					testId="logs-patterns-table"
				/>
			</div>
		</div>
	);
}

export default LogsPatternsView;
