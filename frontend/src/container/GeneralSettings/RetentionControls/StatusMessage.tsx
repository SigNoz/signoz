import { useTranslation } from 'react-i18next';
import { Info } from '@signozhq/icons';
import { Card } from '@signozhq/ui/card';
import { Typography, type TypographyColorType } from '@signozhq/ui/typography';
import { TStatus } from 'types/api/settings/getRetention';

import { convertHoursValueToRelevantUnitString } from './utils';

import styles from './StatusMessage.module.scss';

const STATUS_COLOR: Record<Exclude<TStatus, ''>, TypographyColorType> = {
	success: 'success',
	pending: 'warning',
	failed: 'danger',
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
		<Card width="100%" padding={12}>
			<div className={styles.content}>
				<Info size="md" />
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color={STATUS_COLOR[status]}
					as="span"
					textOverflow="wrap"
				>
					{statusMessage}
				</Typography>
			</div>
		</Card>
	) : null;
}

interface StatusMessageProps {
	status: TStatus;
	total_retention: number | undefined;
	s3_retention: number | undefined;
}
export default StatusMessage;
