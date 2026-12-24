import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Typography } from '@signozhq/ui/typography';
import logEvent from 'api/common/logEvent';
import cx from 'classnames';
import { useIsDarkMode } from 'hooks/useDarkMode';
import { ChevronDown, ChevronUp } from '@signozhq/icons';
import { Widgets } from 'types/api/widgets/widget';

import MetricColumnGraphs from './MetricColumnGraphs';
import MetricPageGridGraph from './MetricPageGraph';
import {
	getCpuRecentUtilizationWidgetData,
	getCurrentOffsetPartitionWidgetData,
	getInsyncReplicasWidgetData,
	getJvmGcCollectionsElapsedWidgetData,
	getJvmGCCountWidgetData,
	getJvmMemoryHeapWidgetData,
	getOldestOffsetWidgetData,
	getPartitionCountPerTopicWidgetData,
} from './MetricPageUtil';

import './MetricPage.styles.scss';
import RowCardContainer from 'container/WidgetCard/RowCardContainer';

interface CollapsibleMetricSectionProps {
	title: string;
	description: string;
	graphCount: Widgets[];
	isCollapsed: boolean;
	onToggle: () => void;
	checkIfDataExists?: (isDataAvailable: boolean) => void;
}

function CollapsibleMetricSection({
	title,
	description,
	graphCount,
	isCollapsed,
	onToggle,
	checkIfDataExists,
}: CollapsibleMetricSectionProps): JSX.Element {
	const isDarkMode = useIsDarkMode();

	return (
		<div className="metric-page-container">
			<RowCardContainer className="row-card" isDarkMode={isDarkMode}>
				<div className={cx('row-panel')}>
					<div className="row-panel-section">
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
						{isCollapsed ? (
							<ChevronDown size={14} onClick={onToggle} className="row-icon" />
						) : (
							<ChevronUp size={14} onClick={onToggle} className="row-icon" />
						)}
					</div>
				</div>
			</RowCardContainer>
			{!isCollapsed && (
				<>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						display="inline-block"
						paddingY={8}
						paddingX={5}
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
				</>
			)}
		</div>
	);
}

CollapsibleMetricSection.defaultProps = {
	checkIfDataExists: undefined,
};

function MetricPage(): JSX.Element {
	const [collapsedSections, setCollapsedSections] = useState<{
		[key: string]: boolean;
	}>({
		producerMetrics: false,
		consumerMetrics: false,
	});

	const toggleCollapse = (key: string): void => {
		setCollapsedSections((prev) => ({
			...prev,
			[key]: !prev[key],
		}));
	};

	const { t } = useTranslation('messagingQueues');

	const metricSections = [
		{
			key: 'bokerJVMMetrics',
			title: t('metricGraphCategory.brokerJVMMetrics.title'),
			description: t('metricGraphCategory.brokerJVMMetrics.description'),
			graphCount: [
				getJvmGCCountWidgetData(),
				getJvmGcCollectionsElapsedWidgetData(),
				getCpuRecentUtilizationWidgetData(),
				getJvmMemoryHeapWidgetData(),
			],
		},
		{
			key: 'partitionMetrics',
			title: t('metricGraphCategory.partitionMetrics.title'),
			description: t('metricGraphCategory.partitionMetrics.description'),
			graphCount: [
				getPartitionCountPerTopicWidgetData(),
				getCurrentOffsetPartitionWidgetData(),
				getOldestOffsetWidgetData(),
				getInsyncReplicasWidgetData(),
			],
		},
	];

	const renderedGraphCountRef = useRef(0);
	const hasLoggedRef = useRef(false);

	const checkIfDataExists = useCallback((isDataAvailable: boolean): void => {
		if (isDataAvailable) {
			renderedGraphCountRef.current += 1;

			// Only log when first graph has rendered and we haven't logged yet
			if (renderedGraphCountRef.current === 1 && !hasLoggedRef.current) {
				void logEvent('MQ Kafka: Metric view', {
					graphRendered: true,
				});
				hasLoggedRef.current = true;
			}
		}
	}, []);

	return (
		<div className="metric-page" data-testid="mq-metric-page">
			<MetricColumnGraphs checkIfDataExists={checkIfDataExists} />
			{metricSections.map(({ key, title, description, graphCount }) => (
				<CollapsibleMetricSection
					key={key}
					title={title}
					description={description}
					graphCount={graphCount}
					isCollapsed={collapsedSections[key]}
					onToggle={(): void => toggleCollapse(key)}
					checkIfDataExists={checkIfDataExists}
				/>
			))}
		</div>
	);
}

export default MetricPage;
