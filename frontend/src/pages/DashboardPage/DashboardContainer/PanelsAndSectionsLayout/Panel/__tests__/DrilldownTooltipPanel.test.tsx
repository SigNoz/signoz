import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import type { DrilldownContext } from 'pages/DashboardPage/DashboardContainer/Panels/types/drilldown';

import DrilldownTooltipPanel from '../DrilldownMenu/DrilldownTooltipPanel';
import {
	type DrilldownActions,
	DrilldownView,
} from '../hooks/useDrilldownActions';
import type { TooltipDrilldownEngine } from '../hooks/useTooltipDrilldown';

jest.mock('../DrilldownMenu/DrilldownBreakoutMenu', () => ({
	__esModule: true,
	default: ({ onBack }: { onBack: () => void }): JSX.Element => (
		<button type="button" data-testid="breakout-stack" onClick={onBack}>
			back
		</button>
	),
}));
jest.mock('../DrilldownMenu/DrilldownDashboardVariablesMenu', () => ({
	__esModule: true,
	default: (): JSX.Element => <div data-testid="variables-stack" />,
}));

const context: DrilldownContext = {
	queryName: 'A',
	signal: TelemetrytypesSignalDTO.metrics,
	filters: [],
	label: 'frontend',
	seriesColor: '#0f0',
};

function actionsFor(
	overrides: Partial<DrilldownActions> = {},
): DrilldownActions {
	return {
		isEnabled: true,
		context,
		title: 'frontend',
		view: DrilldownView.Main,
		setView: jest.fn(),
		viewLogs: jest.fn(),
		viewTraces: jest.fn(),
		isResolving: false,
		breakout: { queryData: { queryName: 'A' } as never, onBreakout: jest.fn() },
		variables: [],
		filter: { isGroupColumnClick: false, onFilter: jest.fn() },
		links: [{ id: 'rb', label: 'Runbook', url: 'https://rb', targetBlank: true }],
		openLink: jest.fn(),
		v1Query: {} as never,
		...overrides,
	};
}

function renderPanel(
	actions: DrilldownActions,
	args: { seriesIndex?: number | null; context?: DrilldownContext | null } = {},
): TooltipDrilldownEngine {
	const engine: TooltipDrilldownEngine = {
		actions,
		setContext: jest.fn(),
		registerDismiss: jest.fn(),
	};
	render(
		<DrilldownTooltipPanel
			{...engine}
			seriesIndex={args.seriesIndex ?? 2}
			seriesLabel="frontend"
			seriesColor="#0f0"
			xValue={100}
			context={args.context === undefined ? context : args.context}
			dismiss={jest.fn()}
		/>,
	);
	return engine;
}

describe('DrilldownTooltipPanel', () => {
	it('tells the engine what the tooltip is about, and how to close it', () => {
		const value = renderPanel(actionsFor());

		expect(value.setContext).toHaveBeenCalledWith(context);
		expect(value.registerDismiss).toHaveBeenCalledWith(expect.any(Function));
	});

	it('lists the actions for the active series on the main stack', async () => {
		const actions = actionsFor();
		renderPanel(actions);

		expect(screen.getByTestId('drilldown-tooltip-title')).toHaveTextContent(
			'frontend',
		);
		await userEvent.click(screen.getByTestId('drilldown-view-logs'));
		await userEvent.click(screen.getByTestId('drilldown-view-traces'));
		await userEvent.click(screen.getByTestId('drilldown-breakout'));
		await userEvent.click(screen.getByTestId('drilldown-context-link'));

		expect(actions.viewLogs).toHaveBeenCalledTimes(1);
		expect(actions.viewTraces).toHaveBeenCalledTimes(1);
		expect(actions.setView).toHaveBeenCalledWith(DrilldownView.Breakout);
		expect(actions.openLink).toHaveBeenCalledWith(actions.links[0]);
	});

	it('offers dashboard variables only when the series has group-by fields', () => {
		renderPanel(
			actionsFor({ variables: [{ fieldName: 'service.name' } as never] }),
		);
		expect(
			screen.getByTestId('drilldown-dashboard-variables'),
		).toBeInTheDocument();
	});

	it('shows the stack the engine has in view', () => {
		renderPanel(actionsFor({ view: DrilldownView.Breakout }));
		expect(screen.getByTestId('breakout-stack')).toBeInTheDocument();
		expect(screen.queryByTestId('drilldown-view-logs')).not.toBeInTheDocument();
	});

	it('disables navigation while variables resolve', () => {
		renderPanel(actionsFor({ isResolving: true }));
		expect(screen.getByTestId('drilldown-view-logs')).toBeDisabled();
	});

	it('renders nothing without a context to act on', () => {
		renderPanel(actionsFor({ context: null }), { context: null });
		expect(
			screen.queryByTestId('drilldown-tooltip-panel'),
		).not.toBeInTheDocument();
	});
});
