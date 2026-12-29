import { useCallback, useEffect, useMemo } from 'react';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { Button } from '@signozhq/ui/button';
import { Drawer, DrawerCloseReasonType } from '@signozhq/ui/drawer';
import logEvent from 'api/common/logEvent';
import { useGetMetricMetadata } from 'api/generated/services/metrics';
import CloseOnOutsidePress from 'components/DetailsPanel/CloseOnOutsidePress/CloseOnOutsidePress';
import { Compass, Crosshair } from '@signozhq/icons';
import { AppState } from 'store/reducers';
import { GlobalReducer } from 'types/reducer/globalTime';

import { PANEL_TYPES } from '../../../constants/queryBuilder';
import ROUTES from '../../../constants/routes';
import { useHandleExplorerTabChange } from '../../../hooks/useHandleExplorerTabChange';
import { MetricsExplorerEventKeys, MetricsExplorerEvents } from '../events';
import { isInspectEnabled } from '../Inspect/utils';
import AllAttributes from './AllAttributes';
import DashboardsAndAlertsPopover from './DashboardsAndAlertsPopover';
import Highlights from './Highlights';
import Metadata from './Metadata';
import VolumeControlSection from '../VolumeControl/components/VolumeControlSection/VolumeControlSection';
import { MetricDetailsProps } from './types';
import { getMetricDetailsQuery } from './utils';
import { useMetricAssistantPath } from '../useMetricAssistantPath';

import './MetricDetails.styles.scss';
import '../Summary/Summary.styles.scss';

function MetricDetails({
	onClose,
	isOpen,
	metricName,
	openInspectModal,
}: MetricDetailsProps): JSX.Element {
	const { handleExplorerTabChange } = useHandleExplorerTabChange();
	useMetricAssistantPath(isOpen ? metricName : null);
	const { maxTime, minTime } = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);

	const {
		data: metricMetadataResponse,
		isLoading: isLoadingMetricMetadata,
		isError: isErrorMetricMetadata,
		refetch: refetchMetricMetadata,
	} = useGetMetricMetadata(
		{
			metricName,
		},
		{
			query: {
				enabled: !!metricName,
			},
		},
	);

	const metadata = useMemo(() => {
		if (!metricMetadataResponse) {
			return null;
		}
		const { type, description, unit, temporality, isMonotonic } =
			metricMetadataResponse.data;

		return {
			type,
			description,
			unit,
			temporality,
			isMonotonic,
		};
	}, [metricMetadataResponse]);

	const showInspectFeature = useMemo(
		() => isInspectEnabled(metadata?.type),
		[metadata?.type],
	);

	const goToMetricsExplorerwithSelectedMetric = useCallback(() => {
		if (metricName) {
			const compositeQuery = getMetricDetailsQuery(
				metricName,
				metadata?.type,
				undefined,
				undefined,
				undefined,
				metadata?.isMonotonic,
				metadata?.temporality,
			);
			handleExplorerTabChange(
				PANEL_TYPES.TIME_SERIES,
				{
					query: compositeQuery,
				},
				ROUTES.METRICS_EXPLORER_EXPLORER,
				true,
			);
			logEvent(MetricsExplorerEvents.OpenInExplorerClicked, {
				[MetricsExplorerEventKeys.MetricName]: metricName,
				[MetricsExplorerEventKeys.Tab]: 'summary',
				[MetricsExplorerEventKeys.Modal]: 'metric-details',
			});
		}
	}, [
		metricName,
		handleExplorerTabChange,
		metadata?.type,
		metadata?.isMonotonic,
		metadata?.temporality,
	]);

	useEffect(() => {
		logEvent(MetricsExplorerEvents.ModalOpened, {
			[MetricsExplorerEventKeys.Modal]: 'metric-details',
		});
	}, []);

	const isActionButtonDisabled =
		!metricName || isLoadingMetricMetadata || isErrorMetricMetadata;

	const handleDrawerClose = useCallback(
		(reason: DrawerCloseReasonType): void => {
			if (reason === 'escape-key') {
				const openPopover = document.querySelector(
					'.metric-details-popover:not(.ant-popover-hidden)',
				);
				if (openPopover) {
					return;
				}
			}
			onClose();
		},
		[onClose],
	);

	return (
		<CloseOnOutsidePress isOpen={isOpen} onClose={onClose}>
			<Drawer
				type="inspector"
				stack="overlay"
				width="entity"
				closePosition="start"
				title={metricName ?? ''}
				open={isOpen}
				onClose={handleDrawerClose}
				testId="metric-details"
				headerSuffix={
					<>
						<Button
							size="sm"
							variant="outlined"
							color="secondary"
							prefix={<Compass />}
							onClick={goToMetricsExplorerwithSelectedMetric}
							disabled={isActionButtonDisabled}
							disabledTooltip="Metric metadata is not available"
							testId="open-in-explorer-button"
						>
							Open in Explorer
						</Button>
						{/* Show the inspect button if the metric type is GAUGE */}
						{showInspectFeature && openInspectModal && (
							<Button
								size="sm"
								variant="outlined"
								color="secondary"
								icon
								aria-label="Inspect Metric"
								disabled={isActionButtonDisabled}
								disabledTooltip="Metric metadata is not available"
								onClick={(): void => {
									if (metricName) {
										openInspectModal(metricName);
									}
								}}
								testId="inspect-metric-button"
							>
								<Crosshair />
							</Button>
						)}
					</>
				}
			>
				<div className="metric-details-drawer">
					<div className="metric-details-content">
						<Highlights metricName={metricName} />
						<DashboardsAndAlertsPopover metricName={metricName} />
						<Metadata
							metricName={metricName}
							metadata={metadata}
							isErrorMetricMetadata={isErrorMetricMetadata}
							isLoadingMetricMetadata={isLoadingMetricMetadata}
							refetchMetricMetadata={refetchMetricMetadata}
						/>
						<VolumeControlSection metricName={metricName} />
						<AllAttributes
							metricName={metricName}
							metricType={metadata?.type}
							isMonotonic={metadata?.isMonotonic}
							temporality={metadata?.temporality}
							minTime={minTime}
							maxTime={maxTime}
						/>
					</div>
				</div>
			</Drawer>
		</CloseOnOutsidePress>
	);
}

export default MetricDetails;
