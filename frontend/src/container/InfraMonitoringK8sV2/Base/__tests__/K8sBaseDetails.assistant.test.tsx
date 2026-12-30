import { snapshot } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import {
	INFRA_MONITORING_ATTR_KEYS,
	INFRA_MONITORING_K8S_PARAMS_KEYS,
	InfraMonitoringEntity,
	VIEW_TYPES,
} from '../../constants';
import { K8S_ENTITY_EVENTS_EXPRESSION_KEY } from '../../EntityDetailsUtils/EntityEvents/hooks';
import { K8S_ENTITY_LOGS_EXPRESSION_KEY } from '../../EntityDetailsUtils/EntityLogs/hooks';
import K8sBaseDetails from '../K8sBaseDetails';

jest.mock('../entity.registry', () => ({
	getEntityConfig: (category: string): unknown => ({
		list: {
			entity: category,
			tableColumns: [],
			fetchListData: jest.fn().mockResolvedValue({ records: [], total: 0 }),
			getRowKey: (): string => '',
			getItemKey: (): string => '',
		},
	}),
}));

const DEPLOYMENT = {
	name: 'checkout',
	meta: {
		[INFRA_MONITORING_ATTR_KEYS.K8S_NAMESPACE_NAME]: 'shop',
		[INFRA_MONITORING_ATTR_KEYS.K8S_CLUSTER_NAME]: 'prod',
	},
};
type Deployment = typeof DEPLOYMENT;

function renderDrawer(searchParams: Record<string, string>): void {
	render(
		<NuqsTestingAdapter
			searchParams={{
				[INFRA_MONITORING_K8S_PARAMS_KEYS.SELECTED_ITEM]: DEPLOYMENT.name,
				[INFRA_MONITORING_K8S_PARAMS_KEYS.DETAIL_RELATIVE_TIME]: '1h',
				...searchParams,
			}}
		>
			<K8sBaseDetails<Deployment>
				category={InfraMonitoringEntity.DEPLOYMENTS}
				getSelectedItemExpression={(): string => ''}
				fetchEntityData={jest
					.fn()
					.mockResolvedValue({ data: DEPLOYMENT, error: null })}
				getEntityName={({ name }): string => name}
				getInitialLogTracesExpression={(): string =>
					"k8s.deployment.name = 'checkout'"
				}
				getInitialEventsExpression={(): string => "k8s.object.name = 'checkout'"}
				metadataConfig={[]}
				entityWidgetInfo={[]}
				getEntityQueryPayload={jest.fn().mockReturnValue([])}
				queryKeyPrefix="deployment"
				tabsConfig={{ showOverview: true }}
			/>
		</NuqsTestingAdapter>,
	);
}

describe('K8sBaseDetails — assistant context', () => {
	it('sends the open record under its parents, with the drawer time and the filter the logs tab ran', async () => {
		renderDrawer({
			[INFRA_MONITORING_K8S_PARAMS_KEYS.VIEW]: VIEW_TYPES.LOGS,
			[K8S_ENTITY_LOGS_EXPRESSION_KEY]: "severity_text = 'ERROR'",
		});

		await waitFor(() =>
			expect(snapshot().activePaths).toStrictEqual([
				{
					focused: true,
					nodes: [
						{ target: { kind: 'cluster', resourceId: 'prod' } },
						{ target: { kind: 'namespace', resourceId: 'shop' } },
						{
							target: { kind: 'deployment', resourceId: 'checkout' },
							state: {
								time: {
									mode: 'range',
									startMs: expect.any(Number),
									endMs: expect.any(Number),
									preset: '1h',
								},
								activeViewPath: ['logs'],
								dataViews: [
									{
										key: 'entity_logs',
										shape: 'list',
										signal: 'logs',
										filter: {
											expression:
												"k8s.deployment.name = 'checkout' AND (severity_text = 'ERROR')",
										},
									},
								],
							},
						},
					],
				},
			]),
		);
	});

	it('scopes the events tab by the events filter, not the logs one', async () => {
		renderDrawer({
			[INFRA_MONITORING_K8S_PARAMS_KEYS.VIEW]: VIEW_TYPES.EVENTS,
			[K8S_ENTITY_EVENTS_EXPRESSION_KEY]: "k8s.event.reason = 'BackOff'",
		});

		await waitFor(() =>
			expect(
				snapshot().activePaths?.[0].nodes.at(-1)?.state?.dataViews,
			).toStrictEqual([
				{
					key: 'entity_events',
					shape: 'table',
					signal: 'logs',
					filter: {
						expression:
							"k8s.object.name = 'checkout' AND (k8s.event.reason = 'BackOff')",
					},
				},
			]),
		);
	});

	it('sends no data view on a tab that only shows charts', async () => {
		renderDrawer({
			[INFRA_MONITORING_K8S_PARAMS_KEYS.VIEW]: VIEW_TYPES.METRICS,
		});

		await waitFor(() =>
			expect(snapshot().activePaths?.[0].nodes.at(-1)?.state).toStrictEqual({
				time: expect.objectContaining({ preset: '1h' }),
				activeViewPath: ['metrics'],
			}),
		);
	});

	it('sends the related list the overview tab shows, with the filter typed there', async () => {
		renderDrawer({
			[INFRA_MONITORING_K8S_PARAMS_KEYS.OVERVIEW_EXPRESSION]:
				"k8s.pod.name = 'checkout-1'",
		});

		await waitFor(() =>
			expect(snapshot().activePaths).toStrictEqual([
				{
					focused: true,
					nodes: [
						{ target: { kind: 'cluster', resourceId: 'prod' } },
						{ target: { kind: 'namespace', resourceId: 'shop' } },
						{
							target: { kind: 'deployment', resourceId: 'checkout' },
							state: {
								time: expect.objectContaining({ preset: '1h' }),
								activeViewPath: ['overview'],
								dataViews: [
									{
										key: 'pod_list',
										shape: 'table',
										signal: 'metrics',
										filter: {
											expression:
												"k8s.cluster.name = 'prod' AND k8s.namespace.name = 'shop' AND k8s.deployment.name = 'checkout' AND (k8s.pod.name = 'checkout-1')",
										},
									},
								],
							},
						},
					],
				},
			]),
		);
	});

	it('follows the resource picked on the overview tab', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderDrawer({});

		await user.click(await screen.findByTestId('overview-resource-select'));
		await user.click(await screen.findByTestId('overview-resource-option-nodes'));

		await waitFor(() =>
			expect(
				snapshot().activePaths?.[0].nodes.at(-1)?.state?.dataViews,
			).toStrictEqual([
				{
					key: 'node_list',
					shape: 'table',
					signal: 'metrics',
					filter: { expression: "k8s.cluster.name = 'prod'" },
				},
			]),
		);
	});

	it('hands the path back to the drawer when the overview tab is left', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderDrawer({});

		await user.click(await screen.findByTestId('drawer-tab-bar-button-metrics'));

		await waitFor(() =>
			expect(snapshot().activePaths).toStrictEqual([
				{
					focused: true,
					nodes: [
						expect.anything(),
						expect.anything(),
						{
							target: { kind: 'deployment', resourceId: 'checkout' },
							state: {
								time: expect.objectContaining({ preset: '1h' }),
								activeViewPath: ['metrics'],
							},
						},
					],
				},
			]),
		);
	});
});
