import { Skeleton } from '@signozhq/ui/skeleton';
import { Tooltip } from '@signozhq/ui/tooltip';
import { RuletypesAlertStateDTO } from 'api/generated/services/sigNoz.schemas';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import { useTimezone } from 'providers/Timezone';

import AlertState from '../AlertState/AlertState';
import {
	LAST_FIRED_LOOKBACK_DAYS,
	useAlertLastFired,
} from './useAlertLastFired';
import { formatLastFired } from './utils';

import styles from './AlertCurrentState.module.scss';

type AlertCurrentStateProps = {
	ruleId: string;
	state: RuletypesAlertStateDTO | undefined;
};

function AlertCurrentState({
	ruleId,
	state,
}: AlertCurrentStateProps): JSX.Element {
	const { lastFiredAt, isLoading, isError } = useAlertLastFired(ruleId);
	const { formatTimezoneAdjustedTimestamp } = useTimezone();

	return (
		<div className={styles.root} data-testid="alert-current-state">
			{state && (
				<AlertState state={state} showLabel testId="alert-current-state-badge" />
			)}
			{isLoading && (
				<Skeleton.Input testId="alert-last-fired-skeleton" size="sm" width={140} />
			)}
			{!isLoading && !isError && (
				<span className={styles.lastFired} data-testid="alert-last-fired">
					{lastFiredAt ? (
						<Tooltip
							title={formatTimezoneAdjustedTimestamp(
								lastFiredAt,
								DATE_TIME_FORMATS.DASH_DATETIME,
							)}
						>
							<span>Last fired {formatLastFired(lastFiredAt)}</span>
						</Tooltip>
					) : (
						`Not fired in the last ${LAST_FIRED_LOOKBACK_DAYS} days`
					)}
				</span>
			)}
		</div>
	);
}

export default AlertCurrentState;
