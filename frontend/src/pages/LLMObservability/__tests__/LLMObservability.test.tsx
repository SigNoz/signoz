import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import ROUTES from 'constants/routes';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import {
	LLM_PRICING_ENDPOINT,
	makeListResponse,
	mockRules,
} from 'container/LLMObservability/Settings/ModelPricing/__tests__/fixtures';
import { LLMPricingRuleListPermission } from 'lib/authz/hooks/useAuthZ/permissions/llm-pricing-rule.permissions';
import { denyPermissions } from 'lib/authz/utils/authz-test-utils';
import { navigate } from 'lib/router/navigation';
import { rest, server } from 'mocks-server/server';
import {
	configure,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import LLMObservabilityPage from '..';

jest.mock('lib/authz/hooks/useAuthZ/useAuthZ');

// Each tab is a lazy chunk; a cold jest transform of its module can exceed the 1s default.
configure({ asyncUtilTimeout: 5000 });

// The Overview tab renders the full V2 DashboardContainer (toolbar + date picker
// call useNavigationType, which needs a data router this integration test doesn't
// set up). These cases assert tab routing, not dashboard rendering, so stub it.
jest.mock('pages/DashboardPage/DashboardContainer', () => ({
	__esModule: true,
	default: (): JSX.Element => <div data-testid="llm-overview-dashboard" />,
}));

// Same data-router gap as the dashboard above: the Explorer toolbar calls useNavigationType.
jest.mock('container/LLMObservability/Explorer/Explorer', () => ({
	__esModule: true,
	default: (): JSX.Element => <div data-testid="llm-observability-explorer" />,
}));

jest.mock('lib/router/navigation', () => ({
	...jest.requireActual('lib/router/navigation'),
	navigate: jest.fn(),
}));

const mockNavigate = navigate as jest.MockedFunction<typeof navigate>;

const SYSTEM_DASHBOARD_ENDPOINT = '*/api/v2/dashboards/system/ai-o11y-overview';

function setupSystemDashboard(): void {
	server.use(
		rest.get(SYSTEM_DASHBOARD_ENDPOINT, (_req, res, ctx) =>
			res(
				ctx.status(200),
				ctx.json({
					status: 'success',
					data: {
						orgId: 'org',
						locked: true,
						name: 'signoz---ai-o11y-overview',
						schemaVersion: 'v6',
						source: 'system',
						tags: null,
						spec: {
							display: { name: 'AI Observability Overview' },
							variables: [],
							panels: {},
							layouts: [],
						},
					},
				}),
			),
		),
	);
}

function setupList(items = mockRules): void {
	server.use(
		rest.get(LLM_PRICING_ENDPOINT, (_req, res, ctx) =>
			res(ctx.status(200), ctx.json(makeListResponse(items))),
		),
	);
}

describe('LLMObservability (integration)', () => {
	beforeEach(() => {
		window.history.pushState(null, '', '/');
		mockNavigate.mockClear();
		denyPermissions();
	});

	afterEach(() => {
		server.resetHandlers();
	});

	it('renders the overview panel and the tab bar on the overview route', async () => {
		setupSystemDashboard();
		render(<LLMObservabilityPage />, undefined, {
			initialRoute: ROUTES.AI_OBSERVABILITY_OVERVIEW,
		});

		expect(screen.getByTestId('llm-observability-page')).toBeInTheDocument();
		await expect(
			screen.findByTestId('llm-observability-overview'),
		).resolves.toBeInTheDocument();
		await waitFor(() =>
			expect(screen.getByTestId('llm-overview-dashboard')).toBeInTheDocument(),
		);
		expect(screen.getByRole('tab', { name: 'Overview' })).toBeInTheDocument();
		expect(screen.getByRole('tab', { name: 'Explorer' })).toBeInTheDocument();
		expect(
			screen.getByRole('tab', { name: /Model pricing/ }),
		).toBeInTheDocument();
		expect(
			screen.getByRole('tab', { name: /Attribute Mapping/ }),
		).toBeInTheDocument();
	});

	it('sends the system dashboard as the assistant root, never its made-up id', async () => {
		setupSystemDashboard();
		render(<LLMObservabilityPage />, undefined, {
			initialRoute: ROUTES.AI_OBSERVABILITY_OVERVIEW,
		});
		await expect(
			screen.findByTestId('llm-overview-dashboard'),
		).resolves.toBeInTheDocument();

		expect(
			snapshotAssistantContext({
				surface: KnownAssistantSurfaceDTO.ai_observabilityoverview,
				activeViewPath: [],
			})?.root,
		).toStrictEqual({
			kind: 'system_dashboard',
			resourceId: 'ai-o11y-overview',
			resourceName: 'AI Observability Overview',
		});
	});

	it('navigates to the configuration route when the Model pricing tab is clicked', async () => {
		const user = userEvent.setup();
		render(<LLMObservabilityPage />, undefined, {
			initialRoute: ROUTES.AI_OBSERVABILITY_OVERVIEW,
		});

		await user.click(screen.getByRole('tab', { name: /Model pricing/ }));

		expect(mockNavigate).toHaveBeenCalledWith(
			ROUTES.AI_OBSERVABILITY_CONFIGURATION,
		);
	});

	it('navigates to the attribute mapping route when that tab is clicked', async () => {
		const user = userEvent.setup();
		render(<LLMObservabilityPage />, undefined, {
			initialRoute: ROUTES.AI_OBSERVABILITY_OVERVIEW,
		});

		await user.click(screen.getByRole('tab', { name: /Attribute Mapping/ }));

		expect(mockNavigate).toHaveBeenCalledWith(
			ROUTES.AI_OBSERVABILITY_ATTRIBUTE_MAPPING,
		);
	});

	it('navigates to the explorer route when the Explorer tab is clicked', async () => {
		const user = userEvent.setup();
		render(<LLMObservabilityPage />, undefined, {
			initialRoute: ROUTES.AI_OBSERVABILITY_OVERVIEW,
		});

		await user.click(screen.getByRole('tab', { name: /Explorer/ }));

		expect(mockNavigate).toHaveBeenCalledWith(ROUTES.AI_OBSERVABILITY_EXPLORER);
	});

	it('renders the explorer panel on the explorer route', async () => {
		render(<LLMObservabilityPage />, undefined, {
			initialRoute: ROUTES.AI_OBSERVABILITY_EXPLORER,
		});

		await expect(
			screen.findByTestId('llm-observability-explorer'),
		).resolves.toBeInTheDocument();
	});

	it('renders the attribute mapping page on the attribute mapping route', async () => {
		render(<LLMObservabilityPage />, undefined, {
			initialRoute: ROUTES.AI_OBSERVABILITY_ATTRIBUTE_MAPPING,
		});

		await expect(
			screen.findByTestId('llm-observability-attribute-mapping-page'),
		).resolves.toBeInTheDocument();
	});

	it('renders the model-pricing page on the configuration route', async () => {
		setupList();
		render(<LLMObservabilityPage />, undefined, {
			initialRoute: ROUTES.AI_OBSERVABILITY_CONFIGURATION,
		});

		await waitFor(() =>
			expect(
				screen.getByTestId('llm-observability-model-pricing-page'),
			).toBeInTheDocument(),
		);
	});

	it('shows permission denied on the configuration route when listing pricing rules is denied', async () => {
		denyPermissions(LLMPricingRuleListPermission);
		setupList();
		render(<LLMObservabilityPage />, undefined, {
			initialRoute: ROUTES.AI_OBSERVABILITY_CONFIGURATION,
		});

		await expect(
			screen.findByText('Uh-oh! You are not authorized'),
		).resolves.toBeInTheDocument();
		expect(
			screen.queryByTestId('llm-observability-model-pricing-page'),
		).not.toBeInTheDocument();
	});
});
