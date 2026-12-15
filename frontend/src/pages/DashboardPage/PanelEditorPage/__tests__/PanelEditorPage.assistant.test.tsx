import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import {
	type DashboardtypesGettableDashboardV2DTO,
	DashboardtypesPanelKindDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesPanelKind,
	DashboardtypesSourceDTO,
	DashboardtypesVariableEnvelopeGithubComSigNozSignozPkgTypesDashboardtypesTextVariableSpecDTOKind as TextVariableKind,
} from 'api/generated/services/sigNoz.schemas';
import ROUTES from 'constants/routes';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import { render, screen, waitFor } from 'tests/test-utils';

import { useDashboardStore } from '../../DashboardContainer/store/useDashboardStore';
import PanelEditorPage from '../PanelEditorPage';

// The route's own fetch; the page reads only the loaded dashboard here.
jest.mock('../../DashboardContainer/hooks/useDashboardFetch', () => ({
	useDashboardFetch: (): object => ({
		dashboard: mockDashboard,
		isLoading: false,
		isError: false,
		error: null,
		refetch: jest.fn(),
	}),
}));
jest.mock(
	'../../DashboardContainer/hooks/useSyncVariablesForSuggestions',
	() => ({
		useSyncVariablesForSuggestions: jest.fn(),
	}),
);
jest.mock(
	'../../DashboardContainer/VariablesBar/hooks/useSeedVariableSelection',
	() => ({ useSeedVariableSelection: jest.fn() }),
);
jest.mock('../../DashboardContainer/PanelEditor', () => ({
	__esModule: true,
	default: (): JSX.Element => <div data-testid="panel-editor" />,
}));

const DASHBOARD_ID = 'd-123';

const mockDashboard: DashboardtypesGettableDashboardV2DTO = {
	id: DASHBOARD_ID,
	name: DASHBOARD_ID,
	orgId: 'org',
	source: DashboardtypesSourceDTO.user,
	locked: false,
	schemaVersion: 'v6',
	tags: [],
	spec: {
		display: { name: 'Checkout overview' },
		duration: '1h',
		layouts: [],
		panels: {
			'p-latency': {
				kind: DashboardtypesPanelKindDTO.Panel,
				spec: {
					display: { name: 'P99 latency' },
					plugin: { kind: TimeSeriesPanelKind['signoz/TimeSeriesPanel'], spec: {} },
					queries: [],
				},
			},
		},
		variables: [
			{
				kind: TextVariableKind.TextVariable,
				spec: { name: 'env', value: '', display: { name: 'env' } },
			},
		],
	},
};

describe('PanelEditorPage assistant context', () => {
	beforeEach(() => {
		server.use(setupAuthzAdmin());
		useDashboardStore.getState().setVariableValues(DASHBOARD_ID, {
			env: { value: 'prod', allSelected: false },
		});
	});

	afterEach(() => {
		server.resetHandlers();
	});

	it('adds the dashboard as root, with the variables the preview runs with', async () => {
		render(<PanelEditorPage />, undefined, {
			initialRoute: `/dashboard/${DASHBOARD_ID}/panel/p-latency`,
			routePath: ROUTES.DASHBOARD_PANEL_EDITOR,
		});
		await expect(
			screen.findByTestId('panel-editor'),
		).resolves.toBeInTheDocument();

		// The context registers in an effect, which can run after the editor is in the DOM.
		await waitFor(() =>
			expect(
				snapshotAssistantContext({
					surface: KnownAssistantSurfaceDTO.dashboardpaneleditor,
					activeViewPath: [],
				}),
			).toStrictEqual({
				surface: KnownAssistantSurfaceDTO.dashboardpaneleditor,
				root: {
					kind: 'dashboard',
					resourceId: DASHBOARD_ID,
					resourceName: 'Checkout overview',
				},
				state: { variableValues: [{ name: 'env', value: 'prod' }] },
			}),
		);
	});
});
