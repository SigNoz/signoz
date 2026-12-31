import {
	BarChart,
	BellDot,
	Binoculars,
	Bot,
	Boxes,
	Brain,
	Bug,
	ChartArea,
	DraftingCompass,
	HardDrive,
	Home,
	Keyboard,
	LayoutGrid,
	ListMinus,
	MessageSquareText,
	Package,
	Receipt,
	Rocket,
	Route,
	ScrollText,
	Settings,
	Shield,
	Sparkles,
	Unplug,
	User,
	Users,
} from '@signozhq/icons';
import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';

interface SurfacePill {
	label: string;
	icon: typeof Package;
}

/** What the composer's page pill shows for each surface; the side nav's icon for its area, else `Package`. */
export const SURFACE_PILLS: Record<KnownAssistantSurfaceDTO, SurfacePill> = {
	[KnownAssistantSurfaceDTO.ai_observabilityattribute_mapping]: {
		label: 'Attribute mapping',
		icon: Brain,
	},
	[KnownAssistantSurfaceDTO.ai_observabilityexplorer]: {
		label: 'AI explorer',
		icon: Brain,
	},
	[KnownAssistantSurfaceDTO.ai_observabilitymodel_pricing]: {
		label: 'Model pricing',
		icon: Brain,
	},
	[KnownAssistantSurfaceDTO.ai_observabilityoverview]: {
		label: 'AI overview',
		icon: Brain,
	},
	[KnownAssistantSurfaceDTO.alertchanneleditor]: {
		label: 'Notification channel',
		icon: BellDot,
	},
	[KnownAssistantSurfaceDTO.alertchannellist]: {
		label: 'Notification channels',
		icon: BellDot,
	},
	[KnownAssistantSurfaceDTO.alertdowntime]: {
		label: 'Planned downtime',
		icon: BellDot,
	},
	[KnownAssistantSurfaceDTO.alertrouting]: {
		label: 'Routing policies',
		icon: BellDot,
	},
	[KnownAssistantSurfaceDTO.alertruledetail]: { label: 'Alert', icon: BellDot },
	[KnownAssistantSurfaceDTO.alertruleeditor]: {
		label: 'Alert editor',
		icon: BellDot,
	},
	[KnownAssistantSurfaceDTO.alertrulelist]: {
		label: 'Alert rules',
		icon: BellDot,
	},
	[KnownAssistantSurfaceDTO.alerttriggered]: {
		label: 'Triggered alerts',
		icon: BellDot,
	},
	[KnownAssistantSurfaceDTO.api_monitoringexplorer]: {
		label: 'API monitoring',
		icon: Binoculars,
	},
	[KnownAssistantSurfaceDTO.dashboarddetail]: {
		label: 'Dashboard',
		icon: LayoutGrid,
	},
	[KnownAssistantSurfaceDTO.dashboardlist]: {
		label: 'Dashboards',
		icon: LayoutGrid,
	},
	[KnownAssistantSurfaceDTO.dashboardpaneleditor]: {
		label: 'Panel editor',
		icon: LayoutGrid,
	},
	[KnownAssistantSurfaceDTO.exceptiondetail]: { label: 'Exception', icon: Bug },
	[KnownAssistantSurfaceDTO.exceptionlist]: { label: 'Exceptions', icon: Bug },
	[KnownAssistantSurfaceDTO.homeoverview]: { label: 'Home', icon: Home },
	[KnownAssistantSurfaceDTO.infrastructurehostentity]: {
		label: 'Host',
		icon: Boxes,
	},
	[KnownAssistantSurfaceDTO.infrastructurehostlist]: {
		label: 'Hosts',
		icon: Boxes,
	},
	[KnownAssistantSurfaceDTO.infrastructurekubernetesentity]: {
		label: 'Kubernetes resource',
		icon: Boxes,
	},
	[KnownAssistantSurfaceDTO.infrastructurekuberneteslist]: {
		label: 'Kubernetes',
		icon: Boxes,
	},
	[KnownAssistantSurfaceDTO.integrationcatalog]: {
		label: 'Integrations',
		icon: Unplug,
	},
	[KnownAssistantSurfaceDTO.integrationdetail]: {
		label: 'Integration',
		icon: Unplug,
	},
	[KnownAssistantSurfaceDTO.licenseapply]: { label: 'License', icon: Package },
	[KnownAssistantSurfaceDTO.logdetail]: { label: 'Log', icon: ScrollText },
	[KnownAssistantSurfaceDTO.logexplorer]: {
		label: 'Logs explorer',
		icon: ScrollText,
	},
	[KnownAssistantSurfaceDTO.loglive]: { label: 'Live logs', icon: ScrollText },
	[KnownAssistantSurfaceDTO.logpipeline]: {
		label: 'Log pipelines',
		icon: ScrollText,
	},
	[KnownAssistantSurfaceDTO.messagingcelery]: {
		label: 'Celery',
		icon: ListMinus,
	},
	[KnownAssistantSurfaceDTO.messagingkafka]: { label: 'Kafka', icon: ListMinus },
	[KnownAssistantSurfaceDTO.messagingkafkadetail]: {
		label: 'Kafka detail',
		icon: ListMinus,
	},
	[KnownAssistantSurfaceDTO.messagingoverview]: {
		label: 'Messaging queues',
		icon: ListMinus,
	},
	[KnownAssistantSurfaceDTO.meterexplorer]: {
		label: 'Meter explorer',
		icon: ChartArea,
	},
	[KnownAssistantSurfaceDTO.meteroverview]: { label: 'Meter', icon: ChartArea },
	[KnownAssistantSurfaceDTO.metricexplorer]: {
		label: 'Metrics explorer',
		icon: BarChart,
	},
	[KnownAssistantSurfaceDTO.metricsummary]: {
		label: 'Metrics summary',
		icon: BarChart,
	},
	[KnownAssistantSurfaceDTO.metricvolume_control]: {
		label: 'Metric volume control',
		icon: BarChart,
	},
	[KnownAssistantSurfaceDTO.onboardingdata_source]: {
		label: 'Onboarding',
		icon: Package,
	},
	[KnownAssistantSurfaceDTO.onboardingorganization]: {
		label: 'Onboarding',
		icon: Package,
	},
	[KnownAssistantSurfaceDTO.servicedetail]: {
		label: 'Service',
		icon: HardDrive,
	},
	[KnownAssistantSurfaceDTO.servicelist]: { label: 'Services', icon: HardDrive },
	[KnownAssistantSurfaceDTO.servicemap]: { label: 'Service map', icon: Route },
	[KnownAssistantSurfaceDTO.settingsaccount]: {
		label: 'Account settings',
		icon: User,
	},
	[KnownAssistantSurfaceDTO.settingsbilling]: {
		label: 'Billing',
		icon: Receipt,
	},
	[KnownAssistantSurfaceDTO.settingsingestion]: {
		label: 'Ingestion settings',
		icon: Rocket,
	},
	[KnownAssistantSurfaceDTO.settingsmcp_server]: {
		label: 'MCP server',
		icon: Sparkles,
	},
	[KnownAssistantSurfaceDTO.settingsmembers]: {
		label: 'Members',
		icon: Users,
	},
	[KnownAssistantSurfaceDTO.settingsroles]: { label: 'Roles', icon: Shield },
	[KnownAssistantSurfaceDTO.settingsservice_accounts]: {
		label: 'Service accounts',
		icon: Bot,
	},
	[KnownAssistantSurfaceDTO.settingsshortcuts]: {
		label: 'Keyboard shortcuts',
		icon: Keyboard,
	},
	[KnownAssistantSurfaceDTO.settingssso]: {
		label: 'SSO settings',
		icon: User,
	},
	[KnownAssistantSurfaceDTO.settingsworkspace]: {
		label: 'Workspace settings',
		icon: Settings,
	},
	[KnownAssistantSurfaceDTO.supportoverview]: {
		label: 'Support',
		icon: MessageSquareText,
	},
	[KnownAssistantSurfaceDTO.tracedetail]: {
		label: 'Trace',
		icon: DraftingCompass,
	},
	[KnownAssistantSurfaceDTO.traceexplorer]: {
		label: 'Traces explorer',
		icon: DraftingCompass,
	},
	[KnownAssistantSurfaceDTO.tracefunneldetail]: {
		label: 'Trace funnel',
		icon: DraftingCompass,
	},
	[KnownAssistantSurfaceDTO.tracefunnellist]: {
		label: 'Trace funnels',
		icon: DraftingCompass,
	},
	[KnownAssistantSurfaceDTO.usageexplorer]: {
		label: 'Usage explorer',
		icon: Package,
	},
};
