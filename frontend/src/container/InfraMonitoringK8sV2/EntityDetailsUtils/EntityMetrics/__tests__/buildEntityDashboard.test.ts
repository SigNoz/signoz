import { prepareQueryRangePayloadV5 } from 'api/v5/queryRange/prepareQueryRangePayloadV5';
import { DOCS_BASE_URL } from 'constants/app';
import {
	getHostMetricsQueryPayload,
	hostWidgetInfo,
} from 'container/InfraMonitoringHostsV2/constants';
import type { K8sDetailsWidgetInfo } from 'container/InfraMonitoringK8sV2/Base/types';
import {
	clusterWidgetInfo,
	getClusterMetricsQueryPayload,
} from 'container/InfraMonitoringK8sV2/Clusters/constants';
import {
	INFRA_MONITORING_ATTR_KEYS,
	podUtilizationByPodWidgetInfo,
} from 'container/InfraMonitoringK8sV2/constants';
import { containerWidgetInfo } from 'container/InfraMonitoringK8sV2/Containers/constants';
import { getContainerMetricsQueryPayload } from 'container/InfraMonitoringK8sV2/Containers/metrics';
import {
	daemonSetWidgetInfo,
	getDaemonSetMetricsQueryPayload,
	getDaemonSetPodMetricsQueryPayload,
} from 'container/InfraMonitoringK8sV2/DaemonSets/constants';
import {
	deploymentWidgetInfo,
	getDeploymentMetricsQueryPayload,
	getDeploymentPodMetricsQueryPayload,
} from 'container/InfraMonitoringK8sV2/Deployments/constants';
import {
	getJobMetricsQueryPayload,
	getJobPodMetricsQueryPayload,
	jobWidgetInfo,
} from 'container/InfraMonitoringK8sV2/Jobs/constants';
import {
	getNamespaceMetricsQueryPayload,
	getNamespacePodMetricsQueryPayload,
	namespaceWidgetInfo,
} from 'container/InfraMonitoringK8sV2/Namespaces/constants';
import {
	getNodeMetricsQueryPayload,
	nodeWidgetInfo,
} from 'container/InfraMonitoringK8sV2/Nodes/constants';
import {
	getPodMetricsQueryPayload,
	podWidgetInfo,
} from 'container/InfraMonitoringK8sV2/Pods/constants';
import {
	getStatefulSetMetricsQueryPayload,
	getStatefulSetPodMetricsQueryPayload,
	statefulSetWidgetInfo,
} from 'container/InfraMonitoringK8sV2/StatefulSets/constants';
import {
	getVolumeMetricsQueryPayload,
	volumeWidgetInfo,
} from 'container/InfraMonitoringK8sV2/Volumes/constants';
import type { GetQueryResultsProps } from 'lib/dashboard/getQueryResults';
import { requireQueryPanelDefinition } from 'pages/DashboardPage/DashboardContainer/Panels/capabilities';
import type { PanelKind } from 'pages/DashboardPage/DashboardContainer/Panels/types/panelKind';
import { buildQueryRangeRequest } from 'pages/DashboardPage/DashboardContainer/queryV5/buildQueryRangeRequest';

import { buildEntityDashboard } from '../buildEntityDashboard';

const START_SECONDS = 1_705_315_200;
const END_SECONDS = 1_705_318_800;

// One record every entity's builder can read its filters from.
const ENTITY = {
	hostName: 'host-1',
	meta: Object.fromEntries(
		Object.values(INFRA_MONITORING_ATTR_KEYS).map((key) => [key, `the-${key}`]),
	),
};

type GetPayload = (
	entity: never,
	start: number,
	end: number,
) => GetQueryResultsProps[];

const ENTITIES: [string, K8sDetailsWidgetInfo[], GetPayload][] = [
	['host', hostWidgetInfo, getHostMetricsQueryPayload],
	['cluster', clusterWidgetInfo, getClusterMetricsQueryPayload],
	['container', containerWidgetInfo, getContainerMetricsQueryPayload],
	['daemonset', daemonSetWidgetInfo, getDaemonSetMetricsQueryPayload],
	['deployment', deploymentWidgetInfo, getDeploymentMetricsQueryPayload],
	['job', jobWidgetInfo, getJobMetricsQueryPayload],
	['namespace', namespaceWidgetInfo, getNamespaceMetricsQueryPayload],
	['node', nodeWidgetInfo, getNodeMetricsQueryPayload],
	['pod', podWidgetInfo, getPodMetricsQueryPayload],
	['statefulset', statefulSetWidgetInfo, getStatefulSetMetricsQueryPayload],
	['volume', volumeWidgetInfo, getVolumeMetricsQueryPayload],
	[
		'daemonset pods',
		podUtilizationByPodWidgetInfo,
		getDaemonSetPodMetricsQueryPayload,
	],
	[
		'deployment pods',
		podUtilizationByPodWidgetInfo,
		getDeploymentPodMetricsQueryPayload,
	],
	['job pods', podUtilizationByPodWidgetInfo, getJobPodMetricsQueryPayload],
	[
		'namespace pods',
		podUtilizationByPodWidgetInfo,
		getNamespacePodMetricsQueryPayload,
	],
	[
		'statefulset pods',
		podUtilizationByPodWidgetInfo,
		getStatefulSetPodMetricsQueryPayload,
	],
];

const onTheWire = (value: unknown): unknown =>
	JSON.parse(JSON.stringify(value));

describe('buildEntityDashboard', () => {
	it.each(ENTITIES)(
		'sends the same requests for every %s chart',
		(id, widgets, getPayload) => {
			const payloads = getPayload(ENTITY as never, START_SECONDS, END_SECONDS);
			const { panels, layouts } = buildEntityDashboard(id, widgets, payloads).spec;

			expect(payloads).toHaveLength(widgets.length);
			expect(Object.keys(panels)).toHaveLength(widgets.length);
			expect(layouts[0].spec.items).toHaveLength(widgets.length);

			Object.values(panels).forEach((panel, index) => {
				const { plugin, queries, display } = panel.spec;
				expect(display.name).toBe(widgets[index].title);
				expect(display.description).toBe(
					`${widgets[index].description} [Learn more](${DOCS_BASE_URL}/docs${widgets[index].docPath})`,
				);
				const request = buildQueryRangeRequest({
					queries,
					queryCapabilities: requireQueryPanelDefinition(plugin.kind as PanelKind)
						.queryCapabilities,
					startMs: START_SECONDS * 1000,
					endMs: END_SECONDS * 1000,
				});
				expect(onTheWire(request)).toStrictEqual(
					onTheWire(prepareQueryRangePayloadV5(payloads[index]).queryPayload),
				);
			});
		},
	);
});
