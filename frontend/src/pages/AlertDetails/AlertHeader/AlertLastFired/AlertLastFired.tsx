import { Skeleton } from '@signozhq/ui/skeleton';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import { useTimezone } from 'providers/Timezone';
import { toRelativeTime } from 'utils/timeUtils';

import { LAST_FIRED_LOOKBACK_DAYS } from './constants';
import { useAlertLastFired } from './useAlertLastFired';

type AlertLastFiredProps = {
	ruleId: string;
};

function AlertLastFired({ ruleId }: AlertLastFiredProps): JSX.Element | null {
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

	if (isLoading) {
		return (
			<Skeleton.Input testId="alert-last-fired-skeleton" size="sm" width={140} />
		);
	}
	if (isError) {
		return null;
	}

	return (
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
	);
}

export default AlertLastFired;
