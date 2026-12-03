import {
	KnownAssistantSurfaceDTO,
	KnownDataViewKeyDTO,
	type ContextNodeDTO,
} from '@signozhq/noz-client';
import {
	type DashboardtypesPanelSpecDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesPanelKind,
} from 'api/generated/services/sigNoz.schemas';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { renderHook } from 'tests/test-utils';

import { usePanelEditorAssistantPath } from '../usePanelEditorAssistantPath';

const SPEC: DashboardtypesPanelSpecDTO = {
	display: { name: 'P99 latency' },
	plugin: { kind: TimeSeriesPanelKind['signoz/TimeSeriesPanel'], spec: {} },
	queries: [],
};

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
					spec: SPEC,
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
				spec: SPEC,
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
				spec: SPEC,
			}),
		);

		expect(editedPanel()?.state).toStrictEqual({
			editor: { mode: 'edit', dirty: false },
		});
	});
});
