import DateTimeSelectionV2 from 'container/TopNav/DateTimeSelectionV2';
import type {
	CustomTimeType,
	Time,
} from 'container/TopNav/DateTimeSelectionV2/types';
import { useEntityDetailsTime } from 'container/InfraMonitoringK8sV2/EntityDetailsUtils/EntityDateTimeSelector/useEntityDetailsTime';
import { useCallback, useState } from 'react';
import { useInterval } from 'react-use';
import { useGlobalTime, useGlobalTimeQueryInvalidate } from 'store/globalTime';

import PublicAutoRefresh from '../PublicAutoRefresh/PublicAutoRefresh';
import { intervalMsOf } from './utils';
import styles from './PublicTimeControls.module.scss';

interface PublicTimeControlsProps {
	defaultTime: Time | CustomTimeType;
}

/** Refresh, auto refresh and the time picker, on the surrounding `GlobalTimeProvider`. */
function PublicTimeControls({
	defaultTime,
}: PublicTimeControlsProps): JSX.Element {
	const { timeRange, selectedInterval, handleTimeChange } =
		useEntityDetailsTime();
	const refreshInterval = useGlobalTime((s) => s.refreshInterval);
	const isRefreshEnabled = useGlobalTime((s) => s.isRefreshEnabled);
	const setRefreshInterval = useGlobalTime((s) => s.setRefreshInterval);
	const advanceWindow = useGlobalTime((s) => s.getMinMaxTime);
	const refresh = useGlobalTimeQueryInvalidate();
	const [intervalKey, setIntervalKey] = useState('30s');
	const isAutoRefreshOn = refreshInterval > 0;

	useInterval(advanceWindow, isRefreshEnabled ? refreshInterval : null);

	const handleRefresh = useCallback((): void => {
		// While auto refresh is on, `refresh` alone keeps the window of the last tick.
		advanceWindow();
		void refresh();
	}, [advanceWindow, refresh]);

	const handleToggle = useCallback(
		(enabled: boolean): void =>
			setRefreshInterval(enabled ? intervalMsOf(intervalKey) : 0),
		[intervalKey, setRefreshInterval],
	);

	const handleIntervalChange = useCallback(
		(key: string): void => {
			setIntervalKey(key);
			if (isAutoRefreshOn) {
				setRefreshInterval(intervalMsOf(key));
			}
		},
		[isAutoRefreshOn, setRefreshInterval],
	);

	const handlePickerChange = useCallback(
		(interval: Time | CustomTimeType, range?: [number, number]): void => {
			// The store ignores its current range, but picking it again means "up to now".
			if (!range && interval === selectedInterval) {
				handleRefresh();
				return;
			}
			handleTimeChange(interval, range);
		},
		[handleRefresh, handleTimeChange, selectedInterval],
	);

	return (
		<div className={styles.controls}>
			<PublicAutoRefresh
				enabled={isAutoRefreshOn}
				interval={intervalKey}
				disabled={selectedInterval === 'custom'}
				disabledTooltip="Auto refresh is off for a custom time range"
				onToggle={handleToggle}
				onIntervalChange={handleIntervalChange}
				onRefresh={handleRefresh}
			/>
			<DateTimeSelectionV2
				showAutoRefresh={false}
				showRefreshText={false}
				hideShareModal
				onTimeChange={handlePickerChange}
				defaultRelativeTime={defaultTime}
				isModalTimeSelection
				modalSelectedInterval={selectedInterval}
				disableUrlSync
				showRecentlyUsed={false}
				modalInitialStartTime={timeRange.startTime * 1000}
				modalInitialEndTime={timeRange.endTime * 1000}
			/>
		</div>
	);
}

export default PublicTimeControls;
