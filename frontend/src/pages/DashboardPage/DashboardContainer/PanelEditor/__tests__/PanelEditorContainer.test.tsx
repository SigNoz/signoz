import { render } from '@testing-library/react';
import { act, screen, userEvent, waitFor } from 'tests/test-utils';
import { toast } from '@signozhq/ui/toast';
import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import type { DashboardtypesPanelDTO } from 'api/generated/services/sigNoz.schemas';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { getSupportedSignals } from 'pages/DashboardPage/DashboardContainer/Panels/capabilities';
import { getPanelDefinition } from 'pages/DashboardPage/DashboardContainer/Panels/registry';

import {
	axesOf,
	secondaryAxisOf,
} from '../../Panels/utils/axes/__tests__/fixtures';
import { updatePluginSlice } from '../../Panels/utils/pluginSlice';
import PanelEditorContainer from '../index';

// The editor reads its edit context from the loaded dashboard subtree, which
// these composition cases don't stand up; the derivation has its own suite.
const mockEditContext = {
	isEditable: true,
	editChecks: [],
	areOtherPermissionsLoading: false,
	deleteChecks: [],
	isLocked: false,
	canEditDashboard: true,
	canDeleteDashboard: true,
	editDisabledTooltip: '',
	deleteDisabledTooltip: '',
};
jest.mock(
	'pages/DashboardPage/DashboardContainer/hooks/useDashboardEditContext',
	() => ({
		useDashboardEditContext: (): typeof mockEditContext => mockEditContext,
	}),
);
import { useScrollIntoViewStore } from '../../store/useScrollIntoViewStore';

/**
 * Characterization test for the editor's composition: which derived values and
 * options it forwards to the draft/query/query-sync/type-switch hooks and to its
 * children. The leaf hooks are mocked as arg-capturing spies so this pins the
 * wiring; it stays valid (and guards behavior) after that wiring is pulled into a
 * shared edit-session hook, since the mocks intercept the leaf hooks either way.
 */

const mockSetSpec = jest.fn();
const mockRefetch = jest.fn();
const mockCancelQuery = jest.fn();
const mockBuildSaveSpec = jest.fn((spec: unknown) => spec);
const mockOnChangePanelKind = jest.fn();
const mockSave = jest.fn().mockResolvedValue('panel-1');

const mockUseDraft = jest.fn();
jest.mock('../hooks/usePanelEditorDraft', () => ({
	usePanelEditorDraft: (panel: unknown): unknown => mockUseDraft(panel),
}));

const mockUseQuery = jest.fn();
jest.mock('../../hooks/usePanelQuery', () => ({
	usePanelQuery: (args: unknown): unknown => mockUseQuery(args),
}));

const mockUseQuerySync = jest.fn();
jest.mock('../hooks/usePanelEditorQuerySync', () => ({
	usePanelEditorQuerySync: (args: unknown): unknown => mockUseQuerySync(args),
}));

const mockUseTypeSwitch = jest.fn();
jest.mock('../hooks/usePanelKindChange', () => ({
	usePanelKindChange: (args: unknown): unknown => mockUseTypeSwitch(args),
}));

jest.mock('../hooks/usePanelEditorSave', () => ({
	usePanelEditorSave: (): unknown => ({ save: mockSave, isSaving: false }),
}));

jest.mock('../hooks/useSwitchColumnsOnSignalChange', () => ({
	useSwitchColumnsOnSignalChange: jest.fn(),
}));
const mockOnSwitchToView = jest.fn();
jest.mock('../hooks/useSwitchToViewMode', () => ({
	useSwitchToViewMode: (): (() => void) => mockOnSwitchToView,
}));
jest.mock('../hooks/useSeedNewListColumns', () => ({
	useSeedNewListColumns: jest.fn(),
}));
jest.mock('../hooks/useLegendSeries', () => ({
	useLegendSeries: (): [] => [],
}));
jest.mock('../hooks/useTableColumns', () => ({
	useTableColumns: (): [] => [],
}));
jest.mock('../hooks/useSeedMetricUnit', () => ({
	useSeedMetricUnit: (): unknown => ({
		metricUnit: undefined,
		isLoading: false,
	}),
}));
jest.mock('hooks/queryBuilder/useQueryBuilder', () => ({
	useQueryBuilder: (): unknown => ({ currentQuery: { queryType: 'builder' } }),
}));
jest.mock(
	'../../PanelsAndSectionsLayout/Panel/hooks/usePanelInteractions',
	() => ({
		usePanelInteractions: (): unknown => ({
			onDragSelect: jest.fn(),
			dashboardPreference: {},
		}),
	}),
);

jest.mock('@signozhq/ui/resizable', () => ({
	__esModule: true,
	Resizable: ({
		items,
	}: {
		items: Array<{ value: string; children: React.ReactNode }>;
	}): JSX.Element => (
		<div>
			{items.map(({ value, children }) => (
				<div key={value}>{children}</div>
			))}
		</div>
	),
}));
jest.mock('@signozhq/ui/toast', () => ({
	toast: { success: jest.fn(), danger: jest.fn() },
}));
const mockShowErrorModal = jest.fn();
jest.mock('providers/ErrorModalProvider', () => ({
	useErrorModal: (): { showErrorModal: jest.Mock } => ({
		showErrorModal: mockShowErrorModal,
	}),
}));

// Children mocked to capture props (and expose a Save trigger / footer slot).
const mockHeaderProps = jest.fn();
jest.mock('../Header/Header', () => ({
	__esModule: true,
	default: (props: { onSave: () => void; onClose: () => void }): JSX.Element => {
		mockHeaderProps(props);
		return (
			<>
				<button type="button" data-testid="editor-save" onClick={props.onSave}>
					save
				</button>
				<button type="button" data-testid="editor-close" onClick={props.onClose}>
					close
				</button>
			</>
		);
	},
}));
const mockPreviewProps = jest.fn();
jest.mock('../PreviewPane/PreviewPane', () => ({
	__esModule: true,
	default: (props: unknown): JSX.Element => {
		mockPreviewProps(props);
		return <div data-testid="preview" />;
	},
}));
const mockQbProps = jest.fn();
jest.mock('../PanelEditorQueryBuilder/PanelEditorQueryBuilder', () => ({
	__esModule: true,
	default: (props: { footer?: React.ReactNode }): JSX.Element => {
		mockQbProps(props);
		return <div data-testid="qb">{props.footer}</div>;
	},
}));
const mockConfigProps = jest.fn();
jest.mock('../ConfigPane/ConfigPane', () => ({
	__esModule: true,
	default: (props: unknown): JSX.Element => {
		mockConfigProps(props);
		return <div data-testid="config" />;
	},
}));
jest.mock('../ListColumnsEditor/ListColumnsEditor', () => ({
	__esModule: true,
	default: (): JSX.Element => <div data-testid="list-columns" />,
}));

function makePanel(
	kind: string,
	queries: unknown[] = [],
): DashboardtypesPanelDTO {
	return {
		kind: 'Panel',
		spec: {
			display: { name: 'CPU' },
			plugin: { kind, spec: {} },
			queries,
		},
	} as unknown as DashboardtypesPanelDTO;
}

const baseProps = {
	dashboardId: 'dash-1',
	panelId: 'panel-1',
	onClose: jest.fn(),
	onSaved: jest.fn(),
};

function setup(
	panel: DashboardtypesPanelDTO,
	overrides?: Partial<React.ComponentProps<typeof PanelEditorContainer>>,
	draftOverrides?: { isSpecDirty?: boolean; draft?: DashboardtypesPanelDTO },
): void {
	// The live draft can diverge from the seed `panel`; default to the seed.
	const draftPanel = draftOverrides?.draft ?? panel;
	mockUseDraft.mockReturnValue({
		draft: draftPanel,
		spec: draftPanel.spec,
		setSpec: mockSetSpec,
		isSpecDirty: draftOverrides?.isSpecDirty ?? false,
	});
	mockUseQuery.mockReturnValue({
		data: { response: undefined },
		isFetching: false,
		error: null,
		cancelQuery: mockCancelQuery,
		refetch: mockRefetch,
		pagination: undefined,
	});
	mockUseQuerySync.mockReturnValue({
		runQuery: jest.fn(),
		isQueryDirty: false,
		buildSaveSpec: mockBuildSaveSpec,
	});
	mockUseTypeSwitch.mockReturnValue({
		onChangePanelKind: mockOnChangePanelKind,
	});
	render(<PanelEditorContainer {...baseProps} panel={panel} {...overrides} />);
}

describe('PanelEditorContainer composition', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		useScrollIntoViewStore.setState({ scrollTargetId: null });
	});

	it('renders the editor shell with preview, query builder, and config pane', () => {
		const panel = makePanel('signoz/TimeSeriesPanel');
		setup(panel);

		expect(screen.getByTestId('panel-editor-v2')).toBeInTheDocument();
		expect(screen.getByTestId('preview')).toBeInTheDocument();
		expect(screen.getByTestId('qb')).toBeInTheDocument();
		expect(screen.getByTestId('config')).toBeInTheDocument();

		expect(mockPreviewProps).toHaveBeenCalledWith(
			expect.objectContaining({
				panel,
				panelDefinition: getPanelDefinition('signoz/TimeSeriesPanel'),
			}),
		);
		expect(mockQbProps).toHaveBeenCalledWith(
			expect.objectContaining({
				panelDefinition: expect.objectContaining({
					kind: 'signoz/TimeSeriesPanel',
					mode: 'query',
				}),
			}),
		);
		expect(mockConfigProps).toHaveBeenCalledWith(
			expect.objectContaining({
				panel,
				spec: panel.spec,
				onChangePanelKind: mockOnChangePanelKind,
			}),
		);
	});

	it('blocks the header Save while the config pane says so', () => {
		setup(makePanel('signoz/TimeSeriesPanel'));

		act(() => {
			mockConfigProps.mock.lastCall?.[0].onSaveBlockedChange('Not yet');
		});

		expect(mockHeaderProps).toHaveBeenLastCalledWith(
			expect.objectContaining({ saveBlockedReason: 'Not yet' }),
		);
	});

	it('forwards the derived panel type + query-sync options to the leaf hooks', () => {
		const panel = makePanel('signoz/TimeSeriesPanel');
		setup(panel);

		expect(mockUseQuery).toHaveBeenCalledWith(
			expect.objectContaining({ panel, panelId: 'panel-1', enabled: true }),
		);
		expect(mockUseQuerySync).toHaveBeenCalledWith(
			expect.objectContaining({
				panelType: PANEL_TYPES.TIME_SERIES,
				setSpec: mockSetSpec,
				refetch: mockRefetch,
				alwaysSerializeQuery: false,
				signal: getSupportedSignals('signoz/TimeSeriesPanel')[0],
			}),
		);
		expect(mockUseTypeSwitch).toHaveBeenCalledWith(
			expect.objectContaining({
				panelType: PANEL_TYPES.TIME_SERIES,
				spec: panel.spec,
				setSpec: mockSetSpec,
			}),
		);
	});

	it('keeps a query-less new panel clean but still serializes its seed query', () => {
		setup(makePanel('signoz/TimeSeriesPanel'), { isNew: true });

		expect(mockUseQuerySync).toHaveBeenCalledWith(
			expect.objectContaining({ alwaysSerializeQuery: true }),
		);
		// No query and no edits yet → not dirty, so closing won't prompt to discard.
		expect(mockHeaderProps).toHaveBeenCalledWith(
			expect.objectContaining({ isDirty: false }),
		);
	});

	it('keeps a query-less new panel clean after the staged-query sync seeds its draft (regression)', () => {
		// Staged-query sync populated the draft with the seed; dirty must read the seed
		// `panel` (query-less), not the draft, else an untouched new panel reads dirty.
		const committedDraft = makePanel('signoz/TimeSeriesPanel', [
			{ spec: { plugin: { kind: 'signoz/CompositeQuery', spec: {} } } },
		]);
		setup(
			makePanel('signoz/TimeSeriesPanel'),
			{ isNew: true },
			{ draft: committedDraft },
		);

		expect(mockHeaderProps).toHaveBeenCalledWith(
			expect.objectContaining({ isDirty: false }),
		);
	});

	it('marks a new panel that already has a query dirty (e.g. list auto-runs one)', () => {
		const seededQuery = {
			spec: { plugin: { kind: 'signoz/BuilderQuery', spec: { signal: 'logs' } } },
		};
		setup(makePanel('signoz/ListPanel', [seededQuery]), { isNew: true });

		expect(mockHeaderProps).toHaveBeenCalledWith(
			expect.objectContaining({ isDirty: true }),
		);
	});

	it('marks a new panel dirty once the user edits its spec', () => {
		setup(
			makePanel('signoz/TimeSeriesPanel'),
			{ isNew: true },
			{
				isSpecDirty: true,
			},
		);

		expect(mockHeaderProps).toHaveBeenCalledWith(
			expect.objectContaining({ isDirty: true }),
		);
	});

	it('bakes the live query into the spec on save, then notifies', async () => {
		const panel = makePanel('signoz/TimeSeriesPanel');
		setup(panel, { onSaved: baseProps.onSaved });

		await userEvent.click(screen.getByTestId('editor-save'));

		await waitFor(() => expect(baseProps.onSaved).toHaveBeenCalled());

		expect(mockBuildSaveSpec).toHaveBeenCalledWith(panel.spec);
		expect(mockSave).toHaveBeenCalledWith(panel.spec);
	});

	it('says in the save toast which axes saving removed', async () => {
		const panel = makePanel('signoz/TimeSeriesPanel');
		const draft: DashboardtypesPanelDTO = {
			...panel,
			spec: updatePluginSlice(
				panel.spec,
				'axes',
				axesOf({ secondary: [secondaryAxisOf({ id: 'lat', label: 'Latency' })] }),
			),
		};
		mockBuildSaveSpec.mockReturnValueOnce(panel.spec);
		setup(panel, undefined, { draft });

		await userEvent.click(screen.getByTestId('editor-save'));

		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				'Panel saved',
				expect.objectContaining({
					description: 'Removed axis "Latency" because it has no series.',
					timeout: 10_000,
				}),
			),
		);
	});

	it('surfaces a save failure through the error modal', async () => {
		// The raw thrown value flows straight to the modal, which normalizes it to an
		// APIError itself (that normalization is covered by ErrorModalProvider's tests).
		const failure = {
			response: {
				status: 400,
				data: { error: { code: 'INVALID', message: 'Panel name already exists' } },
			},
		};
		mockSave.mockRejectedValueOnce(failure);
		setup(makePanel('signoz/TimeSeriesPanel'));

		await userEvent.click(screen.getByTestId('editor-save'));

		await waitFor(() => expect(mockShowErrorModal).toHaveBeenCalledWith(failure));
		expect(toast.danger).not.toHaveBeenCalled();
	});

	it('marks the saved panel to be scrolled into view on the dashboard', async () => {
		setup(makePanel('signoz/TimeSeriesPanel'));

		await userEvent.click(screen.getByTestId('editor-save'));

		await waitFor(() =>
			expect(useScrollIntoViewStore.getState().scrollTargetId).toBe('panel-1'),
		);
	});

	it('marks an existing panel to be revealed when the editor is closed', async () => {
		setup(makePanel('signoz/TimeSeriesPanel'));

		await userEvent.click(screen.getByTestId('editor-close'));

		expect(useScrollIntoViewStore.getState().scrollTargetId).toBe('panel-1');
	});

	it('does not mark a scroll target when a new, unsaved panel is closed', async () => {
		setup(makePanel('signoz/TimeSeriesPanel'), { isNew: true });

		await userEvent.click(screen.getByTestId('editor-close'));

		expect(useScrollIntoViewStore.getState().scrollTargetId).toBeNull();
	});

	it('offers Switch to View Mode for an existing panel', () => {
		setup(makePanel('signoz/TimeSeriesPanel'));

		expect(mockHeaderProps).toHaveBeenCalledWith(
			expect.objectContaining({
				showSwitchToView: true,
				onSwitchToView: expect.any(Function),
			}),
		);
	});

	it('hides Switch to View Mode for a new (unsaved) panel', () => {
		setup(makePanel('signoz/TimeSeriesPanel'), { isNew: true });

		expect(mockHeaderProps).toHaveBeenCalledWith(
			expect.objectContaining({ showSwitchToView: false }),
		);
	});

	it('renders the list-columns editor only for list panels', () => {
		setup(makePanel('signoz/ListPanel'));
		expect(screen.getByTestId('list-columns')).toBeInTheDocument();
	});

	it('omits the list-columns editor for non-list panels', () => {
		setup(makePanel('signoz/TimeSeriesPanel'));
		expect(screen.queryByTestId('list-columns')).not.toBeInTheDocument();
	});

	it('adds the panel being edited to the assistant page with the unsaved flag the header shows', () => {
		setup(makePanel('signoz/TimeSeriesPanel'), undefined, { isSpecDirty: true });

		expect(mockHeaderProps).toHaveBeenCalledWith(
			expect.objectContaining({ isDirty: true }),
		);
		expect(
			snapshotAssistantContext({
				surface: KnownAssistantSurfaceDTO.dashboardpaneleditor,
				activeViewPath: [],
			})?.activePaths?.[0].nodes[0],
		).toStrictEqual({
			target: {
				kind: 'dashboard_panel',
				resourceId: 'panel-1',
				resourceName: 'CPU',
			},
			state: {
				editor: { mode: 'edit', dirty: true },
				dataViews: [{ key: 'panel_preview', shape: 'timeseries', focused: true }],
			},
		});
	});
});
