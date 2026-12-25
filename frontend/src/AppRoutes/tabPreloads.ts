import type { LoadableComponent } from 'components/Loadable/types';
import { AlertHistory, EditRules } from 'pages/AlertDetails/lazyTabs';
import { AuditLogsExplorer } from 'pages/AuditLogsModule/lazyTabs';
import {
	ExplorerPage as LLMExplorer,
	LLMObservabilityAttributeMapping,
	LLMObservabilityModelPricing,
	OverviewPage as LLMOverview,
} from 'pages/LLMObservability/lazyTabs';
import { LogsExplorer, Pipelines } from 'pages/LogsModulePage/lazyTabs';
import {
	CeleryOverview,
	CeleryTask,
	MessagingQueues,
	MQDetailPage,
} from 'pages/MessagingQueues/lazyTabs';
import {
	BreakDownPage,
	ExplorerPage as MeterExplorer,
} from 'pages/MeterExplorer/lazyTabs';
import {
	ExplorerPage as MetricsExplorer,
	SummaryPage,
	VolumeControlTab,
} from 'pages/MetricsExplorer/lazyTabs';
import {
	TracesExplorer,
	TracesFunnelDetails,
	TracesFunnels,
} from 'pages/TracesModulePage/lazyTabs';

import type { AppRoutes } from './routes';

/**
 * The tab a module page opens on each route. The tab's chunk is imported by the
 * page's own chunk, so without this it starts downloading only after the page has.
 */
export const TAB_PRELOADS: Partial<
	Record<AppRoutes['key'], LoadableComponent>
> = {
	LOGS: LogsExplorer,
	LOGS_PIPELINES: Pipelines,
	TRACES_EXPLORER: TracesExplorer,
	TRACES_FUNNELS: TracesFunnels,
	TRACES_FUNNELS_DETAIL: TracesFunnelDetails,
	METRICS_EXPLORER: SummaryPage,
	METRICS_EXPLORER_EXPLORER: MetricsExplorer,
	METRICS_EXPLORER_VOLUME_CONTROL: VolumeControlTab,
	METER: BreakDownPage,
	METER_EXPLORER: MeterExplorer,
	AI_OBSERVABILITY_OVERVIEW: LLMOverview,
	AI_OBSERVABILITY_EXPLORER: LLMExplorer,
	AI_OBSERVABILITY_CONFIGURATION: LLMObservabilityModelPricing,
	AI_OBSERVABILITY_ATTRIBUTE_MAPPING: LLMObservabilityAttributeMapping,
	AUDIT_LOGS: AuditLogsExplorer,
	ALERT_OVERVIEW: EditRules,
	ALERT_HISTORY: AlertHistory,
	MESSAGING_QUEUES_OVERVIEW: CeleryOverview,
	MESSAGING_QUEUES_KAFKA: MessagingQueues,
	MESSAGING_QUEUES_KAFKA_DETAIL: MQDetailPage,
	MESSAGING_QUEUES_CELERY_TASK: CeleryTask,
};
