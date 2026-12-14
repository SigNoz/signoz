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
import {
	createCustomTimeRange,
	NANO_SECOND_MULTIPLIER,
} from 'store/globalTime';
import { defaultGlobalTimeStore } from 'store/globalTime/globalTimeStore';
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
const PAGE_WINDOW = { startMs: 1795928400000, endMs: 1795950000000 };
const FIVE_MINUTES_MS = 5 * 60 * 1000;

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

	describe('with the page on a custom range', () => {
		const initialTimeState = defaultGlobalTimeStore.getState();

		beforeEach(() => {
			defaultGlobalTimeStore.setState({
				selectedTime: createCustomTimeRange(
					PAGE_WINDOW.startMs * NANO_SECOND_MULTIPLIER,
					PAGE_WINDOW.endMs * NANO_SECOND_MULTIPLIER,
				),
			});
		});

		afterEach(() => {
			defaultGlobalTimeStore.setState(initialTimeState, true);
		});

		it.each([
			['follows the page', DashboardtypesTimePreferenceDTO.global_time, undefined],
			[
				'is pinned to its own time preference',
				DashboardtypesTimePreferenceDTO.last_5_min,
				{
					mode: 'range',
					startMs: PAGE_WINDOW.endMs - FIVE_MINUTES_MS,
					endMs: PAGE_WINDOW.endMs,
				},
			],
		] as const)(
			"sends the preview's window only when the draft %s",
			(_label, timePreference, time) => {
				renderHook(() =>
					usePanelEditorAssistantPath({
						panelId: 'p-latency',
						isNew: false,
						isDirty: true,
						draft: latencyPanel(timePreference),
						view: { key: KnownDataViewKeyDTO.panel_preview, withQuery: true },
					}),
				);

				expect(editedPanel()?.state?.dataViews).toStrictEqual([
					time ? { ...PREVIEW, time } : PREVIEW,
				]);
			},
		);
	});
});
