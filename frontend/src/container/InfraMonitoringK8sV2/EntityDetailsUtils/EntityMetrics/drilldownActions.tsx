import { Compass } from '@signozhq/icons';
import { DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind } from 'api/generated/services/sigNoz.schemas';
import { logInfraExplorerNavigatedEvent } from 'container/InfraMonitoringK8sV2/Base/events';
import { getDrawerDurationMs } from 'container/InfraMonitoringK8sV2/Base/useDrawerLifecycleStore';
import { InfraMonitoringEntity } from 'container/InfraMonitoringK8sV2/constants';
import type { ActionSource } from 'pages/DashboardPage/DashboardContainer/Panels/interactions/providers/types';
import { getMetricsExplorerUrl } from 'utils/explorerUtils';

interface EntityDrilldownArgs {
	category: InfraMonitoringEntity;
	view: string;
	/** `custom`, or the relative interval the explorer should keep following. */
	selectedInterval: string;
	titleOf: (panelId: string) => string;
}

/** Opens the chart in Metrics Explorer. */
export function getEntityDrilldownActions({
	category,
	view,
	selectedInterval,
	titleOf,
}: EntityDrilldownArgs): ActionSource[] {
	const explorer: ActionSource = {
		id: 'metrics-explorer',
		needsBuilderQuery: false,
		kinds: [TimeSeriesKind['signoz/TimeSeriesPanel']],
		provide: ({ panelId }, env) => [
			{
				id: 'open-metrics-explorer',
				testId: 'drilldown-open-metrics-explorer',
				label: 'Open in Metrics Explorer',
				icon: <Compass size={16} />,
				run: (): void => {
					logInfraExplorerNavigatedEvent({
						entityType: category,
						destination: 'metrics_explorer',
						source: 'chart_drilldown',
						tab: view,
						sourceKey: titleOf(panelId),
						drawerDurationMsAtNavigation: getDrawerDurationMs(),
					});
					// The whole window: the clicked bucket alone would plot a point or two.
					env.navigate(
						getMetricsExplorerUrl({
							query: env.query,
							...(selectedInterval === 'custom'
								? {
										startTimeMs: env.timeRange.startMs,
										endTimeMs: env.timeRange.endMs,
									}
								: { relativeTime: selectedInterval }),
						}),
						true,
					);
					env.close();
				},
			},
		],
	};

	return [explorer];
}
