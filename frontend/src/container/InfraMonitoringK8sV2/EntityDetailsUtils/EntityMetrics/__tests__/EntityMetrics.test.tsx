import type { ComponentProps } from 'react';
import {
	type InframonitoringtypesPodCountsByStatusDTO,
	type InframonitoringtypesPodRecordDTO,
	InframonitoringtypesPodStatusDTO,
} from 'api/generated/services/sigNoz.schemas';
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

type DashboardProps = ComponentProps<typeof DashboardContainer>;

const mockDashboard = jest.fn<void, [DashboardProps]>();
jest.mock('pages/DashboardPage/DashboardContainer', () => ({
	__esModule: true,
	default: (props: DashboardProps): null => {
		mockDashboard(props);
		return null;
	},
}));

const POD_COUNTS: InframonitoringtypesPodCountsByStatusDTO = {
	completed: 0,
	containerCannotRun: 0,
	containerCreating: 0,
	crashLoopBackOff: 0,
	createContainerConfigError: 0,
	errImagePull: 0,
	error: 0,
	evicted: 0,
	failed: 0,
	imagePullBackOff: 0,
	nodeAffinity: 0,
	nodeLost: 0,
	oomKilled: 0,
	pending: 0,
	running: 0,
	shutdown: 0,
	unexpectedAdmissionError: 0,
	unknown: 0,
};

const podNamed = (name: string): InframonitoringtypesPodRecordDTO => ({
	meta: { 'k8s.pod.name': name },
	podAge: 0,
	podCPU: 0,
	podCPULimit: 0,
	podCPURequest: 0,
	podCountsByStatus: POD_COUNTS,
	podMemory: 0,
	podMemoryLimit: 0,
	podMemoryRequest: 0,
	podRestarts: 0,
	podStatus: InframonitoringtypesPodStatusDTO.running,
	podUID: name,
});

function mount(pod: InframonitoringtypesPodRecordDTO): JSX.Element {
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

const lastProps = (): DashboardProps => {
	const { lastCall } = mockDashboard.mock;
	if (!lastCall) {
		throw new Error('The dashboard never rendered');
	}
	return lastCall[0];
};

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
