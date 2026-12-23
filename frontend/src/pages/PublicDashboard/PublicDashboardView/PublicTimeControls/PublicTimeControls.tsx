import { refreshIntervalOptions } from 'container/TopNav/AutoRefreshV2/constants';
import DateTimeSelectionV2 from 'container/TopNav/DateTimeSelectionV2';
import type { Time } from 'container/TopNav/DateTimeSelectionV2/types';
import { useEntityDetailsTime } from 'container/InfraMonitoringK8sV2/EntityDetailsUtils/EntityDateTimeSelector/useEntityDetailsTime';
import { useState } from 'react';
import { useInterval } from 'react-use';
import { useGlobalTime, useGlobalTimeQueryInvalidate } from 'store/globalTime';

import PublicAutoRefresh from '../PublicAutoRefresh/PublicAutoRefresh';
import styles from './PublicTimeControls.module.scss';

interface PublicTimeControlsProps {
	defaultTime: Time;
}

const intervalMsOf = (key: string): number =>
	refreshIntervalOptions.find((option) => option.key === key)?.value ?? 0;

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

	return (
		<div className={styles.controls}>
			<PublicAutoRefresh
				enabled={isAutoRefreshOn}
				interval={intervalKey}
				disabled={selectedInterval === 'custom'}
				disabledTooltip="Auto refresh is off for a custom time range"
				onToggle={(enabled): void =>
					setRefreshInterval(enabled ? intervalMsOf(intervalKey) : 0)
				}
				onIntervalChange={(key): void => {
					setIntervalKey(key);
					if (isAutoRefreshOn) {
						setRefreshInterval(intervalMsOf(key));
					}
				}}
				onRefresh={(): void => void refresh()}
			/>
			<DateTimeSelectionV2
				showAutoRefresh={false}
				showRefreshText={false}
				hideShareModal
				onTimeChange={(interval, range): void => {
					// The store ignores its current range, but picking it again means "up to now".
					if (!range && interval === selectedInterval) {
						void refresh();
						return;
					}
					handleTimeChange(interval, range);
				}}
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
