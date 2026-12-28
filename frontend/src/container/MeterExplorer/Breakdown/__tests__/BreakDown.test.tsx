import type { DashboardtypesGettableDashboardV2DTO } from 'api/generated/services/sigNoz.schemas';
import type { DashboardControlsInput } from 'pages/DashboardPage/DashboardContainer/controls/types';
import { LOCALSTORAGE } from 'constants/localStorage';
import type { ActionSource } from 'pages/DashboardPage/DashboardContainer/Panels/interactions/providers/types';
import { resolveControls } from 'pages/DashboardPage/DashboardContainer/controls/dashboardControls';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';
import { getScopedKey } from 'utils/storage';

import BreakDown from '../BreakDown';
import { COST_METER_DASHBOARD, COST_METER_DASHBOARD_ID } from '../dashboard';

const UTC_NOTICE_KEY = getScopedKey(LOCALSTORAGE.DISSMISSED_COST_METER_INFO);

jest.mock('pages/DashboardPage/DashboardContainer', () => ({
	__esModule: true,
	default: ({
		dashboard,
		readOnly,
		controls,
		drilldownActions,
	}: {
		dashboard: DashboardtypesGettableDashboardV2DTO;
		readOnly: boolean;
		controls: DashboardControlsInput;
		drilldownActions: readonly ActionSource[];
	}): JSX.Element => (
		<div
			data-testid="dashboard-container"
			data-dashboard-id={dashboard.id}
			data-read-only={String(readOnly)}
			data-controls={JSON.stringify(controls)}
			data-drilldown-actions={drilldownActions.map((source) => source.id).join()}
		/>
	),
}));

describe('Cost meter breakdown', () => {
	afterEach(() => {
		localStorage.clear();
	});

	it('mounts the assembled dashboard read-only as charts only, with its own drilldown and no auto-refresh', () => {
		render(<BreakDown />);

		const dashboard = screen.getByTestId('dashboard-container');
		expect(dashboard).toHaveAttribute(
			'data-dashboard-id',
			COST_METER_DASHBOARD_ID,
		);
		expect(dashboard).toHaveAttribute('data-read-only', 'true');
		const controls = resolveControls(
			JSON.parse(dashboard.getAttribute('data-controls') ?? ''),
			true,
		);
		expect(controls.header.breadcrumbs).toBe(false);
		expect(controls.panelActions.createAlert).toBe(false);
		expect(controls.panelActions.drilldown).toBe(true);
		expect(dashboard).toHaveAttribute('data-drilldown-actions', 'cost-meter');
		expect(controls.panelActions.zoom).toBe(true);
		expect(controls.toolbar.autoRefresh).toBe(false);
		expect(controls.toolbar.timeRange).toBe(true);
	});

	it('keeps the UTC billing notice above the dashboard', () => {
		render(<BreakDown />);

		expect(screen.getByTestId('cost-meter-utc-notice')).toHaveTextContent(
			'Billing is calculated in UTC',
		);
	});

	it('keeps the UTC billing notice hidden once it was dismissed', () => {
		localStorage.setItem(UTC_NOTICE_KEY, 'true');

		render(<BreakDown />);

		expect(screen.queryByTestId('cost-meter-utc-notice')).not.toBeInTheDocument();
	});

	it('remembers closing the UTC billing notice', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<BreakDown />);

		await user.click(screen.getByTestId('cost-meter-utc-notice-close'));

		expect(localStorage.getItem(UTC_NOTICE_KEY)).toBe('true');
		expect(screen.queryByTestId('cost-meter-utc-notice')).not.toBeInTheDocument();
	});

	it('closes the short-range warning', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<BreakDown />);

		expect(
			screen.getByTestId('cost-meter-short-range-warning'),
		).toHaveTextContent('aggregated over 1 hour period');

		await user.click(screen.getByTestId('cost-meter-short-range-warning-close'));

		expect(
			screen.queryByTestId('cost-meter-short-range-warning'),
		).not.toBeInTheDocument();
	});

	it('places every panel exactly once, in its section', () => {
		const placed = COST_METER_DASHBOARD.spec.layouts.flatMap((layout) =>
			(layout.spec.items ?? []).map((item) =>
				item.content?.$ref?.replace('#/spec/panels/', ''),
			),
		);

		const panelIds = Object.keys(COST_METER_DASHBOARD.spec.panels);
		expect(placed).toHaveLength(panelIds.length);
		expect(new Set(placed)).toStrictEqual(new Set(panelIds));
		expect(
			COST_METER_DASHBOARD.spec.layouts.map(
				(layout) => layout.spec.display?.title,
			),
		).toStrictEqual(['Total', 'Logs', 'Traces', 'Metrics']);
	});
});
