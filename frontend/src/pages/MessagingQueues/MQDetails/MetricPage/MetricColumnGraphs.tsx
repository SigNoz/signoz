import { useTranslation } from 'react-i18next';
import { Typography } from '@signozhq/ui/typography';
import { useIsDarkMode } from 'hooks/useDarkMode';
import { Widgets } from 'types/api/widgets/widget';

import MetricPageGridGraph from './MetricPageGraph';
import {
	getAverageRequestLatencyWidgetData,
	getBrokerCountWidgetData,
	getBrokerNetworkThroughputWidgetData,
	getBytesConsumedWidgetData,
	getConsumerFetchRateWidgetData,
	getConsumerGroupMemberWidgetData,
	getConsumerLagByGroupWidgetData,
	getConsumerOffsetWidgetData,
	getIoWaitTimeWidgetData,
	getKafkaProducerByteRateWidgetData,
	getMessagesConsumedWidgetData,
	getProducerFetchRequestPurgatoryWidgetData,
	getRequestResponseWidgetData,
	getRequestTimesWidgetData,
} from './MetricPageUtil';
import RowCardContainer from 'container/WidgetCard/RowCardContainer';

interface MetricSectionProps {
	title: string;
	description: string;
	graphCount: Widgets[];
	checkIfDataExists?: (isDataAvailable: boolean) => void;
}

const DEFAULT_CHECK_IF_DATA_EXISTS = (): void => {};

function MetricSection({
	title,
	description,
	graphCount,
	checkIfDataExists = DEFAULT_CHECK_IF_DATA_EXISTS,
}: MetricSectionProps): JSX.Element {
	const isDarkMode = useIsDarkMode();

	return (
		<div className="metric-column-graph">
			<RowCardContainer className="row-card" isDarkMode={isDarkMode}>
				<div className="row-panel">
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="span"
						textOverflow="wrap"
					>
						{title}
					</Typography>
				</div>
			</RowCardContainer>
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="inherit"
				as="span"
				textOverflow="wrap"
			>
				{description}
			</Typography>
			<div className="metric-page-grid">
				{graphCount.map((widgetData) => (
					<MetricPageGridGraph
						key={`graph-${widgetData.id}`}
						widgetData={widgetData}
						checkIfDataExists={checkIfDataExists}
					/>
				))}
			</div>
		</div>
	);
}

function MetricColumnGraphs({
	checkIfDataExists,
}: {
	checkIfDataExists: (isDataAvailable: boolean) => void;
}): JSX.Element {
	const { t } = useTranslation('messagingQueues');

	const metricsData = [
		{
			title: t('metricGraphCategory.brokerMetrics.title'),
			description: t('metricGraphCategory.brokerMetrics.description'),
			graphCount: [
				getBrokerCountWidgetData(),
				getRequestTimesWidgetData(),
				getProducerFetchRequestPurgatoryWidgetData(),
				getBrokerNetworkThroughputWidgetData(),
			],
			id: 'broker-metrics',
		},
		{
			title: t('metricGraphCategory.producerMetrics.title'),
			description: t('metricGraphCategory.producerMetrics.description'),
			graphCount: [
				getIoWaitTimeWidgetData(),
				getRequestResponseWidgetData(),
				getAverageRequestLatencyWidgetData(),
				getKafkaProducerByteRateWidgetData(),
				getBytesConsumedWidgetData(),
			],
			id: 'producer-metrics',
		},
		{
			title: t('metricGraphCategory.consumerMetrics.title'),
			description: t('metricGraphCategory.consumerMetrics.description'),
			graphCount: [
				getConsumerOffsetWidgetData(),
				getConsumerGroupMemberWidgetData(),
				getConsumerLagByGroupWidgetData(),
				getConsumerFetchRateWidgetData(),
				getMessagesConsumedWidgetData(),
			],
			id: 'consumer-metrics',
		},
	];

	return (
		<div className="metric-column-graph-container">
			{metricsData.map((metric) => (
				<MetricSection
					key={metric.id}
					title={metric.title}
					description={metric.description}
					graphCount={metric?.graphCount || []}
					checkIfDataExists={checkIfDataExists}
				/>
			))}
		</div>
	);
}

export default MetricColumnGraphs;
