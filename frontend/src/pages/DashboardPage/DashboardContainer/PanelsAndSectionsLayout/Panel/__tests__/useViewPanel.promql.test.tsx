import { render } from '@testing-library/react';
import { screen, userEvent, NO_DELAY_USER_EVENT } from 'tests/test-utils';
import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from 'react-query';
// eslint-disable-next-line no-restricted-imports
import { Provider as ReduxProvider } from 'react-redux';
import type { DashboardtypesPanelDTO } from 'api/generated/services/sigNoz.schemas';
import { useDashboardFetchRequired } from 'pages/DashboardPage/DashboardContainer/hooks/useDashboardFetchRequired';
import { QueryBuilderProvider } from 'providers/QueryBuilder';
import configureStore from 'redux-mock-store';
import appStore from 'store';
import { TestRouter } from 'tests/router';

import ViewPanelModal from '../ViewPanelModal/ViewPanelModal';
import { useViewPanel } from '../hooks/useViewPanel';
import { dashboardFetch } from './dashboardFetchFixture';

// jest.config maps the real hook to a no-op mock; this suite needs real navigation.
jest.mock('hooks/useSafeNavigate', () => {
	const { navigate } = jest.requireActual('lib/router/navigation');
	return {
		useSafeNavigate: (): unknown => ({
			safeNavigate: (to: string, opts?: { replace?: boolean }): void => {
				navigate(to, { replace: opts?.replace });
			},
		}),
	};
});

jest.mock('pages/DashboardPage/DashboardContainer/hooks/usePanelQuery', () => ({
	usePanelQuery: (): unknown => ({
		data: undefined,
		isFetching: false,
		isPreviousData: false,
		error: null,
		refetch: jest.fn(),
		cancelQuery: jest.fn(),
		pagination: undefined,
	}),
}));

jest.mock(
	'pages/DashboardPage/DashboardContainer/store/useDashboardStore',
	() => ({
		useDashboardStore: (selector: (s: unknown) => unknown): unknown =>
			selector({ dashboardId: 'dash-1', resolvedVariables: {} }),
	}),
);

jest.mock(
	'pages/DashboardPage/DashboardContainer/PanelEditor/PreviewPane/PreviewPane',
	() =>
		function MockPreviewPane(): ReactElement {
			return <div data-testid="preview-pane" />;
		},
);

jest.mock(
	'pages/DashboardPage/DashboardContainer/hooks/useDashboardFetchRequired',
);
jest.mock('../hooks/useDrilldown', () => ({
	useDrilldown: (): unknown => ({
		enableDrillDown: false,
		onPanelClick: jest.fn(),
		contextMenuProps: {
			coordinates: null,
			popoverPosition: null,
			items: null,
			onClose: jest.fn(),
		},
	}),
}));

jest.mock('../hooks/usePanelInteractions', () => ({
	usePanelInteractions: (): unknown => ({
		onDragSelect: jest.fn(),
		dashboardPreference: { syncMode: 0 },
	}),
}));

jest.mock(
	'../ViewPanelModal/ViewPanelModalHeader',
	() =>
		function MockViewPanelModalHeader(): ReactElement {
			return <div data-testid="view-panel-header" />;
		},
);

// The suite renders without AppProvider, which the license check reads.
jest.mock('hooks/auditLogs/useIsAuditLogsAvailable', () => ({
	useIsAuditLogsAvailable: (): boolean => false,
}));

function makePromPanel(name: string, promql: string): DashboardtypesPanelDTO {
	return {
		kind: 'Panel',
		spec: {
			display: { name },
			plugin: { kind: 'signoz/TimeSeriesPanel', spec: {} },
			queries: [
				{
					kind: 'time_series',
					spec: {
						plugin: {
							kind: 'signoz/PromQLQuery',
							spec: { name: 'A', query: promql, legend: '', disabled: false },
						},
					},
				},
			],
		},
	} as unknown as DashboardtypesPanelDTO;
}

const PANELS: Record<string, DashboardtypesPanelDTO> = {
	A: makePromPanel('Panel A', 'up{job="alpha"}'),
	B: makePromPanel('Panel B', 'up{job="bravo"}'),
};

function Harness(): JSX.Element {
	const { expandedPanelId, openView, closeView } = useViewPanel();
	return (
		<>
			<button
				type="button"
				data-testid="open-a"
				onClick={(): void => openView('A', PANELS.A)}
			>
				open A
			</button>
			<button
				type="button"
				data-testid="open-b"
				onClick={(): void => openView('B', PANELS.B)}
			>
				open B
			</button>
			<button type="button" data-testid="close" onClick={closeView}>
				close
			</button>
			<ViewPanelModal
				open={!!expandedPanelId}
				panel={expandedPanelId ? PANELS[expandedPanelId] : undefined}
				panelId={expandedPanelId ?? undefined}
				onClose={closeView}
			/>
		</>
	);
}

const INITIAL_ROUTE = '/dashboard/dash-1';

const renderHarness = (): void => {
	window.history.replaceState(null, '', INITIAL_ROUTE);
	render(
		<TestRouter initialRoute="/dashboard/dash-1">
			<QueryClientProvider client={new QueryClient()}>
				<ReduxProvider store={configureStore([])(appStore.getState())}>
					<QueryBuilderProvider>
						<Harness />
					</QueryBuilderProvider>
				</ReduxProvider>
			</QueryClientProvider>
		</TestRouter>,
	);
};

describe('View modal, PromQL panels', () => {
	beforeEach(() => {
		jest.mocked(useDashboardFetchRequired).mockReturnValue(dashboardFetch());
	});

	it('shows the opened panel query, not the previously viewed one', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderHarness();

		await user.click(screen.getByTestId('open-a'));
		expect(screen.getByTestId('promql-query-input-field')).toHaveValue(
			'up{job="alpha"}',
		);

		await user.click(screen.getByTestId('close'));
		await user.click(screen.getByTestId('open-b'));
		expect(screen.getByTestId('promql-query-input-field')).toHaveValue(
			'up{job="bravo"}',
		);
	});
});
