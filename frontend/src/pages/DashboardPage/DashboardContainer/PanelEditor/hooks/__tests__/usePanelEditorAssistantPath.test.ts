import {
	KnownAssistantSurfaceDTO,
	KnownDataViewKeyDTO,
	type ContextNodeDTO,
} from '@signozhq/noz-client';
import {
	type DashboardtypesPanelDTO,
	DashboardtypesPanelKindDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesPanelKind,
	DashboardtypesTimePreferenceDTO,
} from 'api/generated/services/sigNoz.schemas';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { renderHook } from 'tests/test-utils';

import { usePanelEditorAssistantPath } from '../usePanelEditorAssistantPath';

function latencyPanel(
	timePreference?: DashboardtypesTimePreferenceDTO,
): DashboardtypesPanelDTO {
	return {
		kind: DashboardtypesPanelKindDTO.Panel,
		spec: {
			display: { name: 'P99 latency' },
			plugin: {
				kind: TimeSeriesPanelKind['signoz/TimeSeriesPanel'],
				spec: timePreference ? { visualization: { timePreference } } : {},
			},
			queries: [],
		},
	};
}

const PANEL = latencyPanel();
// Five minutes ending well before now, as a preview fetched earlier and not refreshed.
const PREVIEW_END_MS = 1795950000000;
const PREVIEW_START_MS = PREVIEW_END_MS - 5 * 60 * 1000;

const PREVIEW = { key: 'panel_preview', shape: 'timeseries', focused: true };

function editedPanel(): ContextNodeDTO | undefined {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.dashboardpaneleditor,
		activeViewPath: [],
	})?.activePaths?.[0].nodes[0];
}

describe('usePanelEditorAssistantPath', () => {
	it.each([false, true])(
		'sends a saved panel by id, with the editor dirty flag %s',
		(isDirty) => {
			renderHook(() =>
				usePanelEditorAssistantPath({
					panelId: 'p-latency',
					isNew: false,
					isDirty,
					draft: PANEL,
					view: { key: KnownDataViewKeyDTO.panel_preview, withQuery: true },
				}),
			);

			expect(editedPanel()).toStrictEqual({
				target: {
					kind: 'dashboard_panel',
					resourceId: 'p-latency',
					resourceName: 'P99 latency',
				},
				state: {
					editor: { mode: 'edit', dirty: isDirty },
					dataViews: [PREVIEW],
				},
			});
		},
	);

	it('sends a new panel without an id, as created and unsaved before any edit', () => {
		renderHook(() =>
			usePanelEditorAssistantPath({
				panelId: 'new',
				isNew: true,
				isDirty: false,
				draft: PANEL,
				view: { key: KnownDataViewKeyDTO.panel_preview, withQuery: true },
			}),
		);

		expect(editedPanel()).toStrictEqual({
			target: { kind: 'dashboard_panel', resourceName: 'P99 latency' },
			state: {
				editor: { mode: 'create', dirty: true },
				dataViews: [PREVIEW],
			},
		});
	});

	it('sends no preview for a text panel', () => {
		renderHook(() =>
			usePanelEditorAssistantPath({
				panelId: 'p-notes',
				isNew: false,
				isDirty: false,
				draft: PANEL,
			}),
		);

		expect(editedPanel()?.state).toStrictEqual({
			editor: { mode: 'edit', dirty: false },
		});
	});

	it.each([
		['follows the page', DashboardtypesTimePreferenceDTO.global_time, undefined],
		[
			'is pinned to its own time preference',
			DashboardtypesTimePreferenceDTO.last_5_min,
			{ mode: 'range', startMs: PREVIEW_START_MS, endMs: PREVIEW_END_MS },
		],
	] as const)(
		'sends the window the preview fetched only when the draft %s',
		(_label, timePreference, time) => {
			renderHook(() =>
				usePanelEditorAssistantPath({
					panelId: 'p-latency',
					isNew: false,
					isDirty: true,
					draft: latencyPanel(timePreference),
					view: { key: KnownDataViewKeyDTO.panel_preview, withQuery: true },
					previewRequest: { start: PREVIEW_START_MS, end: PREVIEW_END_MS },
				}),
			);

			expect(editedPanel()?.state?.dataViews).toStrictEqual([
				time ? { ...PREVIEW, time } : PREVIEW,
			]);
		},
	);
});
