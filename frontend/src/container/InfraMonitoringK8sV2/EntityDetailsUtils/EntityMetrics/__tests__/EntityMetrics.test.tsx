import type { ComponentProps } from 'react';
import {
	InfraMonitoringEntity,
	VIEW_TYPES,
} from 'container/InfraMonitoringK8sV2/constants';
import {
	getPodMetricsQueryPayload,
	podWidgetInfo,
} from 'container/InfraMonitoringK8sV2/Pods/constants';
import type DashboardContainer from 'pages/DashboardPage/DashboardContainer';
import { resolveControls } from 'pages/DashboardPage/DashboardContainer/controls/dashboardControls';
import { GlobalTimeProvider } from 'store/globalTime';
import { render, screen } from 'tests/test-utils';

import EntityMetrics from '../EntityMetrics';

const mockDashboard = jest.fn();
jest.mock('pages/DashboardPage/DashboardContainer', () => ({
	__esModule: true,
	default: (props: unknown): null => {
		mockDashboard(props);
		return null;
	},
}));

type DashboardProps = ComponentProps<typeof DashboardContainer>;

const podNamed = (name: string): never =>
	({ meta: { 'k8s.pod.name': name } }) as never;

function mount(pod: never): JSX.Element {
	return (
		<GlobalTimeProvider initialTime="30m">
			<EntityMetrics
				entity={pod}
				entityWidgetInfo={podWidgetInfo}
				getEntityQueryPayload={getPodMetricsQueryPayload}
				queryKey="podMetrics"
				category={InfraMonitoringEntity.PODS}
				view={VIEW_TYPES.METRICS}
			/>
		</GlobalTimeProvider>
	);
}

const lastProps = (): DashboardProps => mockDashboard.mock.lastCall[0];

describe('EntityMetrics', () => {
	beforeEach(() => mockDashboard.mockClear());

	it("mounts the entity's charts read-only, under the drawer's own time picker", () => {
		render(mount(podNamed('pod-a')));

		expect(screen.getByTestId('drawer-time-selection')).toBeInTheDocument();
		const { dashboard, readOnly, controls } = lastProps();
		expect(
			Object.values(dashboard.spec.panels).map(({ spec }) => spec.display.name),
		).toStrictEqual(podWidgetInfo.map(({ title }) => title));
		expect(readOnly).toBe(true);
		const resolved = resolveControls(controls, true);
		expect(resolved.toolbar.timeRange).toBe(false);
		expect(resolved.panelActions).toMatchObject({
			drilldown: true,
			zoom: true,
			view: false,
			createAlert: false,
		});
	});

	it('keeps its dashboard across renders and rebuilds it for another entity', () => {
		const pod = podNamed('pod-a');
		const { rerender } = render(mount(pod));
		const first = lastProps();

		rerender(mount(pod));
		expect(lastProps().dashboard).toBe(first.dashboard);
		expect(lastProps().drilldownActions).toBe(first.drilldownActions);

		rerender(mount(podNamed('pod-b')));
		expect(JSON.stringify(lastProps().dashboard)).toContain('pod-b');
		expect(lastProps().querySource?.queryKey).not.toStrictEqual(
			first.querySource?.queryKey,
		);
	});
});
