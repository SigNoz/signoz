import {
	act,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';
import {
	type DashboardtypesPanelDTO,
	Querybuildertypesv5VariableTypeDTO,
} from 'api/generated/services/sigNoz.schemas';
import { rememberSubdivisions } from 'lib/visualization/charts/GeoMap/geo/subdivisionCache';
import type { PanelQueryData } from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import { useDashboardStore } from 'pages/DashboardPage/DashboardContainer/store/useDashboardStore';
import type { ReactElement } from 'react';
import type { Warning } from 'types/api';

import PanelHeader from '../PanelHeader/PanelHeader';

// Stub the actions menu (its gating logic is tested separately) so this asserts
// only whether the menu mounts, per the `hideActions` switch.
jest.mock(
	'../PanelActionsMenu/PanelActionsMenu',
	() =>
		function MockPanelActionsMenu(): ReactElement {
			return <div data-testid="panel-actions-menu" />;
		},
);

// The header reads its name/description/kind off the panel itself.
function makePanel(overrides?: {
	name?: string;
	description?: string;
}): DashboardtypesPanelDTO {
	return {
		kind: 'Panel',
		spec: {
			display: {
				name: overrides?.name ?? 'My panel',
				description: overrides?.description,
			},
			plugin: { kind: 'signoz/TimeSeriesPanel', spec: {} },
			queries: [],
		},
	} as unknown as DashboardtypesPanelDTO;
}

// Blank name so the editor-preview guard test relies on the warning alone.
function makePanelWithQueries(
	kind: string,
	enabled: number,
	disabled = 0,
): DashboardtypesPanelDTO {
	const envelope = (isDisabled: boolean): unknown => ({
		type: 'builder_query',
		spec: { disabled: isDisabled },
	});
	return {
		kind: 'Panel',
		spec: {
			display: { name: '' },
			plugin: { kind, spec: {} },
			queries: [
				{
					spec: {
						plugin: {
							kind: 'signoz/CompositeQuery',
							spec: {
								queries: [
									...Array.from({ length: enabled }, () => envelope(false)),
									...Array.from({ length: disabled }, () => envelope(true)),
								],
							},
						},
					},
				},
			],
		},
	} as unknown as DashboardtypesPanelDTO;
}

const baseProps = {
	mode: 'query' as const,
	panel: makePanel(),
	panelId: 'panel-1',
	data: {
		response: undefined,
		requestPayload: undefined,
		legendMap: {},
	} as PanelQueryData,
	isFetching: false,
};

const warning: Warning = {
	code: 'partial_data',
	message: 'Some series were dropped',
	url: '',
	warnings: [],
};

describe('PanelHeader title and description', () => {
	it('renders the panel name', () => {
		render(<PanelHeader {...baseProps} />);
		expect(screen.getByText('My panel')).toBeInTheDocument();
	});

	it('substitutes dashboard variables into the panel name', () => {
		useDashboardStore.setState({
			dashboardId: 'dash-1',
			resolvedVariables: {
				'dash-1': {
					service: {
						type: Querybuildertypesv5VariableTypeDTO.query,
						value: ['cart', 'api'],
					},
				},
			},
		});
		render(
			<PanelHeader
				{...baseProps}
				panel={makePanel({ name: 'Latency of $service ({{missing}})' })}
			/>,
		);
		expect(
			screen.getByText('Latency of cart, api ({{missing}})'),
		).toBeInTheDocument();
		useDashboardStore.setState({ dashboardId: '', resolvedVariables: {} });
	});

	it('shows the description info icon when a description is provided', () => {
		render(
			<PanelHeader
				{...baseProps}
				panel={makePanel({ description: 'What this panel measures' })}
			/>,
		);
		expect(screen.getByTestId('panel-header-info-icon')).toBeInTheDocument();
	});

	it('links a URL in the description', async () => {
		render(
			<PanelHeader
				{...baseProps}
				panel={makePanel({ description: 'CPU time. https://signoz.io/docs' })}
			/>,
		);
		await userEvent
			.setup(NO_DELAY_USER_EVENT)
			.hover(screen.getByTestId('panel-header-info-icon'));
		const [link] = await screen.findAllByRole('link', {
			name: 'https://signoz.io/docs',
		});
		expect(link).toHaveAttribute('href', 'https://signoz.io/docs');
		expect(link).toHaveAttribute('target', '_blank');
	});

	it('renders no description info icon when there is no description', () => {
		render(<PanelHeader {...baseProps} />);
		expect(
			screen.queryByTestId('panel-header-info-icon'),
		).not.toBeInTheDocument();
	});
});

describe('PanelHeader status indicators', () => {
	it('shows the error indicator whenever an error is present', () => {
		render(<PanelHeader {...baseProps} error={new Error('boom')} />);
		expect(screen.getByTestId('panel-status-error')).toBeInTheDocument();
	});

	it('shows the warning indicator whenever a warning is present', () => {
		render(<PanelHeader {...baseProps} warning={warning} />);
		expect(screen.getByTestId('panel-status-warning')).toBeInTheDocument();
	});

	it('renders no status indicators when there is no error or warning', () => {
		render(<PanelHeader {...baseProps} />);
		expect(screen.queryByTestId('panel-status-error')).not.toBeInTheDocument();
		expect(screen.queryByTestId('panel-status-warning')).not.toBeInTheDocument();
	});
});

describe('PanelHeader multi-query config warning (issue #9512)', () => {
	it('warns when a Number panel has more than one enabled query', () => {
		render(
			<PanelHeader
				{...baseProps}
				panel={makePanelWithQueries('signoz/NumberPanel', 2)}
			/>,
		);
		expect(screen.getByTestId('panel-status-config-warning')).toBeInTheDocument();
	});

	it('does not warn when only one query is enabled (others disabled)', () => {
		render(
			<PanelHeader
				{...baseProps}
				panel={makePanelWithQueries('signoz/NumberPanel', 1, 2)}
			/>,
		);
		expect(
			screen.queryByTestId('panel-status-config-warning'),
		).not.toBeInTheDocument();
	});

	it('does not warn for non-Number panels with multiple enabled queries', () => {
		render(
			<PanelHeader
				{...baseProps}
				panel={makePanelWithQueries('signoz/TimeSeriesPanel', 3)}
			/>,
		);
		expect(
			screen.queryByTestId('panel-status-config-warning'),
		).not.toBeInTheDocument();
	});

	it('shows the warning in the editor preview (hideActions, no title)', () => {
		render(
			<PanelHeader
				{...baseProps}
				panel={makePanelWithQueries('signoz/NumberPanel', 2)}
				hideActions
			/>,
		);
		expect(screen.getByTestId('panel-status-config-warning')).toBeInTheDocument();
	});
});

describe('PanelHeader search', () => {
	it('renders no search affordance when the panel is not searchable', () => {
		render(<PanelHeader {...baseProps} />);
		expect(
			screen.queryByTestId('panel-header-search-trigger'),
		).not.toBeInTheDocument();
	});

	it('expands the collapsed trigger into an input and reports changes', async () => {
		const user = userEvent.setup();
		const onSearchChange = jest.fn();
		render(
			<PanelHeader
				{...baseProps}
				searchable
				searchTerm=""
				onSearchChange={onSearchChange}
			/>,
		);

		await user.click(screen.getByTestId('panel-header-search-trigger'));

		// Input is controlled to a fixed `searchTerm`, so each keystroke reports a
		// single character — one is enough to confirm changes propagate.
		const input = screen.getByTestId('panel-header-search-input-field');
		await user.type(input, 'f');
		expect(onSearchChange).toHaveBeenCalledWith('f');
	});

	it('clears the term and collapses when the clear button is pressed', async () => {
		const user = userEvent.setup();
		const onSearchChange = jest.fn();
		render(
			<PanelHeader
				{...baseProps}
				searchable
				searchTerm="frontend"
				onSearchChange={onSearchChange}
			/>,
		);

		await user.click(screen.getByTestId('panel-header-search-trigger'));
		await user.click(screen.getByTestId('panel-header-search-clear'));

		expect(onSearchChange).toHaveBeenCalledWith('');
		expect(screen.getByTestId('panel-header-search-trigger')).toBeInTheDocument();
	});
});

describe('PanelHeader actions menu', () => {
	it('mounts the actions menu by default', () => {
		render(<PanelHeader {...baseProps} />);
		expect(screen.getByTestId('panel-actions-menu')).toBeInTheDocument();
	});

	it('hides the actions menu when hideActions is set (editor preview)', () => {
		render(<PanelHeader {...baseProps} hideActions />);
		expect(screen.queryByTestId('panel-actions-menu')).not.toBeInTheDocument();
	});
});

describe('PanelHeader static mode', () => {
	it('renders the title and actions menu with no query-status chrome', () => {
		render(<PanelHeader mode="static" panelId="panel-1" panel={makePanel()} />);
		expect(screen.getByText('My panel')).toBeInTheDocument();
		expect(screen.getByTestId('panel-actions-menu')).toBeInTheDocument();
		expect(screen.queryByTestId('panel-refetching')).not.toBeInTheDocument();
		expect(screen.queryByTestId('panel-status-error')).not.toBeInTheDocument();
		expect(
			screen.queryByTestId('panel-header-search-trigger'),
		).not.toBeInTheDocument();
		expect(screen.queryByTestId('panel-time-preference')).not.toBeInTheDocument();
	});
});

describe('PanelHeader time-preference pill', () => {
	it('shows the pill with the short label when the panel overrides the dashboard time', () => {
		render(
			<PanelHeader
				{...baseProps}
				timeLabel={{ short: '6h', full: 'Last 6 hr' }}
			/>,
		);
		expect(screen.getByTestId('panel-time-preference')).toHaveTextContent('6h');
	});

	it('renders no pill when the panel follows the dashboard time', () => {
		render(<PanelHeader {...baseProps} timeLabel={null} />);
		expect(screen.queryByTestId('panel-time-preference')).not.toBeInTheDocument();
	});
});

describe('PanelHeader data warning', () => {
	it('recomputes a geo map warning once its states load', () => {
		const panel = {
			kind: 'Panel',
			spec: {
				display: { name: 'Map' },
				plugin: {
					kind: 'signoz/GeoMapPanel',
					spec: { map: { view: 'country', viewCountry: 'CA' } },
				},
				queries: [],
			},
		} as unknown as DashboardtypesPanelDTO;
		const data = {
			response: {
				status: 'success',
				data: {
					type: 'scalar',
					data: {
						results: [
							{
								queryName: 'A',
								columns: [
									{ name: 'geo.country.iso_code', queryName: '', columnType: 'group' },
									{ name: 'geo.region.iso_code', queryName: '', columnType: 'group' },
									{
										name: '__result_0',
										queryName: 'A',
										columnType: 'aggregation',
										aggregationIndex: 0,
									},
								],
								data: [
									['CA', 'ON', 10],
									['FR', '75', 3],
								],
							},
						],
					},
				},
			},
			requestPayload: undefined,
			legendMap: {},
		} as unknown as PanelQueryData;

		render(<PanelHeader {...baseProps} panel={panel} data={data} hideActions />);
		expect(
			screen.queryByTestId('panel-status-data-warning'),
		).not.toBeInTheDocument();

		act(() =>
			rememberSubdivisions({
				country: 'CA',
				shapes: [],
				codes: new Set(['CA-ON']),
				aliases: {},
				names: {},
			}),
		);

		expect(screen.getByTestId('panel-status-data-warning')).toBeInTheDocument();
	});
});
