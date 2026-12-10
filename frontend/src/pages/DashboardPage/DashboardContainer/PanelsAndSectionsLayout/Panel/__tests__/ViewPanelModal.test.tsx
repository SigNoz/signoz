import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import {
	KnownAssistantSurfaceDTO,
	type SeriesPointSelectionDTO,
} from '@signozhq/noz-client';
import { DashboardCursorSync } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import type { PanelPin } from 'pages/DashboardPage/DashboardContainer/Panels/types/rendererProps';
import { act } from 'tests/test-utils';

import { getPanelDefinition } from 'pages/DashboardPage/DashboardContainer/Panels/registry';

import ViewPanelModal from '../ViewPanelModal/ViewPanelModal';
import {
	assistantPage,
	makePanel,
	mockOnPanelClick,
	mockPreviewPaneRender,
} from './viewPanelModalTestUtils';

jest.mock(
	'pages/DashboardPage/DashboardContainer/PanelEditor/PreviewPane/PreviewPane',
	() => jest.requireActual('./viewPanelModalTestUtils').MockPreviewPane,
);
jest.mock('pages/DashboardPage/DashboardContainer/Panels/registry', () =>
	jest.requireActual('./viewPanelModalTestUtils').registryModuleMock(),
);
jest.mock(
	'hooks/queryBuilder/useGetCompositeQueryParam',
	() =>
		jest.requireActual('./viewPanelModalTestUtils').compositeQueryParamModuleMock,
);
jest.mock(
	'hooks/useUrlQuery',
	() => jest.requireActual('./viewPanelModalTestUtils').urlQueryModuleMock,
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/PanelEditor/hooks/usePanelKindChange',
	() =>
		jest.requireActual('./viewPanelModalTestUtils').panelKindChangeModuleMock,
);
jest.mock(
	'../ViewPanelModal/useViewPanelMode',
	() => jest.requireActual('./viewPanelModalTestUtils').viewPanelModeModuleMock,
);
jest.mock(
	'../hooks/useDrilldown',
	() => jest.requireActual('./viewPanelModalTestUtils').drilldownModuleMock,
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/PanelEditor/PanelEditorQueryBuilder/PanelEditorQueryBuilder',
	() =>
		jest.requireActual('./viewPanelModalTestUtils').MockPanelEditorQueryBuilder,
);
jest.mock(
	'../hooks/usePanelInteractions',
	() =>
		jest.requireActual('./viewPanelModalTestUtils').panelInteractionsModuleMock,
);
jest.mock(
	'../ViewPanelModal/ViewPanelModalHeader',
	() => jest.requireActual('./viewPanelModalTestUtils').MockViewPanelModalHeader,
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/hooks/useDashboardFetchRequired',
	() =>
		jest.requireActual('./viewPanelModalTestUtils')
			.dashboardFetchRequiredModuleMock,
);
jest.mock(
	'../ViewPanelModal/useViewPanelTimeWindow',
	() => jest.requireActual('./viewPanelModalTestUtils').timeWindowModuleMock,
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/hooks/useOpenPanelEditor',
	() =>
		jest.requireActual('./viewPanelModalTestUtils').openPanelEditorModuleMock,
);

const renderWithProvider = (ui: ReactElement): ReturnType<typeof render> =>
	render(ui);

describe('ViewPanelModal', () => {
	it('renders nothing until opened', () => {
		renderWithProvider(
			<ViewPanelModal
				panel={makePanel('signoz/TimeSeriesPanel')}
				panelId="p1"
				open={false}
				onClose={jest.fn()}
			/>,
		);
		expect(
			screen.queryByTestId('view-panel-modal-content'),
		).not.toBeInTheDocument();
	});

	it('renders the header, query builder, and preview when open', () => {
		renderWithProvider(
			<ViewPanelModal
				panel={makePanel('signoz/TimeSeriesPanel', 'CPU usage')}
				panelId="p1"
				open
				onClose={jest.fn()}
			/>,
		);
		expect(screen.getByTestId('view-panel-modal-content')).toBeInTheDocument();
		expect(screen.getByTestId('view-panel-header')).toBeInTheDocument();
		expect(
			screen.getByTestId('panel-editor-v2-query-builder'),
		).toBeInTheDocument();
		expect(screen.getByTestId('preview-pane')).toBeInTheDocument();
	});

	it('invokes onClose when the modal is dismissed', () => {
		const onClose = jest.fn();
		renderWithProvider(
			<ViewPanelModal
				panel={makePanel('signoz/TimeSeriesPanel')}
				panelId="p1"
				open
				onClose={onClose}
			/>,
		);
		// fireEvent: user-event's pointer walk races Radix's layer bookkeeping in
		// jsdom, transiently dropping the dialog's pointer-events and failing the
		// interaction check. The assertion is only that Close wires to onClose.
		fireEvent.click(screen.getByLabelText('Close'));
		expect(onClose).toHaveBeenCalled();
	});

	it('mounts the static body — editor pane, no query builder slot — for a static kind', () => {
		mockPreviewPaneRender.mockClear();
		const actual = jest.requireActual(
			'pages/DashboardPage/DashboardContainer/Panels/registry',
		);
		const staticDefinition = {
			kind: 'signoz/TimeSeriesPanel',
			displayName: 'Static',
			sections: [],
			actions: {},
			mode: 'static',
			Renderer: (): null => null,
			EditorPane: (): JSX.Element => <div data-testid="static-editor-pane" />,
		};
		(getPanelDefinition as jest.Mock).mockImplementation((kind: string) =>
			kind === 'signoz/TimeSeriesPanel'
				? staticDefinition
				: actual.getPanelDefinition(kind),
		);

		renderWithProvider(
			<ViewPanelModal
				panel={makePanel('signoz/TimeSeriesPanel')}
				panelId="p1"
				open
				onClose={jest.fn()}
			/>,
		);

		expect(screen.getByTestId('view-panel-header')).toBeInTheDocument();
		expect(screen.getByTestId('static-editor-pane')).toBeInTheDocument();
		expect(
			screen.queryByTestId('panel-editor-v2-query-builder'),
		).not.toBeInTheDocument();
		// One PreviewPane serves both arms; the static body asks it for the static one.
		expect(mockPreviewPaneRender).toHaveBeenLastCalledWith(
			expect.objectContaining({ mode: 'static' }),
		);
		// A text panel has no query or signal, so the assistant gets the panel alone.
		expect(assistantPage()?.activePaths).toStrictEqual([
			{
				focused: true,
				nodes: [
					{
						target: {
							kind: 'dashboard_panel',
							resourceId: 'p1',
							resourceName: 'My panel',
						},
					},
				],
			},
		]);

		(getPanelDefinition as jest.Mock).mockImplementation(
			actual.getPanelDefinition,
		);
	});

	// Charts share one global cursor-sync key and uPlot replays drag across the
	// group; the modal must opt out so a drag here can't move the dashboard's time.
	it('opts the chart out of the dashboard cursor-sync group', () => {
		mockPreviewPaneRender.mockClear();
		renderWithProvider(
			<ViewPanelModal
				panel={makePanel('signoz/TimeSeriesPanel')}
				panelId="p1"
				open
				onClose={jest.fn()}
			/>,
		);
		const props = mockPreviewPaneRender.mock.calls.at(-1)?.[0] as {
			dashboardPreference?: { syncMode?: unknown };
		};
		expect(props.dashboardPreference?.syncMode).toBe(DashboardCursorSync.None);
	});

	// Parity with the grid: the View modal arms the same drill-down click on the preview.
	it('arms drill-down on the preview', () => {
		mockPreviewPaneRender.mockClear();
		renderWithProvider(
			<ViewPanelModal
				panel={makePanel('signoz/TimeSeriesPanel')}
				panelId="p1"
				open
				onClose={jest.fn()}
			/>,
		);
		const props = mockPreviewPaneRender.mock.calls.at(-1)?.[0] as {
			onClick?: unknown;
			enableDrillDown?: boolean;
		};
		expect(props.enableDrillDown).toBe(true);
		expect(props.onClick).toBe(mockOnPanelClick);
	});

	it('adds the open panel to the assistant page while open, and drops it on close', () => {
		const panel = makePanel('signoz/TimeSeriesPanel', 'CPU usage');
		const { rerender } = renderWithProvider(
			<ViewPanelModal panel={panel} panelId="p1" open onClose={jest.fn()} />,
		);

		expect(assistantPage()?.activePaths?.[0].nodes[0].target).toStrictEqual({
			kind: 'dashboard_panel',
			resourceId: 'p1',
			resourceName: 'CPU usage',
		});

		rerender(
			<ViewPanelModal
				panel={panel}
				panelId="p1"
				open={false}
				onClose={jest.fn()}
			/>,
		);

		expect(assistantPage()).toStrictEqual({
			surface: KnownAssistantSurfaceDTO.dashboarddetail,
		});
	});

	it('sends the point pinned in the preview on the open panel, and drops it on unpin', () => {
		const point: SeriesPointSelectionDTO = {
			kind: 'series_point',
			atMs: 1795948200000,
			value: 412.5,
		};
		mockPreviewPaneRender.mockClear();
		renderWithProvider(
			<ViewPanelModal
				panel={makePanel('signoz/TimeSeriesPanel')}
				panelId="p1"
				open
				onClose={jest.fn()}
			/>,
		);
		const previewProps = mockPreviewPaneRender.mock.calls.at(-1)?.[0] as
			| { onPinChange?: (pin: PanelPin | null) => void }
			| undefined;
		const onPinChange = previewProps?.onPinChange;
		const selections = (): unknown =>
			assistantPage()?.activePaths?.[0]?.nodes[0]?.state?.dataViews?.[0]
				?.selections;

		act(() => onPinChange?.({ point }));
		expect(selections()).toStrictEqual([point]);

		act(() => onPinChange?.(null));
		expect(selections()).toBeUndefined();
	});
});
