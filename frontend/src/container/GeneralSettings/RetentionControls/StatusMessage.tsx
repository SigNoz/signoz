import { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { SolidCheckCircle2, SolidClock, SolidXCircle } from '@signozhq/icons';
import { Callout, type CalloutColorType } from '@signozhq/ui/callout';
import { TStatus } from 'types/api/settings/getRetention';

import { convertHoursValueToRelevantUnitString } from './utils';

import styles from './StatusMessage.module.scss';

const STATUS_CALLOUT: Record<
	Exclude<TStatus, ''>,
	{ color: CalloutColorType; icon: ReactElement }
> = {
	success: { color: 'success', icon: <SolidCheckCircle2 /> },
	pending: { color: 'warning', icon: <SolidClock /> },
	failed: { color: 'danger', icon: <SolidXCircle /> },
};

function StatusMessage({
	total_retention,
	s3_retention,
	status,
}: StatusMessageProps): JSX.Element | null {
	const { t } = useTranslation(['generalSettings']);

	if (!status) {
		return null;
	}
	const s3Part =
		s3_retention && s3_retention !== -1
			? t('status_message.s3_part', {
					s3_retention: convertHoursValueToRelevantUnitString(s3_retention),
				})
			: '';
	const statusMessage =
		total_retention && total_retention !== -1
			? t(`status_message.${status}`, {
					total_retention: convertHoursValueToRelevantUnitString(total_retention),
					s3_part: s3Part,
				})
			: null;

	return statusMessage ? (
		<div className={styles.status}>
			<Callout
				color={STATUS_CALLOUT[status].color}
				size="sm"
				icon={STATUS_CALLOUT[status].icon}
			>
				{statusMessage}
			</Callout>
		</div>
	) : null;
}

interface StatusMessageProps {
	status: TStatus;
	total_retention: number | undefined;
	s3_retention: number | undefined;
}
export default StatusMessage;
