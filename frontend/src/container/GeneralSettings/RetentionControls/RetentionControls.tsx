import { useTranslation } from 'react-i18next';
import { Typography } from '@signozhq/ui/typography';
import Spinner from 'components/Spinner';
import APIError from 'types/api/error';

import RetentionControlsCard from './RetentionControlsCard';
import RetentionForm from './RetentionForm';
import { useRetentionQueries } from './useRetentionQueries';

// Height of the three retention rows, so the card keeps its size while loading.
const RETENTION_ROWS_HEIGHT = '156px';

function RetentionControls(): JSX.Element {
	const { t } = useTranslation('common');

	const [
		getRetentionPeriodMetricsApiResponse,
		getRetentionPeriodTracesApiResponse,
		getRetentionPeriodLogsApiResponse,
		getDisksResponse,
	] = useRetentionQueries();

	let errorMessage: string | undefined;

	if (getRetentionPeriodMetricsApiResponse.isError || getDisksResponse.isError) {
		// Error State - When RetentionPeriodMetricsApi or getDiskApi gets errored out.
		errorMessage =
			getRetentionPeriodMetricsApiResponse.data?.error ||
			getDisksResponse.data?.error ||
			t('something_went_wrong');
	} else if (getRetentionPeriodTracesApiResponse.isError) {
		// Error State - When RetentionPeriodTracesApi or getDiskApi gets errored out.
		errorMessage =
			getRetentionPeriodTracesApiResponse.data?.error ||
			getDisksResponse.data?.error ||
			t('something_went_wrong');
	} else if (getRetentionPeriodLogsApiResponse.isError) {
		// Error State - When RetentionPeriodLogsApi or getDiskApi gets errored out.
		errorMessage =
			(getRetentionPeriodLogsApiResponse.error instanceof APIError
				? getRetentionPeriodLogsApiResponse.error.getErrorMessage()
				: undefined) ||
			getDisksResponse.data?.error ||
			t('something_went_wrong');
	}

	if (errorMessage) {
		return (
			<RetentionControlsCard>
				<div
					className="retention-controls-message"
					data-testid="retention-controls-error"
				>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						{errorMessage}
					</Typography>
				</div>
			</RetentionControlsCard>
		);
	}

	// Loading State - When Metrics, Traces and Disk API are in progress and the promise has not been resolved/reject.
	if (
		getDisksResponse.isLoading ||
		!getDisksResponse.data?.payload ||
		getRetentionPeriodMetricsApiResponse.isLoading ||
		!getRetentionPeriodMetricsApiResponse.data?.payload ||
		getRetentionPeriodTracesApiResponse.isLoading ||
		!getRetentionPeriodTracesApiResponse.data?.payload ||
		getRetentionPeriodLogsApiResponse.isLoading ||
		!getRetentionPeriodLogsApiResponse.data?.data
	) {
		return (
			<RetentionControlsCard>
				<Spinner tip="Loading.." height={RETENTION_ROWS_HEIGHT} />
			</RetentionControlsCard>
		);
	}

	return (
		<RetentionForm
			{...{
				getAvailableDiskPayload: getDisksResponse.data?.payload,
				metricsTtlValuesPayload: getRetentionPeriodMetricsApiResponse.data?.payload,
				metricsTtlValuesRefetch: getRetentionPeriodMetricsApiResponse.refetch,
				tracesTtlValuesPayload: getRetentionPeriodTracesApiResponse.data?.payload,
				tracesTtlValuesRefetch: getRetentionPeriodTracesApiResponse.refetch,
				logsTtlValuesPayload: getRetentionPeriodLogsApiResponse.data?.data,
				logsTtlValuesRefetch: getRetentionPeriodLogsApiResponse.refetch,
			}}
		/>
	);
}

export default RetentionControls;
