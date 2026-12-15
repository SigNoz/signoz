import type { ReactElement } from 'react';
import {
	KnownAssistantSurfaceDTO,
	type PageContextDTO,
} from '@signozhq/noz-client';
import type { DashboardtypesPanelDTO } from 'api/generated/services/sigNoz.schemas';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import type { UseDashboardFetchRequiredResult } from 'pages/DashboardPage/DashboardContainer/hooks/useDashboardFetchRequired';

import { dashboardFetch } from './dashboardFetchFixture';

// The preview reuses the edit page's PreviewPane (chart + header + heavy render
// path); stub it (capturing props) so this suite asserts the modal shell + what it
// threads down, not the preview internals (PreviewPane/PanelHeader own those).
export const mockPreviewPaneRender = jest.fn();
export function MockPreviewPane(props: Record<string, unknown>): ReactElement {
	mockPreviewPaneRender(props);
	return <div data-testid="preview-pane" />;
}

// Isolate from the draft/query-builder plumbing (its own suite covers it).
// Real registry by default; the static-fork test overrides one kind.
export function registryModuleMock(): unknown {
	const actual = jest.requireActual(
		'pages/DashboardPage/DashboardContainer/Panels/registry',
	);
	return { ...actual, getPanelDefinition: jest.fn(actual.getPanelDefinition) };
}

// The shell reads the URL seed + kind switch itself; stub its collaborators so
// the suite needs no router and keeps asserting through the mocked mode hook.
export const compositeQueryParamModuleMock = {
	useGetCompositeQueryParam: (): null => null,
};
export const urlQueryModuleMock = {
	__esModule: true,
	default: (): URLSearchParams => new URLSearchParams(),
};
export const panelKindChangeModuleMock = {
	usePanelKindChange: (): unknown => ({
		onChangePanelKind: jest.fn(),
	}),
};

export const viewPanelModeModuleMock = {
	useViewPanelMode: (args: {
		panel: { spec: { plugin: { kind: string } } };
	}): unknown => {
		const { kind } = args.panel.spec.plugin;
		return {
			draft: args.panel,
			panelDefinition: {
				kind,
				mode: 'query',
				actions: { search: kind === 'signoz/ListPanel' },
				Renderer: (): null => null,
				// Same testid as the real pane: the suite asserts the modal fills its
				// query-builder slot from the definition.
				EditorPane: (): JSX.Element => (
					<div data-testid="panel-editor-v2-query-builder" />
				),
			},
			query: {
				data: { response: undefined, requestPayload: undefined, legendMap: {} },
				isLoading: false,
				isFetching: false,
				error: null,
				refetch: jest.fn(),
				cancelQuery: jest.fn(),
				pagination: undefined,
			},
			runQuery: jest.fn(),
			onChangePanelKind: jest.fn(),
			resetQuery: jest.fn(),
			signal: 'logs',
			buildSaveSpec: (spec: unknown): unknown => spec,
			applyDrilldownQuery: jest.fn(),
		};
	},
};

// Drill-down orchestration (popover, submenus, View-in-X) has its own suite
// (useDrilldown.test.tsx) and pulls in router/redux/react-query; stub it so this
// suite only asserts that the modal arms the preview and renders the menu host.
export const mockOnPanelClick = jest.fn();
export const drilldownModuleMock = {
	useDrilldown: (): unknown => ({
		enableDrillDown: true,
		onPanelClick: mockOnPanelClick,
		contextMenuProps: {
			coordinates: null,
			popoverPosition: null,
			items: null,
			onClose: jest.fn(),
		},
	}),
};

// The View modal reuses the edit page's query builder, which reads the global
// QueryBuilder context and pulls in the ClickHouse/PromQL editors; stub it here.
export function MockPanelEditorQueryBuilder(): ReactElement {
	return <div data-testid="panel-editor-v2-query-builder" />;
}

export const panelInteractionsModuleMock = {
	usePanelInteractions: (): unknown => ({
		onDragSelect: jest.fn(),
		dashboardPreference: { syncMode: 0 },
	}),
};

// The header mounts DateTimeSelectionV2 (redux + router + heavy deps); stub it so
// this suite asserts the modal body, not the toolbar internals.
export function MockViewPanelModalHeader(): ReactElement {
	return <div data-testid="view-panel-header" />;
}

export const dashboardFetchRequiredModuleMock = {
	useDashboardFetchRequired: (): UseDashboardFetchRequiredResult =>
		dashboardFetch(),
};

export const timeWindowModuleMock = {
	useViewPanelTimeWindow: (): unknown => ({
		timeOverride: { startMs: 0, endMs: 0 },
		selectedInterval: '5m',
		onTimeChange: jest.fn(),
		refreshWindow: jest.fn(),
		onDragSelect: jest.fn(),
		extendWindow: { canExtend: false, actionLabel: null, extend: jest.fn() },
	}),
};

export const mockOpenEditor = jest.fn();
export const openPanelEditorModuleMock = {
	useOpenPanelEditor: (): jest.Mock => mockOpenEditor,
};

export function makePanel(
	kind: string,
	name = 'My panel',
): DashboardtypesPanelDTO {
	return {
		kind: 'Panel',
		spec: {
			display: { name },
			plugin: { kind, spec: {} },
			queries: [],
		},
	} as unknown as DashboardtypesPanelDTO;
}

export function assistantPage(): PageContextDTO | null {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.dashboarddetail,
		activeViewPath: [],
	});
}
