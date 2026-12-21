import { Skeleton } from '@signozhq/ui/skeleton';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';
import { RuletypesAlertStateDTO } from 'api/generated/services/sigNoz.schemas';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import { useTimezone } from 'providers/Timezone';
import { toRelativeTime } from 'utils/timeUtils';

import AlertState from '../AlertState/AlertState';
import { LAST_FIRED_LOOKBACK_DAYS } from './constants';
import { useAlertLastFired } from './useAlertLastFired';

import styles from './AlertCurrentState.module.scss';

type AlertCurrentStateProps = {
	ruleId: string;
	state: RuletypesAlertStateDTO;
};

function AlertCurrentState({
	ruleId,
	state,
}: AlertCurrentStateProps): JSX.Element {
	const { lastFiredAt, hasFiredBeforeLookback, isLoading, isError } =
		useAlertLastFired(ruleId);
	const { formatTimezoneAdjustedTimestamp } = useTimezone();

	const lastFiredText = (): JSX.Element | string => {
		if (lastFiredAt) {
			return (
				<Tooltip
					title={formatTimezoneAdjustedTimestamp(
						lastFiredAt,
						DATE_TIME_FORMATS.DASH_DATETIME,
					)}
				>
					<span>Last fired {toRelativeTime(lastFiredAt)}</span>
				</Tooltip>
			);
		}
		if (hasFiredBeforeLookback) {
			return `Last fired over ${LAST_FIRED_LOOKBACK_DAYS} days ago`;
		}
		return `Not fired in the last ${LAST_FIRED_LOOKBACK_DAYS} days`;
	};

	return (
		<div className={styles.root} data-testid="alert-current-state">
			<AlertState state={state} showLabel testId="alert-current-state-badge" />
			{isLoading && (
				<Skeleton.Input testId="alert-last-fired-skeleton" size="sm" width={140} />
			)}
			{!isLoading && !isError && (
				<Typography
					variant="label"
					size="base"
					weight="regular"
					color="secondary"
					as="span"
					textOverflow="visible"
					testId="alert-last-fired"
				>
					{lastFiredText()}
				</Typography>
			)}
		</div>
	);
}

export default AlertCurrentState;
